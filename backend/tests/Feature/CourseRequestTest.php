<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Batch;
use App\Models\CourseRequest;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Program;
use App\Models\User;
use Database\Seeders\ProgramSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** A locked course: the student asks, the team approves, the course opens. No prices, no payment. */
class CourseRequestTest extends TestCase
{
    use RefreshDatabase;

    private User $student;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(ProgramSeeder::class);
        Http::fake(['www.youtube.com/*' => Http::response('<feed xmlns="http://www.w3.org/2005/Atom"></feed>')]);
        $this->student = User::factory()->create();
        $this->admin = User::factory()->team(Role::Admin)->create(['name' => 'Asha Admin']);
    }

    private function program(string $slug): Program
    {
        return Program::where('slug', $slug)->firstOrFail();
    }

    private function lastLesson(string $slug): Lesson
    {
        return $this->program($slug)->lessons()->orderByDesc('week')->orderByDesc('lessons.id')->firstOrFail();
    }

    private function row(string $slug, ?User $as = null): array
    {
        return collect($this->actingAs($as ?? $this->student)->getJson('/api/v1/home')->assertOk()->json('data.featured'))->firstWhere('slug', $slug);
    }

    private function ask(string $slug, ?User $as = null): CourseRequest
    {
        $this->actingAs($as ?? $this->student)->postJson("/api/v1/home/courses/{$slug}/request")->assertSuccessful();

        return CourseRequest::where('user_id', ($as ?? $this->student)->id)->where('program_id', $this->program($slug)->id)->firstOrFail();
    }

    private function decide(CourseRequest $r, array $body, ?User $as = null)
    {
        return $this->actingAs($as ?? $this->admin)->patchJson("/api/v1/admin/course-requests/{$r->id}", $body);
    }

    private function batch(array $extra = []): Batch
    {
        return Batch::create($extra + ['program_id' => $this->program(ProgramSeeder::KAP)->id, 'name' => 'Batch 01', 'start_date' => today(), 'end_date' => today()->addWeeks(52), 'seats' => 30, 'price' => 675000, 'status' => 'running']);
    }

    public function test_every_course_is_locked_until_the_team_approves(): void
    {
        foreach ([ProgramSeeder::KAP, ProgramSeeder::SAP] as $slug) {
            $lesson = $this->lastLesson($slug);
            $this->assertFalse($this->row($slug)['owned']);
            $this->actingAs($this->student)->getJson("/api/v1/programs/{$slug}/modules")->assertForbidden();
            $this->getJson("/api/v1/lessons/{$lesson->id}/stream")->assertNotFound();
            $this->postJson("/api/v1/lessons/{$lesson->id}/progress", ['position' => 5])->assertNotFound();
        }
        $this->getJson('/api/v1/my/courses')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/my/enrollments')->assertOk()->assertJsonCount(0, 'data');

        // Asking opens nothing by itself, and asking twice keeps one request.
        $this->postJson('/api/v1/home/courses/'.ProgramSeeder::SAP.'/request', ['note' => 'I run a canteen'])->assertCreated()->assertJsonPath('data.status', 'pending');
        $this->postJson('/api/v1/home/courses/'.ProgramSeeder::SAP.'/request')->assertOk();
        $this->postJson('/api/v1/home/courses/'.ProgramSeeder::SAP.'/buy')->assertOk(); // the app build already out
        $this->assertSame(1, CourseRequest::count());
        $this->assertSame('I run a canteen', CourseRequest::first()->note);
        $this->assertSame('pending', $this->row(ProgramSeeder::SAP)['request']['status']);
        $this->getJson('/api/v1/programs/'.ProgramSeeder::SAP.'/modules')->assertForbidden();
    }

    public function test_approval_opens_a_self_paced_course_for_that_student_only(): void
    {
        $r = $this->ask(ProgramSeeder::SAP);
        $list = $this->actingAs($this->admin)->getJson('/api/v1/admin/course-requests')->assertOk()->json('data');
        $this->assertSame([$this->student->name, 'Sales Auto Pilot', 'pending'], [$list[0]['student']['name'], $list[0]['course']['title'], $list[0]['status']]);

        $this->decide($r, ['status' => 'approved'])->assertOk()->assertJsonPath('data.decidedBy', 'Asha Admin');
        $row = $this->row(ProgramSeeder::SAP);
        $this->assertTrue($row['owned']);
        $this->assertNull($row['request']);
        $this->assertSame(1, $row['learners']);
        $this->getJson('/api/v1/my/courses?kind=short')->assertJsonPath('data.0.slug', ProgramSeeder::SAP);
        $this->postJson('/api/v1/lessons/'.$this->lastLesson(ProgramSeeder::SAP)->id.'/progress', ['position' => 5])->assertOk();
        $this->postJson('/api/v1/home/courses/'.ProgramSeeder::SAP.'/request')->assertUnprocessable(); // already open

        $this->assertFalse($this->row(ProgramSeeder::KAP)['owned']);
        $this->assertFalse($this->row(ProgramSeeder::SAP, User::factory()->create())['owned']);
        // Answering twice is refused, so two admins can't overwrite each other.
        $this->decide($r, ['status' => 'approved'])->assertUnprocessable();
        $this->decide($r, ['status' => 'rejected'])->assertUnprocessable();
    }

    public function test_approved_kap_is_fully_open_without_a_batch(): void
    {
        $r = $this->ask(ProgramSeeder::KAP);
        $this->decide($r, ['status' => 'approved'])->assertOk();

        $e = $this->actingAs($this->student)->getJson('/api/v1/my/enrollments')->assertOk()->assertJsonCount(1, 'data')->json('data.0');
        $this->assertSame(['active', 1, 0, 'Full access'], [$e['status'], $e['currentWeek'], $e['batch']['price'], $e['batch']['name']]);
        $lessons = collect($this->getJson('/api/v1/programs/'.ProgramSeeder::KAP.'/modules')->assertOk()->json('data'))->flatMap(fn ($m) => $m['lessons']);
        $this->assertNotEmpty($lessons);
        $this->assertEmpty($lessons->where('locked', true));
        $this->postJson('/api/v1/lessons/'.$this->lastLesson(ProgramSeeder::KAP)->id.'/progress', ['position' => 5])->assertOk();
        $this->assertSame(0, Enrollment::count());

        // Finishing every lesson early does not give the certificate: the course year has to pass as well.
        foreach ($this->program(ProgramSeeder::KAP)->lessons()->pluck('lessons.id') as $id) {
            LessonProgress::updateOrCreate(['user_id' => $this->student->id, 'lesson_id' => $id], ['watched_sec' => 45, 'completed_at' => now()]);
        }
        $this->getJson('/api/v1/my/certificates')->assertOk()->assertJsonPath('data.0.status', 'in_progress')->assertJsonPath('data.0.course.batchName', null);
        $this->travel(53)->weeks();
        $this->getJson('/api/v1/my/certificates')->assertOk()->assertJsonPath('data.0.status', 'earned');
    }

    public function test_approval_can_also_put_the_student_in_a_batch(): void
    {
        $batch = $this->batch(['seats' => 1]);
        $r = $this->ask(ProgramSeeder::KAP);
        $other = $this->ask(ProgramSeeder::KAP, User::factory()->create());
        $sap = $this->ask(ProgramSeeder::SAP);

        $this->decide($sap, ['status' => 'approved', 'batchId' => $batch->id])->assertUnprocessable(); // another course's batch
        $this->decide($r, ['status' => 'approved', 'batchId' => $batch->id])->assertOk()->assertJsonPath('data.batchName', 'Batch 01');
        $this->assertSame('active', Enrollment::where('user_id', $this->student->id)->where('batch_id', $batch->id)->value('status'));
        // A full batch leaves the request waiting.
        $this->decide($other, ['status' => 'approved', 'batchId' => $batch->id])->assertUnprocessable();
        $this->assertSame('pending', $other->refresh()->status);

        $this->actingAs($this->student)->getJson('/api/v1/my/enrollments')->assertJsonCount(1, 'data')->assertJsonPath('data.0.batch.name', 'Batch 01');
        $lessons = collect($this->getJson('/api/v1/programs/'.ProgramSeeder::KAP.'/modules')->json('data'))->flatMap(fn ($m) => $m['lessons']);
        $this->assertEmpty($lessons->where('locked', true)); // approved = the whole course, not week by week

        // Taking access back locks the course and frees the seat.
        $this->decide($r, ['status' => 'revoked'])->assertOk();
        $this->assertFalse($this->row(ProgramSeeder::KAP)['owned']);
        $this->assertSame('cancelled', Enrollment::where('user_id', $this->student->id)->value('status'));
    }

    public function test_a_rejected_student_sees_the_reply_and_can_ask_again(): void
    {
        $r = $this->ask(ProgramSeeder::SAP);
        $this->decide($r, ['status' => 'rejected', 'reply' => 'Please call us first'])->assertOk();
        $this->assertSame(['rejected', 'Please call us first'], [$this->row(ProgramSeeder::SAP)['request']['status'], $this->row(ProgramSeeder::SAP)['request']['reply']]);

        $again = $this->ask(ProgramSeeder::SAP);
        $this->assertSame([$r->id, 'pending', null], [$again->id, $again->status, $again->reply]);
    }

    public function test_only_admins_answer_and_the_team_does_not_ask(): void
    {
        $r = $this->ask(ProgramSeeder::SAP);
        $coach = User::factory()->team(Role::Coach)->create();
        $this->actingAs($coach)->getJson('/api/v1/admin/course-requests')->assertOk();
        $this->decide($r, ['status' => 'approved'], $coach)->assertForbidden();
        $this->decide($r, ['status' => 'approved'], $this->student)->assertForbidden();
        $this->actingAs($this->student)->getJson('/api/v1/admin/course-requests')->assertForbidden();
        $this->actingAs($this->admin)->postJson('/api/v1/home/courses/'.ProgramSeeder::SAP.'/request')->assertUnprocessable();
        $this->assertTrue($this->row(ProgramSeeder::SAP, $this->admin)['owned']);
    }

    public function test_an_open_course_needs_no_request_and_a_draft_stays_hidden(): void
    {
        $sap = $this->program(ProgramSeeder::SAP);
        $body = ['title' => $sap->title, 'tagline' => 'Win more food contracts', 'level' => 'Beginner', 'coachId' => $this->admin->id, 'publish' => true];
        $this->actingAs($this->admin)->patchJson('/api/v1/admin/courses/'.$sap->slug, $body + ['access' => 'open'])->assertOk();
        $this->assertTrue($this->row(ProgramSeeder::SAP)['owned']);

        // Saving without the setting keeps it; back to "request" locks it again.
        $this->actingAs($this->admin)->patchJson('/api/v1/admin/courses/'.$sap->slug, $body)->assertOk();
        $this->assertSame('open', $sap->refresh()->access);
        $this->actingAs($this->admin)->patchJson('/api/v1/admin/courses/'.$sap->slug, $body + ['access' => 'request'])->assertOk();
        $this->assertFalse($this->row(ProgramSeeder::SAP)['owned']);

        $this->decide($this->ask(ProgramSeeder::SAP), ['status' => 'approved'])->assertOk();
        $sap->update(['is_published' => false]);
        $this->actingAs($this->student)->getJson('/api/v1/programs/'.ProgramSeeder::SAP.'/modules')->assertForbidden();
        $this->postJson('/api/v1/home/courses/'.ProgramSeeder::SAP.'/request')->assertNotFound();
    }
}
