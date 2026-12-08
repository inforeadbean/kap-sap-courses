<?php

namespace App\Services\Otp;

use Illuminate\Support\Facades\Http;

/**
 * WhatsApp codes through the Meta WhatsApp Cloud API. Meta only lets a business start a chat with an approved
 * template, so this sends an "Authentication" template (body {{1}} = the code, plus a copy-code button) that the
 * client creates and gets approved in WhatsApp Manager. Needs WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID and
 * WHATSAPP_OTP_TEMPLATE (its name).
 */
class WhatsAppOtpSender implements OtpSender
{
    public function __construct(
        private readonly string $token,
        private readonly string $phoneNumberId,
        private readonly string $template,
        private readonly string $language = 'en',
        private readonly string $version = 'v21.0',
    ) {}

    public function send(Identifier $to, string $code): void
    {
        Http::withToken($this->token)
            ->timeout(10)
            ->post("https://graph.facebook.com/{$this->version}/{$this->phoneNumberId}/messages", [
                'messaging_product' => 'whatsapp',
                'to' => ltrim($to->value, '+'),
                'type' => 'template',
                'template' => [
                    'name' => $this->template,
                    'language' => ['code' => $this->language],
                    'components' => [
                        ['type' => 'body', 'parameters' => [['type' => 'text', 'text' => $code]]],
                        ['type' => 'button', 'sub_type' => 'url', 'index' => '0', 'parameters' => [['type' => 'text', 'text' => $code]]],
                    ],
                ],
            ])
            ->throw();
    }
}
