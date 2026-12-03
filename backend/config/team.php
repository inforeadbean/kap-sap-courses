<?php

return [
    // The owner account, created by the seeder from .env. Never hard-code these.
    'super_admin' => [
        'name' => env('SUPER_ADMIN_NAME', 'Super Admin'),
        'email' => env('SUPER_ADMIN_EMAIL'),
        'phone' => env('SUPER_ADMIN_PHONE'),
        'password' => env('SUPER_ADMIN_PASSWORD'),
    ],

    // Demo students, batches, payments, community posts and sample events. Off by default: real data only.
    // Set SEED_DEMO=true in .env only on a throwaway dev database.
    'seed_demo' => (bool) env('SEED_DEMO', false),
];
