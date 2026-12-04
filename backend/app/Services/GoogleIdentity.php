<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;

/**
 * Checks a Google sign-in ID token ("credential" from Google Identity Services) with Google itself and returns
 * the verified profile, or null when the token is fake, expired, for another app, or the email is not verified.
 */
class GoogleIdentity
{
    public function configured(): bool
    {
        return filled(config('services.google.client_id'));
    }

    /** @return array{email: string, name: string, picture: ?string}|null */
    public function verify(string $credential): ?array
    {
        $res = Http::timeout(8)->get('https://oauth2.googleapis.com/tokeninfo', ['id_token' => $credential]);
        if (! $res->ok()) {
            return null;
        }
        $t = $res->json();

        $issuerOk = in_array($t['iss'] ?? '', ['accounts.google.com', 'https://accounts.google.com'], true);
        $audOk = hash_equals((string) config('services.google.client_id'), (string) ($t['aud'] ?? ''));
        $emailOk = filter_var($t['email'] ?? '', FILTER_VALIDATE_EMAIL) && filter_var($t['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $fresh = (int) ($t['exp'] ?? 0) > time();
        if (! $issuerOk || ! $audOk || ! $emailOk || ! $fresh) {
            return null;
        }

        $email = mb_strtolower($t['email']);

        return [
            'email' => $email,
            'name' => trim((string) ($t['name'] ?? '')) ?: ucfirst(strtok($email, '@')),
            'picture' => $t['picture'] ?? null,
        ];
    }
}
