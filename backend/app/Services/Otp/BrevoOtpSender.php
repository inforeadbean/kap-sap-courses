<?php

namespace App\Services\Otp;

use Illuminate\Support\Facades\Http;

/**
 * Email codes through Brevo's transactional email API (https://developers.brevo.com). Needs BREVO_API_KEY and a
 * sender address verified in Brevo (OTP_MAIL_FROM, else MAIL_FROM_ADDRESS).
 */
class BrevoOtpSender implements OtpSender
{
    public function __construct(private readonly string $apiKey, private readonly string $fromEmail, private readonly string $fromName) {}

    public function send(Identifier $to, string $code): void
    {
        $minutes = intdiv((int) config('otp.ttl_seconds'), 60);
        $html = '<div style="font-family:Arial,sans-serif;font-size:16px;color:#1c1917">'
            .'<p>Your Kitchen Auto Pilot sign-in code is</p>'
            .'<p style="font-size:32px;font-weight:700;letter-spacing:6px;color:#c8161d;margin:12px 0">'.e($code).'</p>'
            .'<p>It works for '.$minutes.' minutes. If you did not ask for it, you can ignore this email.</p>'
            .'<p style="color:#78716c">Kitchen Auto Pilot · with Bobby Singh</p></div>';

        Http::withHeaders(['api-key' => $this->apiKey, 'accept' => 'application/json'])
            ->timeout(10)
            ->post('https://api.brevo.com/v3/smtp/email', [
                'sender' => ['email' => $this->fromEmail, 'name' => $this->fromName],
                'to' => [['email' => $to->value]],
                'subject' => "{$code} is your Kitchen Auto Pilot code",
                'htmlContent' => $html,
                'textContent' => "Your Kitchen Auto Pilot sign-in code is {$code}. It works for {$minutes} minutes.",
            ])
            ->throw();
    }
}
