<?php

namespace App\Providers;

use App\Services\Otp\Identifier;
use App\Services\Otp\LogOtpSender;
use App\Services\Otp\OtpSender;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // OTP_DRIVER=auto: email through Brevo and WhatsApp through the Cloud API once their keys are in .env;
        // anything not set up yet keeps going to the log. "log" (the default) never sends anything.
        $this->app->bind(OtpSender::class, function () {
            if (config('otp.driver') !== 'auto') {
                return new LogOtpSender();
            }
            $b = config('otp.brevo');
            $w = config('otp.whatsapp');

            return new \App\Services\Otp\AutoOtpSender(
                filled($b['key']) && filled($b['from']) ? new \App\Services\Otp\BrevoOtpSender($b['key'], $b['from'], $b['from_name']) : null,
                filled($w['token']) && filled($w['phone_number_id']) && filled($w['template'])
                    ? new \App\Services\Otp\WhatsAppOtpSender($w['token'], $w['phone_number_id'], $w['template'], $w['language'])
                    : null,
                new LogOtpSender(),
            );
        });
    }

    public function boot(): void
    {
        // The login being tried, normalised so "98765 43210", "+919876543210" and "09876543210" count as one.
        $who = function (Request $r, string $field): string {
            $raw = trim((string) $r->input($field));

            return 'id|'.(Identifier::parse($raw)?->value ?? mb_strtolower($raw));
        };
        $key = fn (Request $r, string $field) => $who($r, $field).'|'.$r->ip();

        // Three layers: per login + IP (fast typos), per login on its own (someone trying one account from many
        // addresses: without this a code could be guessed by changing IP), and per IP (one address sweeping many
        // logins). The OTP itself also burns after 5 wrong tries.
        RateLimiter::for('otp-request', fn (Request $r) => [
            Limit::perMinute(5)->by($key($r, 'identifier')),
            Limit::perHour(10)->by('h|'.$who($r, 'identifier')),
            Limit::perMinute(20)->by($r->ip()),
        ]);
        RateLimiter::for('otp-verify', fn (Request $r) => [
            Limit::perMinute(10)->by($key($r, 'identifier')),
            Limit::perHour(30)->by('h|'.$who($r, 'identifier')),
            Limit::perMinute(30)->by($r->ip()),
        ]);
        RateLimiter::for('admin-login', fn (Request $r) => [
            Limit::perMinute(5)->by($key($r, 'email')),
            Limit::perHour(20)->by('h|'.$who($r, 'email')),
            Limit::perMinute(20)->by('ip|'.$r->ip()),
        ]);
        RateLimiter::for('password-login', fn (Request $r) => [
            Limit::perMinute(5)->by($key($r, 'username')),
            Limit::perHour(30)->by('h|'.$who($r, 'username')),
            Limit::perMinute(30)->by($r->ip()),
        ]);
        RateLimiter::for('google-login', fn (Request $r) => Limit::perMinute(20)->by($r->ip()));
        RateLimiter::for('leads', fn (Request $r) => Limit::perMinute(6)->by($r->ip()));
    }
}
