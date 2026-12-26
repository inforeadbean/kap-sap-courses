<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    // AI business coach (App\Services\AiCoach). Off until ANTHROPIC_API_KEY is set.
    'anthropic' => [
        'key' => env('ANTHROPIC_API_KEY'),
        'coach_model' => env('COACH_MODEL', 'claude-opus-5-5'),
        // Messages a member can send the coach per day.
        'coach_daily_limit' => (int) env('COACH_DAILY_LIMIT', 30),
    ],


    // "Continue with Google" on the web sign in and create account screens. Off until GOOGLE_CLIENT_ID is set.
    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
    ],

    // Makes uploaded lesson videos smaller (app:shrink-videos)
    'ffmpeg' => [
        'ffmpeg' => env('FFMPEG_PATH', 'ffmpeg'),
        'ffprobe' => env('FFPROBE_PATH', 'ffprobe'),
    ],

    // Phone push notifications (App\Services\Push): the Firebase service account file. Never in git.
    'fcm' => [
        'credentials' => env('FCM_CREDENTIALS') ?: storage_path('app/private/firebase-service-account.json'),
    ],

];
