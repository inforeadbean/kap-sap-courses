<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Attendance;
use App\Models\Batch;
use App\Models\ClassSession;
use App\Models\Enrollment;
use App\Models\Installment;
use App\Models\Lead;
use App\Models\Payment;
use App\Models\Program;
use App\Models\User;
use Database\Seeders\ProgramSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $coach;

    private User $superAdmin;

    private Batch $batch;

    private User $student;

    private Enrollment $enrollment;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(ProgramSeeder::class);
        $program = Program::where('slug', 'kitchen-auto-pilot')->firstOrFail();
        $this->admin = User::factory()->team(Role::Admin)->create(['name' => 'Bobby Singh']);
        $this->coach = User::factory()->team(Role::Coach)->create(['name' => 'Coach Anjali']);
        $this->superAdmin = User::factory()->team(Role::SuperAdmin)->create(['name' => 'Owner']);
        $this->batch = Batch::create([
            'program_id' => $program->id, 'name' => 'Batch 07 · Oct 2026', 'start_date' => now()->subDays(21)->toDateString(),
            'end_date' => now()->addWeeks(13)->toDateString(), 'seats' => 40, 'coach_id' => $this->admin->id, 'price' => 150000, 'status' => 'running',
        ]);
        $this->student = User::factory()->create(['name' => 'Ritu Sharma', 'phone' => '+919999900002', 'email' => 'ritu@example.com']);
        $this->enrollment = Enrollment::create(['user_id' => $this->student->id, 'batch_id' => $this->batch->id, 'status' => 'active', 'enrolled_at' => now()->subDays(25)]);
        $this->enrollment->installments()->createMany([
            ['label' => 'Booking amount', 'due_date' => now()->subDays(25)->toDateString(), 'amount' => 25000, 'paid_at' => now()->subDays(26), 'invoice_no' => 'RBH/26-27/0001'],
            ['label' => 'Instalment 1', 'due_date' => now()->subDays(3)->toDateString(), 'amount' => 25000],
            ['label' => 'Instalment 2', 'due_date' => now()->addDays(27)->toDateString(), 'amount' => 25000],
        ]);
    }

    /* ───────── Access ───────── */

    public function test_signed_out_and_students_cannot_use_the_admin_api(): void
    {
        $this->getJson('/api/v1/admin/leads')->assertUnauthorized();
        $this->actingAs($this->student)->getJson('/api/v1/admin/leads')->assertForbidden();
        $this->actingAs($this->student)->getJson('/api/v1/admin/overview')->assertForbidden();
    }

    public function test_coaches_see_learning_but_not_money_or_edits(): void
    {
        $this->actingAs($this->coach)->getJson('/api/v1/admin/students')->assertOk();
        $this->actingAs($this->coach)->getJson('/api/v1/admin/analytics/learning')->assertOk();
        $this->actingAs($this->coach)->getJson('/api/v1/admin/payments')->assertForbidden();
        $this->actingAs($this->coach)->getJson('/api/v1/admin/analytics/business')->assertForbidden();
        $this->actingAs($this->coach)->postJson('/api/v1/admin/leads', [])->assertForbidden();
        $this->actingAs($this->coach)->getJson('/api/v1/admin/overview')->assertOk()->assertJsonPath('data.revenueThisMonth', 0);
        $this->actingAs($this->coach)->getJson("/api/v1/admin/students/{$this->student->id}")->assertOk()->assertJsonPath('data.payments', []);
    }

    public function test_an_inactive_team_member_is_refused(): void
    {
        $this->admin->update(['is_active' => false]);
        $this->actingAs($this->admin)->getJson('/api/v1/admin/leads')->assertForbidden();
    }

    /* ───────── Leads ───────── */

    public function test_admin_adds_edits_and_deletes_a_lead(): void
    {
        $id = $this->actingAs($this->admin)->postJson('/api/v1/admin/leads', [
            'name' => 'Sanjay Patil', 'email' => 'Sanjay@Example.com', 'phone' => '98110 00011', 'city' => 'Pune',
            'businessGoals' => 'Industrial canteen', 'source' => 'Instagram', 'status' => 'new', 'assignedTo' => 'Coach Anjali',
        ])->assertCreated()
            ->assertJsonPath('data.email', 'sanjay@example.com')
            ->assertJsonPath('data.city', 'Pune')
            ->assertJsonPath('data.assignedTo', 'Coach Anjali')
            ->json('data.id');

        // The status dropdown sends only the status.
        $this->actingAs($this->admin)->patchJson("/api/v1/admin/leads/{$id}", ['status' => 'contacted'])->assertOk()
            ->assertJsonPath('data.status', 'contacted')
            ->assertJsonPath('data.name', 'Sanjay Patil');

        $this->actingAs($this->admin)->getJson('/api/v1/admin/leads')->assertOk()->assertJsonPath('data.0.id', $id);

        $this->actingAs($this->admin)->deleteJson("/api/v1/admin/leads/{$id}")->assertNoContent();
        $this->assertDatabaseMissing('leads', ['id' => $id]);
    }

    public function test_a_lead_can_only_be_given_to_the_team_and_needs_a_valid_status(): void
    {
        $base = ['name' => 'A Lead', 'email' => 'a@example.com', 'phone' => '9811000011', 'source' => 'Website', 'status' => 'new'];
        $this->actingAs($this->admin)->postJson('/api/v1/admin/leads', $base + ['assignedTo' => 'Ritu Sharma'])->assertUnprocessable()->assertJsonValidationErrors('assignedTo');
        $this->actingAs($this->admin)->postJson('/api/v1/admin/leads', ['status' => 'won'] + $base)->assertUnprocessable()->assertJsonValidationErrors('status');
    }

    public function test_website_leads_show_with_a_capitalised_source(): void
    {
        Lead::create(['name' => 'Web Lead', 'email' => 'w@example.com', 'phone' => '+919811000099', 'source' => 'website']);
        $this->actingAs($this->admin)->getJson('/api/v1/admin/leads')->assertJsonPath('data.0.source', 'Website')->assertJsonPath('data.0.status', 'new');
    }

    /* ───────── Students ───────── */

    public function test_the_student_list_shows_batch_money_and_progress(): void
    {
        $held = ClassSession::create(['batch_id' => $this->batch->id, 'title' => 'Held', 'starts_at' => now()->subDays(2), 'ends_at' => now()->subDays(2)->addHour()]);
        ClassSession::create(['batch_id' => $this->batch->id, 'title' => 'Missed', 'starts_at' => now()->subDay(), 'ends_at' => now()->subDay()->addHour()]);
        Attendance::create(['class_session_id' => $held->id, 'user_id' => $this->student->id, 'duration_sec' => 3000]);

        $row = $this->actingAs($this->admin)->getJson('/api/v1/admin/students')->assertOk()->json('data.0');

        $this->assertSame($this->student->id, $row['id']);
        $this->assertSame('Batch 07 · Oct 2026', $row['batchName']);
        $this->assertSame(25000, $row['paid']);
        $this->assertSame(150000, $row['total']);
        $this->assertSame(50, $row['attendancePct']);
        $this->assertNotNull($row['nextDue']);
    }

    public function test_team_accounts_are_not_listed_as_students(): void
    {
        Enrollment::create(['user_id' => $this->superAdmin->id, 'batch_id' => $this->batch->id, 'status' => 'active']);
        $ids = array_column($this->actingAs($this->admin)->getJson('/api/v1/admin/students')->json('data'), 'id');
        $this->assertSame([$this->student->id], $ids);
    }

    public function test_admin_adds_a_student_to_a_batch(): void
    {
        $res = $this->actingAs($this->admin)->postJson('/api/v1/admin/students', [
            'name' => 'Kavita Nair', 'email' => 'kavita@example.com', 'phone' => '+91 99999 00004',
            'batchName' => 'Batch 07 · Oct 2026', 'status' => 'active', 'total' => 140000,
        ])->assertCreated()->assertJsonPath('data.total', 140000)->assertJsonPath('data.paid', 0);

        $user = User::find($res->json('data.id'));
        $this->assertSame('+919999900004', $user->phone);
        $this->assertSame(Role::Student, $user->role);
        $this->assertSame(140000, Enrollment::where('user_id', $user->id)->value('fee_total'));
    }

    public function test_admin_gives_a_student_a_username_and_password_and_can_change_it(): void
    {
        $base = ['name' => 'Kavita Nair', 'email' => 'kavita@example.com', 'phone' => '99999 00004', 'batchName' => 'Batch 07 · Oct 2026', 'status' => 'active', 'total' => 140000];
        $res = $this->actingAs($this->admin)->postJson('/api/v1/admin/students', $base + ['username' => 'Kavita.N', 'password' => 'secret123'])
            ->assertCreated()->assertJsonPath('data.username', 'kavita.n');
        $this->postJson('/api/v1/auth/password/login', ['username' => 'kavita.n', 'password' => 'secret123'])->assertOk();

        // Blank password on edit keeps the old one; a new one replaces it.
        $id = $res->json('data.id');
        $this->actingAs($this->admin)->patchJson("/api/v1/admin/students/{$id}", ['password' => ''])->assertOk();
        $this->postJson('/api/v1/auth/password/login', ['username' => 'kavita.n', 'password' => 'secret123'])->assertOk();
        $this->actingAs($this->admin)->patchJson("/api/v1/admin/students/{$id}", ['password' => 'newpass99'])->assertOk();
        $this->postJson('/api/v1/auth/password/login', ['username' => 'kavita.n', 'password' => 'secret123'])->assertUnprocessable();

        // Usernames are unique, and must look like a username.
        $other = ['name' => 'Other One', 'email' => 'other@example.com', 'phone' => '99999 00005'] + $base;
        $this->actingAs($this->admin)->postJson('/api/v1/admin/students', $other + ['username' => 'KAVITA.n'])->assertJsonValidationErrors('username');
        $this->actingAs($this->admin)->postJson('/api/v1/admin/students', $other + ['username' => '9876'])->assertJsonValidationErrors('username');
    }

    public function test_a_student_needs_a_free_valid_number_and_a_real_batch(): void
    {
        $base = ['name' => 'X Y', 'email' => 'xy@example.com', 'batchName' => 'Batch 07 · Oct 2026', 'status' => 'active', 'total' => 150000];
        $this->actingAs($this->admin)->postJson('/api/v1/admin/students', $base + ['phone' => '12345'])->assertJsonValidationErrors('phone');
        $this->actingAs($this->admin)->postJson('/api/v1/admin/students', $base + ['phone' => '9999900002'])->assertJsonValidationErrors('phone');
        $this->actingAs($this->admin)->postJson('/api/v1/admin/students', ['batchName' => 'Nope', 'phone' => '9999900009'] + $base)->assertJsonValidationErrors('batchName');
    }

    public function test_admin_moves_a_student_and_changes_the_fee(): void
    {
        $next = Batch::create([
            'program_id' => $this->batch->program_id, 'name' => 'Batch 08 · Jan 2027', 'start_date' => now()->addDays(40)->toDateString(),
            'end_date' => now()->addDays(150)->toDateString(), 'seats' => 40, 'price' => 150000, 'status' => 'upcoming',
        ]);
        $this->actingAs($this->admin)->patchJson("/api/v1/admin/students/{$this->student->id}", ['batchName' => $next->name, 'status' => 'pending', 'total' => 150000])
            ->assertOk()
            ->assertJsonPath('data.batchName', 'Batch 08 · Jan 2027')
            ->assertJsonPath('data.status', 'pending');

        $this->enrollment->refresh();
        $this->assertSame($next->id, $this->enrollment->batch_id);
        $this->assertNull($this->enrollment->fee_total); // same as the batch price
    }

    public function test_a_student_with_payments_cannot_be_deleted_but_a_new_one_can(): void
    {
        $this->actingAs($this->admin)->deleteJson("/api/v1/admin/students/{$this->student->id}")->assertUnprocessable();

        $fresh = User::factory()->create(['phone' => '+919999900008']);
        Enrollment::create(['user_id' => $fresh->id, 'batch_id' => $this->batch->id, 'status' => 'pending']);
        $this->actingAs($this->admin)->deleteJson("/api/v1/admin/students/{$fresh->id}")->assertNoContent();
        $this->assertDatabaseMissing('users', ['id' => $fresh->id]);
    }

    public function test_the_student_profile_has_every_section(): void
    {
        $this->actingAs($this->admin)->getJson("/api/v1/admin/students/{$this->student->id}")->assertOk()
            ->assertJsonPath('data.student.id', $this->student->id)
            ->assertJsonStructure(['data' => ['city', 'businessType', 'lastActiveAt', 'watchTimeSec', 'loginsLast7d', 'homeworkAvgPct', 'attendance', 'modules', 'homework', 'doubts', 'payments', 'weeklyWatchMin']])
            ->assertJsonCount(3, 'data.payments')
            ->assertJsonCount(8, 'data.weeklyWatchMin');
    }

    /* ───────── Batches ───────── */

    public function test_admin_creates_and_edits_a_batch(): void
    {
        $id = $this->actingAs($this->admin)->postJson('/api/v1/admin/batches', [
            'name' => 'Batch 09 · Apr 2027', 'programTitle' => 'Kitchen Auto Pilot', 'startDate' => now()->addMonths(4)->toIso8601String(),
            'endDate' => now()->addMonths(8)->toIso8601String(), 'seats' => 30, 'coachName' => 'Coach Anjali', 'price' => 160000, 'status' => 'upcoming',
        ])->assertCreated()
            ->assertJsonPath('data.coachName', 'Coach Anjali')
            ->assertJsonPath('data.seatsTaken', 0)
            ->assertJsonPath('data.currentWeek', 0)
            ->json('data.id');

        $this->actingAs($this->admin)->patchJson("/api/v1/admin/batches/{$id}", ['seats' => 35])->assertOk()->assertJsonPath('data.seats', 35);
        $this->actingAs($this->admin)->deleteJson("/api/v1/admin/batches/{$id}")->assertNoContent();
    }

    public function test_a_batch_keeps_enough_seats_and_cannot_be_deleted_with_students(): void
    {
        $this->actingAs($this->admin)->patchJson("/api/v1/admin/batches/{$this->batch->id}", ['seats' => 0])->assertJsonValidationErrors('seats');
        $this->batch->update(['seats' => 1]);
        $this->actingAs($this->admin)->deleteJson("/api/v1/admin/batches/{$this->batch->id}")->assertUnprocessable();
        $this->assertDatabaseHas('batches', ['id' => $this->batch->id]);
    }

    public function test_batch_dates_and_names_are_checked(): void
    {
        $base = ['programTitle' => 'Kitchen Auto Pilot', 'seats' => 30, 'coachName' => 'Coach Anjali', 'price' => 1, 'status' => 'upcoming'];
        $this->actingAs($this->admin)->postJson('/api/v1/admin/batches', $base + ['name' => 'Batch X', 'startDate' => '2027-05-01T00:00:00Z', 'endDate' => '2027-04-01T00:00:00Z'])
            ->assertJsonValidationErrors('endDate');
        $this->actingAs($this->admin)->postJson('/api/v1/admin/batches', $base + ['name' => 'Batch 07 · Oct 2026', 'startDate' => '2027-05-01T00:00:00Z', 'endDate' => '2027-09-01T00:00:00Z'])
            ->assertJsonValidationErrors('name');
        $this->actingAs($this->admin)->postJson('/api/v1/admin/batches', ['coachName' => 'Ritu Sharma', 'name' => 'Batch Y', 'startDate' => '2027-05-01T00:00:00Z', 'endDate' => '2027-09-01T00:00:00Z'] + $base)
            ->assertJsonValidationErrors('coachName');
    }

    /* ───────── Payments ───────── */

    public function test_recording_a_payment_pays_the_oldest_open_instalment(): void
    {
        $row = $this->actingAs($this->admin)->postJson('/api/v1/admin/payments', [
            'studentName' => 'Ritu Sharma', 'batchName' => 'Batch 07 · Oct 2026', 'amount' => 25000, 'method' => 'UPI', 'status' => 'captured', 'paidAt' => now()->toIso8601String(),
        ])->assertCreated()->assertJsonPath('data.gst', 4500)->json('data');

        $this->assertMatchesRegularExpression('#^RBH/\d{2}-\d{2}/\d{4}$#', $row['invoiceNo']);
        $first = Installment::where('label', 'Instalment 1')->first();
        $this->assertNotNull($first->paid_at);
        $this->assertSame($first->id, Payment::find($row['id'])->installment_id);

        // A refund opens the instalment again.
        $this->actingAs($this->admin)->patchJson("/api/v1/admin/payments/{$row['id']}", ['status' => 'refunded'])->assertOk()->assertJsonPath('data.status', 'refunded');
        $this->assertNull($first->fresh()->paid_at);
    }

    public function test_a_payment_must_match_a_student_in_that_batch(): void
    {
        $this->actingAs($this->admin)->postJson('/api/v1/admin/payments', [
            'studentName' => 'Somebody Else', 'batchName' => 'Batch 07 · Oct 2026', 'amount' => 100, 'method' => 'UPI', 'status' => 'captured', 'paidAt' => now()->toIso8601String(),
        ])->assertJsonValidationErrors('studentName');
    }

    public function test_only_the_super_admin_deletes_payments(): void
    {
        $p = Payment::create(['user_id' => $this->student->id, 'enrollment_id' => $this->enrollment->id, 'amount' => 25000, 'gst' => 4500, 'method' => 'UPI', 'status' => 'captured', 'paid_at' => now()]);
        $this->actingAs($this->admin)->deleteJson("/api/v1/admin/payments/{$p->id}")->assertForbidden();
        $this->actingAs($this->superAdmin)->deleteJson("/api/v1/admin/payments/{$p->id}")->assertNoContent();
        $this->actingAs($this->admin)->getJson('/api/v1/admin/payments')->assertOk()->assertJsonCount(0, 'data');
    }

    /* ───────── Overview and analytics ───────── */

    public function test_overview_and_analytics_return_every_figure(): void
    {
        Payment::create(['user_id' => $this->student->id, 'enrollment_id' => $this->enrollment->id, 'amount' => 25000, 'gst' => 4500, 'method' => 'Card', 'status' => 'captured', 'paid_at' => now()]);
        Lead::create(['name' => 'Ritu', 'email' => 'ritu@example.com', 'phone' => '+919999900002', 'source' => 'Website', 'status' => 'approved']);
        Lead::create(['name' => 'New', 'email' => 'n@example.com', 'phone' => '+919811000001', 'source' => 'Instagram', 'status' => 'new']);

        $this->actingAs($this->admin)->getJson('/api/v1/admin/overview')->assertOk()
            ->assertJsonPath('data.revenueThisMonth', 25000)
            ->assertJsonPath('data.activeStudents', 1)
            ->assertJsonPath('data.newLeads', 1)
            ->assertJsonCount(6, 'data.revenueByMonth')
            ->assertJsonPath('data.leadFunnel.3', ['stage' => 'Enrolled', 'count' => 1]);

        $this->actingAs($this->admin)->getJson('/api/v1/admin/analytics/business')->assertOk()
            ->assertJsonPath('data.collectedThisMonth', 25000)
            ->assertJsonPath('data.leadConversionPct', 50)
            ->assertJsonPath('data.outstanding', 100000) // 1,50,000 fee - 25,000 paid instalment - 25,000 payment above
            ->assertJsonPath('data.overdueCount', 1)
            ->assertJsonCount(12, 'data.revenueByMonth')
            ->assertJsonStructure(['data' => ['revenueFY', 'avgFeePerStudent', 'refundPct', 'leadsBySource', 'revenueByBatch', 'paymentMethods', 'dues']]);

        $this->actingAs($this->coach)->getJson('/api/v1/admin/analytics/learning')->assertOk()
            ->assertJsonStructure(['data' => ['avgProgress', 'avgAttendance', 'submissionRate', 'avgScore', 'openDoubts', 'avgAnswerHours', 'attendanceByWeek', 'moduleCompletion', 'lessonDropoff', 'homeworkSubmission', 'atRisk']])
            ->assertJsonPath('data.atRisk.0.studentId', $this->student->id);
    }

    public function test_learning_analytics_counts_homework_and_marks(): void
    {
        $a = \App\Models\Assignment::create(['batch_id' => $this->batch->id, 'title' => 'Budget sheet', 'description' => 'One page.', 'due_at' => now()->subDay(), 'max_score' => 10]);
        \App\Models\AssignmentSubmission::create(['assignment_id' => $a->id, 'user_id' => $this->student->id, 'text' => 'Done', 'score' => 8, 'reviewed_by' => $this->admin->id, 'submitted_at' => now()->subDays(2)]);

        $this->actingAs($this->admin)->getJson('/api/v1/admin/analytics/learning')->assertOk()
            ->assertJsonPath('data.avgScore', 80)
            ->assertJsonPath('data.submissionRate', 100)
            ->assertJsonPath('data.homeworkSubmission.0', ['label' => 'Budget sheet', 'value' => 100, 'note' => '100% submitted']);
    }

    public function test_the_team_sees_every_question_open_first(): void
    {
        \App\Models\Doubt::create(['user_id' => $this->student->id, 'category' => 'Business', 'subject' => 'Answered one', 'body' => 'Body text here', 'answer_body' => 'Yes', 'answered_by' => $this->admin->id, 'answered_at' => now()]);
        \App\Models\Doubt::create(['user_id' => $this->student->id, 'category' => 'Business', 'subject' => 'Open one', 'body' => 'Body text here']);

        $this->actingAs($this->coach)->getJson('/api/v1/admin/doubts')->assertOk()
            ->assertJsonPath('data.0.subject', 'Open one')
            ->assertJsonPath('data.0.studentName', 'Ritu Sharma')
            ->assertJsonPath('data.1.status', 'answered');
        $this->actingAs($this->student)->getJson('/api/v1/admin/doubts')->assertForbidden();
    }

    public function test_the_team_sees_every_class(): void
    {
        ClassSession::create(['batch_id' => $this->batch->id, 'title' => 'Later', 'starts_at' => now()->addDay(), 'ends_at' => now()->addDay()->addHour()]);
        ClassSession::create(['batch_id' => $this->batch->id, 'title' => 'Earlier', 'starts_at' => now()->subDay(), 'ends_at' => now()->subDay()->addHour()]);

        $this->actingAs($this->coach)->getJson('/api/v1/admin/sessions')->assertOk()
            ->assertJsonPath('data.0.title', 'Earlier')
            ->assertJsonPath('data.0.status', 'completed')
            ->assertJsonPath('data.1.batchName', 'Batch 07 · Oct 2026');
    }

    public function test_the_coach_list_has_the_team_only(): void
    {
        $names = array_column($this->actingAs($this->admin)->getJson('/api/v1/admin/coaches')->assertOk()->json('data'), 'name');
        $this->assertSame(['Bobby Singh', 'Coach Anjali', 'Owner'], $names);
    }
}
