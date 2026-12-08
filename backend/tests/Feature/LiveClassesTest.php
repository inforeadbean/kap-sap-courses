<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Attendance;
use App\Models\Batch;
use App\Models\ClassSession;
use App\Models\Enrollment;
use App\Models\Program;
use App\Models\User;
use Database\Seeders\ProgramSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Live classes on Zoom: the team pastes the meeting link, students join in the window, the recording link follows. */
class LiveClassesTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $coach;

    private User $student;

    private Batch $batch;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(ProgramSeeder::class);
        $this->admin = User::factory()->team(Role::Admin)->create();
        $this->coach = User::factory()->team(Role::Coach)->create();
        $this->student = User::factory()->create();
        $this->batch = Batch::create([
            'program_id' => Program::where('slug', 'kitchen-auto-pilot')->value('id'), 'name' => 'Batch 01', 'start_date' => now()->subDays(7)->toDateString(),
            'end_date' => now()->addWeeks(15)->toDateString(), 'seats' => 40, 'coach_id' => $this->coach->id, 'price' => 150000, 'status' => 'running',
        ]);
        Enrollment::create(['user_id' => $this->student->id, 'batch_id' => $this->batch->id, 'status' => 'active', 'enrolled_at' => now()]);
    }

    private function body(array $over = []): array
    {
        return $over + ['title' => 'Week 2: Kitchen layout', 'type' => 'live', 'batch_id' => $this->batch->id, 'starts_at' => now()->addDay()->toIso8601String(), 'duration_min' => 90, 'join_url' => 'https://us02web.zoom.us/j/81234567890?pwd=abc'];
    }

    public function test_the_team_schedules_a_class_with_the_zoom_link(): void
    {
        $this->actingAs($this->admin)->postJson('/api/v1/admin/sessions', $this->body())
            ->assertCreated()
            ->assertJsonPath('data.title', 'Week 2: Kitchen layout')
            ->assertJsonPath('data.batchName', 'Batch 01')
            ->assertJsonPath('data.coach.id', $this->coach->id)
            ->assertJsonPath('data.joinUrl', 'https://us02web.zoom.us/j/81234567890?pwd=abc');

        // A coach can schedule too; a student cannot
        $this->actingAs($this->coach)->postJson('/api/v1/admin/sessions', $this->body(['title' => 'Q and A']))->assertCreated();
        $this->actingAs($this->student)->postJson('/api/v1/admin/sessions', $this->body())->assertForbidden();
    }

    public function test_the_link_must_be_a_full_https_link(): void
    {
        $this->actingAs($this->admin)->postJson('/api/v1/admin/sessions', $this->body(['join_url' => 'zoom meeting 812']))->assertJsonValidationErrors(['join_url']);
        $this->actingAs($this->admin)->postJson('/api/v1/admin/sessions', $this->body(['join_url' => 'http://zoom.us/j/1']))->assertJsonValidationErrors(['join_url']);
    }

    public function test_students_join_only_in_the_window_and_get_marked(): void
    {
        $id = $this->actingAs($this->admin)->postJson('/api/v1/admin/sessions', $this->body())->json('data.id');

        // The student sees the class but never the link itself
        $this->actingAs($this->student)->getJson("/api/v1/sessions/{$id}")->assertOk()->assertJsonMissingPath('data.joinUrl');
        $this->actingAs($this->student)->postJson("/api/v1/sessions/{$id}/join")->assertStatus(409);

        $this->travelTo(now()->addDay()->subMinutes(5));
        $this->actingAs($this->student)->postJson("/api/v1/sessions/{$id}/join")->assertOk()->assertJsonPath('data.join_url', 'https://us02web.zoom.us/j/81234567890?pwd=abc');
        $this->actingAs($this->student)->postJson("/api/v1/sessions/{$id}/join")->assertOk();
        $this->assertSame(1, Attendance::where('class_session_id', $id)->where('user_id', $this->student->id)->count());

        // After the class it shows as attended
        $this->travel(2)->hours();
        $this->actingAs($this->student)->getJson("/api/v1/sessions/{$id}")->assertJsonPath('data.attended', true);
    }

    public function test_the_recording_link_edit_and_delete(): void
    {
        $id = $this->actingAs($this->admin)->postJson('/api/v1/admin/sessions', $this->body())->json('data.id');

        $this->actingAs($this->admin)->patchJson("/api/v1/admin/sessions/{$id}", ['recording_url' => 'https://youtu.be/abc123', 'duration_min' => 120, 'title' => 'Week 2: Layout and flow'])
            ->assertOk()
            ->assertJsonPath('data.recordingAvailable', true)
            ->assertJsonPath('data.recordingUrl', 'https://youtu.be/abc123')
            ->assertJsonPath('data.title', 'Week 2: Layout and flow');
        $s = ClassSession::find($id);
        $this->assertSame(120, (int) $s->starts_at->diffInMinutes($s->ends_at));

        $this->actingAs($this->admin)->postJson("/api/v1/admin/sessions/{$id}/start")->assertJsonPath('data.url', 'https://us02web.zoom.us/j/81234567890?pwd=abc');
        $this->actingAs($this->admin)->deleteJson("/api/v1/admin/sessions/{$id}")->assertNoContent();
        $this->assertNull(ClassSession::find($id));
    }

    public function test_dummy_classes_for_local_testing(): void
    {
        $loner = User::factory()->create(['name' => 'Self Signup']);

        $this->artisan('app:demo-classes')->assertSuccessful();
        $this->assertTrue(Enrollment::where('user_id', $loner->id)->where('batch_id', $this->batch->id)->exists());
        $this->assertSame(1, ClassSession::where('batch_id', $this->batch->id)->get()->filter(fn ($c) => $c->status() === 'live')->count());
        $this->assertGreaterThanOrEqual(3, ClassSession::where('batch_id', $this->batch->id)->whereNotNull('recording_url')->count());

        // Run again: the classes are replaced, not doubled
        $count = ClassSession::count();
        $this->artisan('app:demo-classes')->assertSuccessful();
        $this->assertSame($count, ClassSession::count());

        // Never on the live server
        $this->app->detectEnvironment(fn () => 'production');
        $this->artisan('app:demo-classes')->assertFailed();
    }
}
