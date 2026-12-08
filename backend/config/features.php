<?php

/**
 * Feature switches. The app currently sells courses only, so these parts are switched off.
 * Nothing was deleted: set the env value to true to bring a part back.
 * Keep in step with web/src/lib/features.ts and mobile/src/lib/features.ts.
 */
return [
    // Live classes on Zoom (schedule, join, recordings). On since Dec 8: the team pastes the Zoom link per class.
    'live' => (bool) env('FEATURE_LIVE', true),
    // Homework: assignments and the final test that goes with them.
    'homework' => (bool) env('FEATURE_HOMEWORK', false),
    // Attendance numbers (and the 75% rule for the certificate).
    'attendance' => (bool) env('FEATURE_ATTENDANCE', false),
    // Fees: payments, instalments and the money numbers.
    'fees' => (bool) env('FEATURE_FEES', false),
    // Business community: feed, comments, polls, network, chat, shorts, referrals, AI coach. Neither the website
    // nor the app uses it any more (the app became a course app on Nov 30), so its routes answer 404 while off.
    // Events stay open: the app shows them on Home.
    'community' => (bool) env('FEATURE_COMMUNITY', false),
];
