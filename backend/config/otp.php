<?php

return [
    'length' => 6,
    'ttl_seconds' => 300,        // code expires after 5 minutes
    'max_attempts' => 5,         // wrong guesses before the code is burned
    'resend_seconds' => 30,      // cool-down between two codes for the same identifier

    // Delivery driver: "log" writes the code to the Laravel log only. "auto" sends emails through Brevo and
    // WhatsApp codes through the Cloud API as soon as their keys below are set (the rest still go to the log).
    'driver' => env('OTP_DRIVER', 'log'),

    'brevo' => [
        'key' => env('BREVO_API_KEY'),
        // A sender verified in Brevo (Senders, domains and dedicated IPs).
        'from' => env('OTP_MAIL_FROM', env('MAIL_FROM_ADDRESS')),
        'from_name' => env('OTP_MAIL_FROM_NAME', 'Kitchen Auto Pilot'),
    ],

    'whatsapp' => [
        'token' => env('WHATSAPP_TOKEN'),                    // permanent System User token from Meta Business
        'phone_number_id' => env('WHATSAPP_PHONE_NUMBER_ID'), // WhatsApp Manager → Phone numbers
        'template' => env('WHATSAPP_OTP_TEMPLATE'),           // an approved "Authentication" template
        'language' => env('WHATSAPP_OTP_LANGUAGE', 'en'),
    ],

    // DEV ONLY. A fixed code (e.g. 123456) so the web/mobile flow can be tried without
    // sending anything. It is ignored whenever APP_ENV=production.
    'fixed_code' => env('OTP_FIXED_CODE'),
];
