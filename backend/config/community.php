<?php

return [
    // Where referral links point (the website's register page).
    'web_url' => env('WEB_URL', 'http://localhost:3001'),

    // What a member gets when someone they referred joins a batch, shown on the Refer and earn screen.
    // The client decides the offer; set COMMUNITY_REFERRAL_REWARD in .env.
    'referral_reward' => env('COMMUNITY_REFERRAL_REWARD', 'A reward from the team when your friend joins a batch'),

    // The MD, shown on event cards. The photo is backend/public/photos/md-bobby-singh.webp (same file as
    // web/public/photos); if the file is missing, cards show his initials instead.
    'md' => [
        'name' => 'Bobby Singh',
        'title' => 'MD, Red Bean Hospitality',
        'photo' => env('MD_PHOTO', '/photos/md-bobby-singh.webp'),
    ],
];
