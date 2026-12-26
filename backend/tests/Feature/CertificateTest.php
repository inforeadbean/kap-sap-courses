<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Assignment;
use App\Models\Attendance;
use App\Models\Batch;
use App\Models\Certificate;
use App\Models\ClassSession;
use App\Models\Enrollment;
use App\Models\LessonProgress;
use App\Models\Program;
use App\Models\User;
use Database\Seeders\ProgramSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CertificateTest extends TestCase
{
    use RefreshDatabase;

    private Program $program;

    private Batch $batch;

    private User $student;

    private Enrollment $enrollment;

    protected function setUp(): void
    {
        parent::setUp();
        // These tests cover the full cohort rules, so switch the extras on (they are off by default, see config/features.php).
        config(['features.attendance' => true, 'features.homework' => true]);
        $this->seed(ProgramSeeder::class);
        $this->program = Program::where('slug', 'kitchen-auto-pilot')->firstOrFail();
        $this->batch = Batch::create(['program_id' => $this->program->id, 'name' => 'Batch 01', 'start_date' => now()->subWeeks(17)->toDateString(), 'end_date' => now()->subWeek()->toDateString(), 'status' => 'completed']);
        $this->student = User::factory()->create(['name' => 'Meera Joshi']);
        $this->enrollment = Enrollment::create(['user_id' => $this->student->id, 'batch_id' => $this->batch->id, 'status' => 'active', 'enrolled_at' => now()->subWeeks(18)]);
    }

    private function finishLessons(Program $program, User $user): void
    {
        foreach ($program->lessons()->get() as $l) {
            LessonProgress::updateOrCreate(['user_id' => $user->id, 'lesson_id' => $l->id], ['watched_sec' => $l->duration_sec, 'completed_at' => now()]);
        }
    }

    /** Four classes held; attend `$attended` of them. */
    private function classes(int $attended): void
    {
        foreach (range(1, 4) as $i) {
            $s = ClassSession::create(['batch_id' => $this->batch->id, 'title' => "Class $i", 'type' => 'live', 'starts_at' => now()->subDays(10 + $i), 'ends_at' => now()->subDays(10 + $i)->addHours(2)]);
            if ($i <= $attended) {
                Attendance::create(['class_session_id' => $s->id, 'user_id' => $this->student->id, 'duration_sec' => 6000]);
            }
        }
    }

    private function program(): array
    {
        $all = $this->actingAs($this->student)->getJson('/api/v1/my/certificates')->assertOk()->json('data');

        return collect($all)->firstWhere('course.slug', 'kitchen-auto-pilot');
    }

    public function test_program_certificate_needs_every_step(): void
    {
        $this->classes(3); // 75%
        $this->finishLessons($this->program, $this->student);
        $a = Assignment::create(['batch_id' => $this->batch->id, 'title' => 'HW', 'description' => 'd', 'due_at' => now()->subDay()]);
        $a->submissions()->create(['user_id' => $this->student->id, 'text' => 'my work here', 'submitted_at' => now()]);

        $p = $this->program();
        $this->assertSame('in_progress', $p['status']);
        $this->assertSame(4, $p['stepsDone']);
        $this->assertSame(['attendance' => true, 'lessons' => true, 'weeks' => true, 'homework' => true, 'final' => false], collect($p['steps'])->pluck('done', 'key')->all());
        $this->assertDatabaseCount('certificates', 0);

        $this->enrollment->update(['final_passed_at' => now()]);
        $p = $this->program();
        $this->assertSame('earned', $p['status']);
        $this->assertSame('Meera Joshi', $p['certificate']['studentName']);
        $this->assertMatchesRegularExpression('/^RB-[2-9A-HJKMNP-Z]{8}$/', $p['certificate']['code']);
        $this->assertStringEndsWith('/certificates/'.$p['certificate']['code'], $p['certificate']['url']);

        // Asking again does not issue a second one.
        $this->program();
        $this->assertDatabaseCount('certificates', 1);
    }

    public function test_with_attendance_and_homework_off_every_lesson_and_the_course_end_are_enough(): void
    {
        config(['features.attendance' => false, 'features.homework' => false]);

        $p = $this->program();
        $this->assertSame(['lessons', 'weeks'], collect($p['steps'])->pluck('key')->all());
        $this->assertSame('in_progress', $p['status']);

        $this->finishLessons($this->program, $this->student);
        $p = $this->program();
        $this->assertSame('earned', $p['status']);
        $this->assertDatabaseCount('certificates', 1);
    }

    /** Lessons come out week by week: finishing the few that are out must not give the 16-week certificate early. */
    public function test_a_running_batch_gets_no_program_certificate_even_with_every_lesson_done(): void
    {
        config(['features.attendance' => false, 'features.homework' => false]);
        $this->batch->update(['start_date' => now()->subWeeks(3)->toDateString(), 'end_date' => now()->addWeeks(13)->toDateString(), 'status' => 'running']);
        $this->finishLessons($this->program, $this->student);

        $p = $this->program();
        $this->assertSame('in_progress', $p['status']);
        $weeks = collect($p['steps'])->firstWhere('key', 'weeks');
        $this->assertFalse($weeks['done']);
        $this->assertSame(4, $weeks['current']);
        $this->assertSame(52, $weeks['total']);
        $this->assertDatabaseCount('certificates', 0);

        // The team can close the course early by setting the enrollment to completed.
        $this->enrollment->update(['status' => 'completed']);
        $this->assertSame('earned', $this->program()['status']);
    }

    public function test_attendance_under_75_percent_blocks_the_certificate(): void
    {
        $this->classes(2); // 50%
        $this->finishLessons($this->program, $this->student);
        $this->enrollment->update(['final_passed_at' => now()]);

        $p = $this->program();
        $this->assertSame('in_progress', $p['status']);
        $this->assertSame(50, collect($p['steps'])->firstWhere('key', 'attendance')['current']);
    }

    public function test_short_course_certificate_after_every_lesson(): void
    {
        $course = Program::where('slug', 'sales-auto-pilot')->firstOrFail();
        $course->update(['access' => 'open']);
        $first = $course->lessons()->orderBy('lessons.id')->first();
        LessonProgress::create(['user_id' => $this->student->id, 'lesson_id' => $first->id, 'watched_sec' => 45, 'completed_at' => now()]);

        $short = fn () => collect($this->actingAs($this->student)->getJson('/api/v1/my/certificates')->json('data'))->firstWhere('course.slug', 'sales-auto-pilot');
        $this->assertSame('in_progress', $short()['status']);
        $this->assertSame(1, $short()['steps'][0]['current']);

        $this->finishLessons($course, $this->student);
        $this->assertSame('earned', $short()['status']);
    }

    public function test_untouched_short_courses_are_not_listed(): void
    {
        $slugs = collect($this->actingAs($this->student)->getJson('/api/v1/my/certificates')->json('data'))->pluck('course.slug');
        $this->assertSame(['kitchen-auto-pilot'], $slugs->all());
    }

    public function test_public_verify_and_page(): void
    {
        $c = Certificate::create(['user_id' => $this->student->id, 'program_id' => $this->program->id, 'batch_id' => $this->batch->id, 'student_name' => 'Meera Joshi', 'course_title' => 'Kitchen Auto Pilot']);

        $this->getJson('/api/v1/certificates/'.strtolower($c->code))->assertOk()
            ->assertJsonPath('data.valid', true)->assertJsonPath('data.studentName', 'Meera Joshi')->assertJsonPath('data.batchName', 'Batch 01')
            ->assertJsonMissingPath('data.email')->assertJsonMissingPath('data.phone');
        $this->getJson('/api/v1/certificates/RB-NOTREAL1')->assertNotFound()->assertJsonPath('data.valid', false);

        $this->get("/certificates/{$c->code}")->assertOk()->assertSee('Meera Joshi')->assertSee('This certificate is real')->assertSee('<svg', false);
        $this->get('/certificates/RB-NOTREAL1')->assertNotFound()->assertSee('No certificate found');

        $c->update(['revoked_at' => now()]);
        $this->get("/certificates/{$c->code}")->assertOk()->assertSee('withdrawn');
        $this->getJson("/api/v1/certificates/{$c->code}")->assertJsonPath('data.valid', false);
    }

    public function test_only_team_can_mark_the_final_test(): void
    {
        $this->actingAs($this->student)->postJson("/api/v1/admin/enrollments/{$this->enrollment->id}/final-passed", ['passed' => true])->assertForbidden();
        $this->actingAs(User::factory()->team(Role::Coach)->create())->postJson("/api/v1/admin/enrollments/{$this->enrollment->id}/final-passed", ['passed' => true])
            ->assertOk()->assertJsonPath('data.finalPassed', true);
        $this->assertNotNull($this->enrollment->fresh()->final_passed_at);
    }

    public function test_my_certificates_needs_a_token(): void
    {
        $this->getJson('/api/v1/my/certificates')->assertUnauthorized();
    }
}
