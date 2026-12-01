<?php

/*
 * The app Home: free videos from MD Sir's YouTube channel, partner testimonials and the life-story film.
 * Testimonials are real partner videos from the channel (titles as they appear on YouTube).
 */
return [
    // Latest uploads come from the channel's public feed (no API key), cached for a few hours.
    'youtube_channel_id' => env('YOUTUBE_CHANNEL_ID', 'UC1f6QYMt07etGr822a0I2Gw'),
    'youtube_cache_minutes' => (int) env('YOUTUBE_CACHE_MINUTES', 180),
    'free_videos' => 10,

    // name, what they do now (from the video title), YouTube id, length
    'testimonials' => [
        ['name' => 'Ganga Shahi ji', 'line' => 'Salary se aage: Salary + Royalty as a Redbean partner', 'youtubeId' => '_Y-FwLxOzIs', 'length' => '0:36'],
        ['name' => 'Gurmeet Singh ji', 'line' => 'Sahi platform, bright future: hospital kitchens and cafes', 'youtubeId' => '0jtO60_l398', 'length' => '1:01'],
        ['name' => 'Dhiraj ji', 'line' => 'Hospitality job se partnership tak: a ₹2.5 lakh success story', 'youtubeId' => 'rHiT_QBzdcg', 'length' => '1:21'],
        ['name' => 'Anand Kumar Yadav ji', 'line' => '11 years with Redbean: 3 kitchens, 16 workers and his dream car', 'youtubeId' => '3jPx0ZC5se4', 'length' => '1:31'],
        ['name' => 'Maninder ji', 'line' => '1 mahine ki jaanch-padtaal, phir Redbean kyon chuna', 'youtubeId' => 'HNZscHPFDZM', 'length' => '3:32'],
    ],

    // The AI short film of MD Sir's life story. Until HOME_STORY_YOUTUBE_ID is set the app shows "Coming soon".
    'story' => [
        'youtubeId' => env('HOME_STORY_YOUTUBE_ID'),
        'title' => 'The Bobby Singh story',
        'blurb' => 'An AI short film on MD Sir\'s journey: from his first kitchen to 350+ success stories.',
    ],
];
