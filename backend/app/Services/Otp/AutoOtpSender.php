<?php

namespace App\Services\Otp;

/**
 * OTP_DRIVER=auto: emails go through Brevo and phone numbers through WhatsApp, each only once its keys are set;
 * whatever is not set up yet still goes to the log (as before), so switching this on never breaks sign-in.
 */
class AutoOtpSender implements OtpSender
{
    public function __construct(private readonly ?OtpSender $email, private readonly ?OtpSender $phone, private readonly OtpSender $fallback) {}

    public function send(Identifier $to, string $code): void
    {
        $sender = ($to->isEmail() ? $this->email : $this->phone) ?? $this->fallback;
        $sender->send($to, $code);
    }

    /** True when a real channel exists for this kind of identifier. */
    public function delivers(Identifier $to): bool
    {
        return ($to->isEmail() ? $this->email : $this->phone) !== null;
    }
}
