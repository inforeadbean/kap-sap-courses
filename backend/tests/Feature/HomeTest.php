<?php

namespace Tests\Feature;

use App\Models\Batch;
use App\Models\Lead;
use App\Models\Program;
use App\Models\User;
use Database\Seeders\ProgramSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class HomeTest extends TestCase
{
    use RefreshDatabase;

    private const FEED = <<<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns="http://www.w3.org/2005/Atom">
 <entry><yt:videoId>AAAAAAAAAAA</yt:videoId><title>Contract Food Business &amp; You</title><published>2026-11-27T11:53:30+00:00</published></entry>
 <entry><yt:videoId>_Y-FwLxOzIs</yt:videoId><title>A testimonial, shown in its own row</title><published>2026-11-20T11:53:30+00:00</published></entry>
 <entry><yt:videoId>BBBBBBBBBBB</yt:videoId><title>Second video</title><published>2026-11-19T11:53:30+00:00</published></entry>
</feed>
XML;

    public function test_home_lists_courses_with_prices_videos_testimonials_and_story(): void
    {
        $this->seed(ProgramSeeder::class);
        Http::fake(['www.youtube.com/*' => Http::response(self::FEED)]);
        $kap = Program::where('slug', ProgramSeeder::KAP)->first();
        Batch::create(['program_id' => $kap->id, 'name' => 'Batch 09', 'start_date' => now()->addDays(20), 'end_date' => now()->addDays(132), 'seats' => 30, 'price' => 120000, 'status' => 'upcoming']);
        $user = User::factory()->create();

        $data = $this->actingAs($user)->getJson('/api/v1/home')->assertOk()->json('data');

        $this->assertSame([ProgramSeeder::KAP, ProgramSeeder::SAP], array_column($data['featured'], 'slug'));
        $this->assertSame(120000, $data['featured'][0]['price']); // the next batch's price wins
        $this->assertSame(21600, $data['featured'][0]['gst']);
        $this->assertSame('Batch 09', $data['featured'][0]['nextBatch']['name']);
        $this->assertSame(30, $data['featured'][0]['nextBatch']['seatsLeft']);
        $this->assertSame(750000, $data['featured'][1]['price']);
        $this->assertSame(0, $data['featured'][1]['learners']);
        $this->assertSame($data['featured'][1]['lessons'] * 45, $data['featured'][1]['durationSec']); // every seeded lesson is the 45 s demo clip
        $this->assertNull($data['featured'][1]['nextBatch']);
        $this->assertFalse($data['featured'][0]['owned']); // not in a batch of the program
        $this->assertTrue($data['featured'][1]['owned']); // self-paced and open to everyone while fees are off

        // With fees on, a self-paced course has to be bought.
        config(['features.fees' => true]);
        $this->assertFalse($this->actingAs($user)->getJson('/api/v1/home')->json('data.featured.1.owned'));
        config(['features.fees' => false]);

        $this->assertSame(['AAAAAAAAAAA', 'BBBBBBBBBBB'], array_column($data['videos'], 'youtubeId'));
        $this->assertSame('Contract Food Business & You', $data['videos'][0]['title']);
        $this->assertNotEmpty($data['testimonials']);
        $this->assertStringContainsString('youtube.com/watch?v=', $data['testimonials'][0]['url']);
        $this->assertNull($data['story']['youtubeId']);

        // The feed is cached: a second call does not go to YouTube again.
        $this->actingAs($user)->getJson('/api/v1/home')->assertOk();
        Http::assertSentCount(1);
    }

    public function test_home_still_works_when_youtube_is_down(): void
    {
        $this->seed(ProgramSeeder::class);
        Http::fake(['www.youtube.com/*' => Http::response('', 500)]);
        $this->getJson('/api/v1/home')->assertUnauthorized();

        $this->actingAs(User::factory()->create())->getJson('/api/v1/home')->assertOk()->assertJsonPath('data.videos', []);
    }

    public function test_course_details_and_buy_now_records_one_lead(): void
    {
        $this->seed(ProgramSeeder::class);
        $user = User::factory()->create(['phone' => '+919812345678']);

        $this->actingAs($user)->getJson('/api/v1/home/courses/'.ProgramSeeder::KAP)->assertOk()
            ->assertJsonPath('data.title', 'Kitchen Auto Pilot')
            ->assertJsonPath('data.coach.name', 'Bobby Singh')
            ->assertJsonCount(5, 'data.modules');
        $this->actingAs($user)->getJson('/api/v1/home/courses/nope')->assertNotFound();

        $this->actingAs($user)->postJson('/api/v1/home/courses/'.ProgramSeeder::SAP.'/buy')->assertCreated();
        $this->actingAs($user)->postJson('/api/v1/home/courses/'.ProgramSeeder::SAP.'/buy')->assertOk(); // no duplicate
        $this->assertSame(1, Lead::where('phone', '+919812345678')->where('source', 'App')->count());
    }
}
