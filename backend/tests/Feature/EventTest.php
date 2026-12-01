<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Event;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EventTest extends TestCase
{
    use RefreshDatabase;

    public function test_upcoming_events_soonest_first_with_interest(): void
    {
        $member = User::factory()->create();
        $later = Event::create(['title' => 'Later', 'starts_at' => now()->addDays(20), 'venue' => 'Lemon Tree Hotel', 'city' => 'Lucknow', 'phones' => ['+91 86998 06646']]);
        Event::create(['title' => 'Sooner', 'starts_at' => now()->addDays(2), 'is_online' => true]);
        Event::create(['title' => 'Over', 'starts_at' => now()->subDays(3), 'ends_at' => now()->subDays(3)->addHours(4)]);
        Event::create(['title' => 'Hidden', 'starts_at' => now()->addDays(5), 'is_published' => false]);

        $rows = $this->actingAs($member)->getJson('/api/v1/events')->assertOk()->json('data');
        $this->assertSame(['Sooner', 'Later'], array_column($rows, 'title'));
        $this->assertStringContainsString('google.com/maps', $rows[1]['mapUrl']);
        $this->assertSame(['+91 86998 06646'], $rows[1]['phones']);

        $this->actingAs($member)->postJson("/api/v1/events/{$later->id}/interest")->assertJsonPath('data.interestedCount', 1);
        $this->actingAs($member)->postJson("/api/v1/events/{$later->id}/interest")->assertJsonPath('data.interestedCount', 1);
        $this->actingAs($member)->getJson("/api/v1/events/{$later->id}")->assertJsonPath('data.interested', true);
        $this->actingAs($member)->deleteJson("/api/v1/events/{$later->id}/interest")->assertJsonPath('data.interestedCount', 0);
    }

    public function test_events_show_the_md_unless_another_speaker_is_set_and_photos_only_when_present(): void
    {
        \Illuminate\Support\Facades\Storage::fake('public');
        config(['community.md.photo' => 'speakers/md.png']);
        $member = User::factory()->create();
        Event::create(['title' => 'MD event', 'starts_at' => now()->addDay()]);
        Event::create(['title' => 'Guest event', 'starts_at' => now()->addDays(2), 'speaker_name' => 'Coach Anjali', 'speaker_title' => 'Operations coach']);

        $rows = $this->actingAs($member)->getJson('/api/v1/events')->json('data');
        $this->assertSame(['Bobby Singh', 'MD, Red Bean Hospitality', null], [$rows[0]['speakerName'], $rows[0]['speakerTitle'], $rows[0]['speakerPhotoUrl']]);
        $this->assertSame(['Coach Anjali', 'Operations coach', null], [$rows[1]['speakerName'], $rows[1]['speakerTitle'], $rows[1]['speakerPhotoUrl']]);

        \Illuminate\Support\Facades\Storage::disk('public')->put('speakers/md.png', 'png');
        $this->assertNotNull($this->actingAs($member)->getJson('/api/v1/events')->json('data.0.speakerPhotoUrl'));
    }

    public function test_only_the_team_adds_events(): void
    {
        $member = User::factory()->create();
        $team = User::factory()->team(Role::Admin)->create();
        $body = ['title' => 'Webinar: Pricing', 'startsAt' => now()->addDays(3)->toIso8601String(), 'isOnline' => true];

        $this->actingAs($member)->postJson('/api/v1/events', $body)->assertForbidden();
        $id = $this->actingAs($team)->postJson('/api/v1/events', $body)->assertCreated()->assertJsonPath('data.isOnline', true)->json('data.id');
        $this->actingAs($team)->deleteJson("/api/v1/events/{$id}")->assertNoContent();
    }
}
