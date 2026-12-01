<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\CoachMessage;
use App\Models\Short;
use App\Models\User;
use App\Services\AiCoach;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Mockery\MockInterface;
use Tests\TestCase;

class CommunityExtrasTest extends TestCase
{
    use RefreshDatabase;

    private User $ritu;

    private User $imran;

    private User $coach;

    protected function setUp(): void
    {
        parent::setUp();
        $this->ritu = User::factory()->create(['name' => 'Ritu Sharma']);
        $this->imran = User::factory()->create(['name' => 'Imran Qureshi']);
        $this->coach = User::factory()->team(Role::Admin)->create(['name' => 'Bobby Singh']);
    }

    /* ───────── Shorts ───────── */

    public function test_the_team_uploads_a_short_and_members_watch_it_with_a_signed_link(): void
    {
        Storage::fake('videos');
        $this->actingAs($this->ritu)->postJson('/api/v1/shorts', [])->assertForbidden();

        $short = $this->actingAs($this->coach)->post('/api/v1/shorts', [
            'title' => '3 ways to cut food waste', 'durationSec' => 45, 'cover' => '/photos/sector-hospitals.webp',
            'video' => UploadedFile::fake()->create('tip.mp4', 500, 'video/mp4'),
        ], ['Accept' => 'application/json'])->assertCreated()->json('data');
        Storage::disk('videos')->assertExists(Short::find($short['id'])->video_path);

        $item = $this->actingAs($this->ritu)->getJson('/api/v1/shorts')->assertOk()->json('data.items.0');
        $this->assertSame('3 ways to cut food waste', $item['title']);
        $this->assertStringContainsString('signature=', $item['videoUrl']);
        $this->get($item['videoUrl'])->assertOk();
        $this->get(route('shorts.video', ['id' => $short['id']]))->assertForbidden(); // no signature

        $this->actingAs($this->ritu)->postJson("/api/v1/shorts/{$short['id']}/view")->assertJsonPath('data.views', 1);
        $this->actingAs($this->ritu)->postJson("/api/v1/shorts/{$short['id']}/like")->assertJsonPath('data.likes', 1);
        $this->actingAs($this->ritu)->postJson("/api/v1/shorts/{$short['id']}/like")->assertJsonPath('data.likes', 1);
        $this->actingAs($this->ritu)->deleteJson("/api/v1/shorts/{$short['id']}/like")->assertJsonPath('data.likes', 0);
    }

    public function test_a_short_must_be_an_mp4_with_a_safe_cover(): void
    {
        Storage::fake('videos');
        $this->actingAs($this->coach)->post('/api/v1/shorts', [
            'title' => 'Bad file', 'durationSec' => 30, 'cover' => 'https://evil.example/x.png',
            'video' => UploadedFile::fake()->create('tip.exe', 10, 'application/octet-stream'),
        ], ['Accept' => 'application/json'])->assertJsonValidationErrors(['video', 'cover']);
    }

    /* ───────── Chat ───────── */

    public function test_members_chat_once_one_follows_the_other(): void
    {
        $this->actingAs($this->ritu)->postJson("/api/v1/chat/{$this->imran->id}", ['body' => 'Hi!'])->assertForbidden();
        $this->actingAs($this->imran)->postJson("/api/v1/network/follow/{$this->ritu->id}");

        $this->actingAs($this->ritu)->postJson("/api/v1/chat/{$this->imran->id}", ['body' => 'Hi Imran, which vendor do you use?'])->assertCreated()->assertJsonPath('data.fromMe', true);
        $this->actingAs($this->imran)->getJson('/api/v1/chat/unread')->assertJsonPath('data.unread', 1);
        $this->actingAs($this->imran)->getJson('/api/v1/chat')->assertJsonPath('data.items.0.with.name', 'Ritu Sharma')->assertJsonPath('data.items.0.unread', 1)->assertJsonPath('data.unreadTotal', 1);

        // Opening the chat marks it read.
        $this->actingAs($this->imran)->getJson("/api/v1/chat/{$this->ritu->id}")->assertJsonPath('data.items.0.fromMe', false)->assertJsonPath('data.canMessage', true);
        $this->actingAs($this->imran)->getJson('/api/v1/chat/unread')->assertJsonPath('data.unread', 0);
        $this->actingAs($this->imran)->postJson("/api/v1/chat/{$this->ritu->id}", ['body' => 'Sharma Traders, Lucknow'])->assertCreated();

        $this->actingAs($this->ritu)->getJson("/api/v1/chat/{$this->imran->id}")->assertJsonCount(2, 'data.items')->assertJsonPath('data.items.1.body', 'Sharma Traders, Lucknow');
        $this->actingAs($this->ritu)->postJson("/api/v1/chat/{$this->ritu->id}", ['body' => 'me'])->assertUnprocessable();
    }

    public function test_anyone_can_message_the_team(): void
    {
        $this->actingAs($this->ritu)->postJson("/api/v1/chat/{$this->coach->id}", ['body' => 'Sir, one doubt'])->assertCreated();
        $this->actingAs($this->coach)->postJson("/api/v1/chat/{$this->ritu->id}", ['body' => 'Sure, tell me'])->assertCreated();
    }

    /* ───────── AI coach ───────── */

    public function test_the_coach_says_so_when_it_is_not_switched_on(): void
    {
        config(['services.anthropic.key' => null]);
        $this->actingAs($this->ritu)->getJson('/api/v1/coach')->assertOk()->assertJsonPath('data.enabled', false);
        $this->actingAs($this->ritu)->postJson('/api/v1/coach', ['message' => 'How do I price a thali?'])->assertStatus(503);
        $this->assertSame(0, CoachMessage::count());
    }

    public function test_the_coach_answers_with_the_recent_chat_and_saves_both_turns(): void
    {
        config(['services.anthropic.key' => 'test-key']);
        $this->mock(AiCoach::class, function (MockInterface $m) {
            $m->shouldReceive('enabled')->andReturn(true);
            $m->shouldReceive('reply')->once()->withArgs(fn (array $history) => end($history) === ['role' => 'user', 'content' => 'How do I price a thali?'] && $history[0]['role'] === 'user')
                ->andReturn(['text' => 'Start from food cost per plate...', 'refused' => false, 'inputTokens' => 900, 'outputTokens' => 120]);
        });

        $this->actingAs($this->ritu)->postJson('/api/v1/coach', ['message' => 'How do I price a thali?'])->assertCreated()
            ->assertJsonPath('data.answer.role', 'assistant')
            ->assertJsonPath('data.answer.content', 'Start from food cost per plate...')
            ->assertJsonPath('data.usedToday', 1);

        $this->actingAs($this->ritu)->getJson('/api/v1/coach')->assertJsonCount(2, 'data.items')->assertJsonPath('data.items.0.role', 'user');
        $this->actingAs($this->imran)->getJson('/api/v1/coach')->assertJsonCount(0, 'data.items'); // private to each member

        $this->actingAs($this->ritu)->deleteJson('/api/v1/coach')->assertNoContent();
        $this->actingAs($this->ritu)->getJson('/api/v1/coach')->assertJsonCount(0, 'data.items');
    }

    public function test_the_daily_limit_stops_more_questions(): void
    {
        config(['services.anthropic.key' => 'test-key', 'services.anthropic.coach_daily_limit' => 2]);
        $this->mock(AiCoach::class, function (MockInterface $m) {
            $m->shouldReceive('enabled')->andReturn(true);
            $m->shouldReceive('reply')->twice()->andReturn(['text' => 'ok', 'refused' => false, 'inputTokens' => 1, 'outputTokens' => 1]);
        });

        $this->actingAs($this->ritu)->postJson('/api/v1/coach', ['message' => 'one'])->assertCreated();
        $this->actingAs($this->ritu)->postJson('/api/v1/coach', ['message' => 'two'])->assertCreated();
        $this->actingAs($this->ritu)->postJson('/api/v1/coach', ['message' => 'three'])->assertStatus(429);
    }

    public function test_the_coach_prompt_never_names_the_brand_as_a_team(): void
    {
        $this->assertStringContainsString('Kitchen Auto Pilot', AiCoach::SYSTEM);
        $this->assertStringNotContainsString('Redbean team', AiCoach::SYSTEM);
        $this->assertStringNotContainsString('Redbean Academy', AiCoach::SYSTEM);
    }
}
