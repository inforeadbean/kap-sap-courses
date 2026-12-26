<?php

namespace App\Services;

use App\Models\PushToken;
use Illuminate\Http\Client\Pool;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * Phone push through Firebase Cloud Messaging (HTTP v1). Needs the Firebase service account file on the server
 * (config services.fcm.credentials). Without it nothing is sent; the notice still shows under the bell.
 */
class Push
{
    /** How each kind of notice looks on the phone: [emoji before the title, picture]. Keys = the start of `link`. */
    private const LOOK = [
        'course' => ['🎉', 'unlocked'],
        'course-info' => ['🔒', null],
        'lesson' => ['▶️', 'lesson'],
        'classes' => ['🎥', 'class'],
        'doubts' => ['💬', 'answer'],
        'notices' => ['📣', 'news'],
        'admin-requests' => ['🔑', null],
        'admin-doubts' => ['❓', null],
    ];

    public function enabled(): bool
    {
        return is_file((string) config('services.fcm.credentials'));
    }

    /** @param  iterable<int, int>  $userIds */
    public function send(iterable $userIds, string $title, string $body, ?string $link = null): void
    {
        if (! $this->enabled()) {
            return;
        }
        $tokens = PushToken::whereIn('user_id', collect($userIds)->all())->pluck('token');
        if ($tokens->isEmpty()) {
            return;
        }
        $account = json_decode((string) file_get_contents(config('services.fcm.credentials')), true);
        $url = "https://fcm.googleapis.com/v1/projects/{$account['project_id']}/messages:send";
        $access = $this->accessToken($account);
        $data = ['link' => $link ?? 'notices'];
        [$emoji, $picture] = self::LOOK[explode(':', $data['link'])[0]] ?? self::LOOK['notices'];
        $title = "{$emoji} {$title}";
        // A wide picture (web/public/push) under the text; the phone downloads it, so it needs the public address
        $image = $picture ? ['image' => rtrim((string) config('app.url'), '/')."/push/{$picture}.jpg"] : [];

        foreach ($tokens->chunk(50) as $chunk) {
            $chunk = $chunk->values();
            $answers = Http::pool(fn (Pool $pool) => $chunk->map(fn (string $token) => $pool->withToken($access)->timeout(15)->post($url, ['message' => [
                'token' => $token,
                'notification' => ['title' => $title, 'body' => mb_strimwidth($body, 0, 400, '…')],
                // `body` as JSON is where expo-notifications looks for the data of a tapped notification
                'data' => $data + ['body' => json_encode($data)],
                'android' => ['priority' => 'HIGH', 'notification' => ['channel_id' => 'kap_news', 'sound' => 'kap_notify', 'color' => '#e3262f'] + $image],
            ]]))->all());
            foreach ($answers as $i => $answer) {
                if ($answer instanceof \Throwable) {
                    report($answer);
                } elseif ($answer->status() === 404 && str_contains($answer->body(), 'UNREGISTERED')) {
                    PushToken::where('token', $chunk[$i])->delete(); // the app was removed from that phone
                } elseif ($answer->failed()) {
                    report(new \RuntimeException('Push not sent: '.$answer->status().' '.mb_substr($answer->body(), 0, 300)));
                }
            }
        }
    }

    /** Google sign-in for the service account: a signed JWT swapped for a one-hour token. */
    private function accessToken(array $account): string
    {
        return Cache::remember('fcm.token.'.md5($account['client_email']), 3000, function () use ($account) {
            $b64 = fn (string $s) => rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
            $now = time();
            $jwt = $b64(json_encode(['alg' => 'RS256', 'typ' => 'JWT'])).'.'.$b64(json_encode([
                'iss' => $account['client_email'], 'scope' => 'https://www.googleapis.com/auth/firebase.messaging',
                'aud' => 'https://oauth2.googleapis.com/token', 'iat' => $now, 'exp' => $now + 3600,
            ]));
            openssl_sign($jwt, $signature, $account['private_key'], OPENSSL_ALGO_SHA256);

            return Http::asForm()->timeout(15)->post('https://oauth2.googleapis.com/token', [
                'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer', 'assertion' => $jwt.'.'.$b64($signature),
            ])->throw()->json('access_token');
        });
    }
}
