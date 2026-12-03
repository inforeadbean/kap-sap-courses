<?php

namespace Database\Seeders;

use App\Models\Event;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

/**
 * The Mega Contract Kitchen Event 2026 from the client's posters. Safe to run again.
 * The posters give no start time: 10:00 IST is a placeholder to confirm with the client.
 */
class EventSeeder extends Seeder
{
    public function run(): void
    {
        Event::updateOrCreate(
            ['title' => 'Mega Contract Kitchen Event 2026'],
            [
                'subtitle' => 'Kitchen Industry Event · The biggest contract food business mega event',
                'description' => "Northern India, तैयार हो जाइए!\nकब तक दूसरों की Company के लिए काम करेंगे? अब अपनी Company बनाइए, अपनी पहचान बनाइए!\n\nHospital से Factory तक, जानिए Kitchen Contracts कैसे काम करते हैं। With Bobby Singh, MD, Red Bean Hospitality.",
                'starts_at' => Carbon::parse('2026-12-18 10:00', 'Asia/Kolkata')->utc(),
                'ends_at' => Carbon::parse('2026-12-18 18:00', 'Asia/Kolkata')->utc(),
                'is_online' => false,
                'venue' => 'Lemon Tree Hotel',
                'address' => 'Shaheed Path Chauraha, Bagh No. 2 Road, Kanpur - Lucknow Road',
                'city' => 'Lucknow',
                'phones' => ['+91 86998 06646', '+91 89685 46646'],
                // Swap for the real poster when it is in backend/public/photos (e.g. /photos/event-mega-kitchen-2026.webp).
                'poster' => '/photos/community-group.webp',
                'is_published' => true,
            ],
        );

        if (config('team.seed_demo') && ! app()->isProduction()) {
            $this->samples();
        }
    }

    /**
     * SAMPLE events for the local demo only, so Home shows a full slider. Not real dates or places:
     * replace them with the client's real events (and posters) before launch.
     */
    private function samples(): void
    {
        $at = fn (string $when) => Carbon::parse($when, 'Asia/Kolkata')->utc();
        $phones = ['+91 86998 06646', '+91 89685 46646'];

        foreach ([
            ['Online webinar: Pricing cost-plus contracts', 'Live on Zoom · Bobby Singh answers your pricing questions', '2026-12-06 11:00', '2026-12-06 12:30', true, null, null, null, '/photos/canteens-collage.webp'],
            ['Hospital Kitchen Masterclass', 'NABH, diet kitchens and patient meal service, one full day', '2027-01-10 10:00', '2027-01-10 17:00', false, 'The Park Hotel', 'Connaught Place', 'New Delhi', '/photos/sector-hospitals.webp'],
            ['Corporate Canteen Business Meet', 'Meet facility managers and learn how IT park canteens are won', '2027-01-24 10:30', '2027-01-24 16:00', false, 'Hyatt Regency', 'NH 8, Sector 83', 'Gurugram', '/photos/sector-corporate.webp'],
            ['Factory Canteen Meetup', 'Three-shift kitchens, manpower and costing for factories', '2027-02-07 10:00', '2027-02-07 15:00', false, 'Hotel Hyatt', 'Ferozepur Road', 'Ludhiana', '/photos/sector-industries.webp'],
        ] as [$title, $subtitle, $from, $to, $online, $venue, $address, $city, $poster]) {
            Event::updateOrCreate(['title' => $title], [
                'subtitle' => $subtitle,
                'description' => 'Sample event for the demo. The team will add the real details.',
                'starts_at' => $at($from),
                'ends_at' => $at($to),
                'is_online' => $online,
                'venue' => $venue,
                'address' => $address,
                'city' => $city,
                'phones' => $phones,
                'poster' => $poster,
                'is_published' => true,
            ]);
        }
    }
}
