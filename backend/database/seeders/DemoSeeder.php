<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Models\Announcement;
use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\Attendance;
use App\Models\Doubt;
use App\Models\Batch;
use App\Models\ClassSession;
use App\Models\Enrollment;
use App\Models\Lead;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Payment;
use App\Models\Program;
use App\Models\User;
use App\Services\PaymentLedger;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;

/**
 * Local demo data: coaches, one running batch with classes around today, a demo student, and the
 * super admin enrolled so the student portal has something to show. Only runs in the local environment.
 */
class DemoSeeder extends Seeder
{
    public function run(): void
    {
        $program = Program::where('slug', ProgramSeeder::KAP)->firstOrFail();

        $bobby = User::updateOrCreate(
            ['email' => 'bobby@redbean.test'],
            ['name' => 'Bobby Singh', 'title' => 'MD, Red Bean Hospitality', 'role' => Role::Admin, 'is_active' => true],
        );
        $anjali = User::updateOrCreate(
            ['email' => 'anjali@redbean.test'],
            ['name' => 'Coach Anjali', 'title' => 'Operations coach', 'role' => Role::Coach, 'is_active' => true],
        );
        // Short courses get their coach once the coaches exist.
        Program::where('slug', ProgramSeeder::SAP)->update(['coach_id' => $bobby->id]);

        $student = User::updateOrCreate(
            ['phone' => '+919999900001'],
            ['name' => 'Demo Student', 'email' => 'student@redbean.test', 'role' => Role::Student, 'is_active' => true, 'phone_verified_at' => now()],
        );

        $start = CarbonImmutable::now('Asia/Kolkata')->subDays(44)->startOfDay();
        $batch = Batch::updateOrCreate(
            ['program_id' => $program->id, 'name' => 'Batch 07 · Oct 2026'],
            ['start_date' => $start, 'end_date' => $start->addWeeks(16), 'seats' => 40, 'coach_id' => $bobby->id, 'price' => 150000, 'status' => 'running'],
        );

        $students = collect([$student, User::where('role', Role::SuperAdmin)->first()])->filter();
        foreach ($students as $s) {
            Enrollment::updateOrCreate(['user_id' => $s->id, 'batch_id' => $batch->id], ['status' => 'active', 'enrolled_at' => $start->subDays(9)]);
        }

        if (! $batch->sessions()->exists()) {
            $this->seedSessions($batch, $bobby, $anjali, $students);
            $this->seedProgress($program, $batch, $students);
            $this->seedExtras($batch, $bobby, $students);
        }

        // Admin console data: runs once, also on a database seeded before the console existed.
        if (! Payment::exists()) {
            $this->seedAdmin($program, $batch, $bobby, $anjali);
        }
    }

    /**
     * Leads, a few more students with different attendance and fee situations, an upcoming batch, and a
     * payment for every paid instalment, so the admin lists and analytics show real numbers.
     */
    private function seedAdmin(Program $program, Batch $batch, User $bobby, User $anjali): void
    {
        $ledger = app(PaymentLedger::class);
        $start = CarbonImmutable::parse($batch->start_date);

        Batch::updateOrCreate(
            ['program_id' => $program->id, 'name' => 'Batch 08 · Jan 2027'],
            ['start_date' => now()->addDays(52)->toDateString(), 'end_date' => now()->addDays(52)->addWeeks(16)->toDateString(), 'seats' => 40, 'coach_id' => $anjali->id, 'price' => 150000, 'status' => 'upcoming'],
        );

        // name, phone, email, attended share of held classes, lessons done share, instalments paid, last one late
        $extra = [
            ['Ritu Sharma', '+919999900002', 'ritu@redbean.test', 1.0, 1.0, 4, false],
            ['Imran Qureshi', '+919999900003', 'imran@redbean.test', 0.6, 0.5, 3, true],
            ['Kavita Nair', '+919999900004', 'kavita@redbean.test', 0.85, 0.8, 4, false],
            ['Harpreet Gill', '+919999900005', 'harpreet@redbean.test', 0.4, 0.25, 2, true],
        ];
        $held = ClassSession::where('batch_id', $batch->id)->where('is_cancelled', false)->where('ends_at', '<', now())->orderBy('starts_at')->get();
        $lessons = $program->lessons()->where('week', '<', $batch->currentWeek())->orderBy('lessons.id')->get();

        foreach ($extra as [$name, $phone, $email, $att, $prog, $paidCount, $late]) {
            $u = User::updateOrCreate(['phone' => $phone], ['name' => $name, 'email' => $email, 'role' => Role::Student, 'is_active' => true, 'phone_verified_at' => now()]);
            $e = Enrollment::updateOrCreate(['user_id' => $u->id, 'batch_id' => $batch->id], ['status' => 'active', 'enrolled_at' => $start->subDays(5)]);
            foreach ($held->take((int) round($held->count() * $att)) as $s) {
                Attendance::firstOrCreate(['class_session_id' => $s->id, 'user_id' => $u->id], ['joined_at' => $s->starts_at, 'left_at' => $s->ends_at, 'duration_sec' => (int) $s->starts_at->diffInSeconds($s->ends_at)]);
            }
            foreach ($lessons->take((int) round($lessons->count() * $prog)) as $l) {
                LessonProgress::updateOrCreate(['user_id' => $u->id, 'lesson_id' => $l->id], ['watched_sec' => $l->duration_sec, 'completed_at' => now()->subDays(4)]);
            }
            if (! $e->installments()->exists()) {
                foreach (['Booking amount', 'Instalment 1', 'Instalment 2', 'Instalment 3', 'Instalment 4', 'Instalment 5'] as $i => $label) {
                    // The unpaid one right after the paid ones is overdue for late payers.
                    $due = $i < $paidCount ? $start->addDays(-9 + $i * 14) : ($i === $paidCount && $late ? now()->subDays(6) : now()->addDays(4 + ($i - $paidCount) * 30));
                    $e->installments()->create(['label' => $label, 'due_date' => $due->toDateString(), 'amount' => 25000]);
                }
            }
        }

        // A payment for every paid-or-to-be-paid instalment, oldest first, through the ledger like the console does.
        $methods = ['UPI', 'UPI', 'Card', 'Netbanking', 'UPI', 'EMI'];
        $n = 0;
        foreach (Enrollment::with('installments', 'user')->where('batch_id', $batch->id)->get() as $e) {
            $paidCount = collect($extra)->firstWhere(1, $e->user->phone)[5] ?? null;
            foreach ($e->installments->sortBy('due_date')->values() as $i => $inst) {
                $already = (bool) $inst->paid_at;
                if (! $already && ($paidCount === null || $i >= $paidCount)) {
                    continue;
                }
                $paidAt = $already ? $inst->paid_at : CarbonImmutable::parse($inst->due_date)->subDay();
                $p = new Payment([
                    'user_id' => $e->user_id, 'enrollment_id' => $e->id, 'installment_id' => $already ? $inst->id : null,
                    'amount' => $inst->amount, 'gst' => $ledger->gst($inst->amount), 'method' => $methods[$n++ % count($methods)],
                    'status' => 'captured', 'invoice_no' => $inst->invoice_no, 'paid_at' => $paidAt, 'recorded_by' => $bobby->id,
                ]);
                $ledger->sync($p);
            }
        }
        // One refund, so the refund share is not always zero.
        $refund = Payment::where('status', 'captured')->latest('paid_at')->first();
        if ($refund) {
            $copy = $refund->replicate(['invoice_no', 'installment_id', 'razorpay_payment_id']);
            $copy->fill(['status' => 'refunded', 'paid_at' => now()->subDays(20)])->save();
        }

        // Leads from the website and social, at every stage. Two match students, so the funnel shows conversions.
        $leads = [
            ['Ritu Sharma', 'ritu@redbean.test', '+919999900002', 'Delhi', 'Run the canteen at two hospitals', 'Website', 'approved', 40],
            ['Imran Qureshi', 'imran@redbean.test', '+919999900003', 'Lucknow', 'Move from catering to contracts', 'Referral', 'approved', 38],
            ['Sanjay Patil', 'sanjay.p@example.com', '+919811000011', 'Pune', 'Industrial canteen for 600 workers', 'Instagram', 'new', 1],
            ['Meena Iyer', 'meena.iyer@example.com', '+919811000012', 'Chennai', 'Hospital kitchen setup', 'YouTube', 'new', 2],
            ['Aditya Rao', 'aditya.rao@example.com', '+919811000013', 'Hyderabad', 'Corporate cafeterias', 'Website', 'contacted', 5],
            ['Farah Khan', 'farah.k@example.com', '+919811000014', 'Mumbai', 'College mess contract', 'WhatsApp', 'contacted', 8],
            ['Gurpreet Singh', 'gurpreet.s@example.com', '+919811000015', 'Ludhiana', 'Factory canteen', 'Webinar', 'rejected', 15],
            ['Neha Gupta', 'neha.g@example.com', '+919811000016', 'Jaipur', 'Start a food contract business', 'Instagram', 'new', 0],
        ];
        foreach ($leads as [$name, $email, $phone, $city, $goals, $source, $status, $daysAgo]) {
            $lead = Lead::firstOrCreate(['phone' => $phone], [
                'name' => $name, 'email' => $email, 'city' => $city, 'business_goals' => $goals, 'source' => $source, 'status' => $status,
                'assigned_to' => $status === 'new' ? null : $bobby->id,
            ]);
            $lead->forceFill(['created_at' => now()->subDays($daysAgo)])->save();
        }
    }

    /** Fee plan, announcements, assignments and a doubt, so every student page has something to show. */
    private function seedExtras(Batch $batch, User $bobby, $students): void
    {
        $start = CarbonImmutable::parse($batch->start_date);
        $plan = [
            ['Booking amount', -9, true, 'RBH/26-27/0412'],
            ['Instalment 1', 0, true, 'RBH/26-27/0458'],
            ['Instalment 2', 30, true, 'RBH/26-27/0533'],
            ['Instalment 3', 41, true, 'RBH/26-27/0601'],
            ['Instalment 4', null, false, null], // due in 4 days
            ['Instalment 5', null, false, null], // due in 34 days
        ];
        foreach ($students as $s) {
            $enrollment = Enrollment::where('user_id', $s->id)->where('batch_id', $batch->id)->first();
            foreach ($plan as $i => [$label, $offset, $paid, $invoice]) {
                $due = $offset === null ? now()->addDays($i === 4 ? 4 : 34) : $start->addDays($offset);
                $enrollment->installments()->create([
                    'label' => $label,
                    'due_date' => $due->toDateString(),
                    'amount' => 25000,
                    'paid_at' => $paid ? $due->subDay() : null,
                    // Invoice numbers are unique across the company, so make them per student.
                    'invoice_no' => $invoice ? $invoice.'-'.$s->id : null,
                ]);
            }
        }

        foreach ([
            ['Hygiene audit checklist uploaded', 'Download the 62-point kitchen checklist from Resources before Thursday\'s audit practice.', true],
            ['Offline meet-up · Delhi', 'Batch 07 meet-up on the 14th. Register from the Events tab.', false],
        ] as [$title, $body, $pinned]) {
            Announcement::create(['batch_id' => null, 'title' => $title, 'body' => $body, 'pinned' => $pinned]);
        }

        Assignment::create([
            'batch_id' => $batch->id, 'title' => 'Draft a HACCP plan for a 200-bed hospital kitchen', 'module_title' => 'SOPs & Food Safety',
            'description' => 'List the hazards, critical control points and monitoring steps for one meal service.',
            'due_at' => now()->addDays(5), 'max_score' => 20,
        ]);
        $done = Assignment::create([
            'batch_id' => $batch->id, 'title' => 'Site budget worksheet', 'module_title' => 'Kitchen Setup',
            'description' => 'Build a one-page budget for a new 150-bed site.', 'due_at' => now()->subDays(12), 'max_score' => 10,
        ]);
        foreach ($students as $s) {
            AssignmentSubmission::create([
                'assignment_id' => $done->id, 'user_id' => $s->id, 'text' => 'Budget attached: equipment 38%, manpower 41%, consumables 21%.',
                'score' => 8, 'feedback' => 'Good split. Add a contingency line next time.', 'reviewed_by' => $bobby->id, 'submitted_at' => now()->subDays(13),
            ]);
        }

        Doubt::create([
            'user_id' => $students->first()->id, 'category' => 'Live class', 'subject' => 'Which FSSAI licence for a hospital canteen?',
            'body' => 'Do we need a central or a state licence for a 120-bed hospital canteen?', 'session_title' => 'FSSAI licences and renewals',
            'answer_body' => 'State licence if turnover is under 20 crore. We will cover the exceptions in Thursday\'s class.', 'answered_by' => $bobby->id, 'answered_at' => now()->subDay(),
        ]);
    }

    private function seedSessions(Batch $batch, User $bobby, User $anjali, $students): void
    {
        $now = CarbonImmutable::now('Asia/Kolkata');
        // Times are Indian times; convert to UTC before saving (the app stores UTC).
        $at = fn (int $day, int $hour, int $min = 0) => $now->addDays($day)->setTime($hour, $min)->utc();

        // day offset, hour, minutes, title, type, coach, module, week, cancelled
        $seeds = [
            [-12, 19, 120, 'Workflow mapping for 3 meal services', 'live', $bobby, 'Kitchen Setup', 4, false],
            [-10, 19, 120, 'Daily SOPs that run without you', 'live', $bobby, 'SOPs & Food Safety', 5, false],
            [-8, 11, 90, 'Webinar: Winning hospital tenders in 2027', 'webinar', $bobby, null, null, false],
            [-7, 19, 120, 'HACCP plan, step by step', 'live', $bobby, 'SOPs & Food Safety', 5, false],
            [-5, 19, 120, 'Hygiene audits made simple', 'live', $bobby, 'SOPs & Food Safety', 6, false],
            [-3, 19, 120, 'FSSAI licences and renewals', 'live', $bobby, 'SOPs & Food Safety', 6, false],
            [-2, 17, 30, 'Mentorship: proposal review', 'mentorship', $bobby, null, null, false],
            [1, 19, 120, 'Discipline class: The owner\'s morning', 'live', $anjali, null, 7, false],
            [2, 19, 120, 'Audit practice: kitchen walkthrough', 'live', $bobby, 'SOPs & Food Safety', 7, false],
            [4, 11, 90, 'Webinar: Pricing cost-plus contracts', 'webinar', $bobby, null, null, false],
            [5, 19, 120, 'Recipe cost cards', 'live', $bobby, 'Costing & Control', 8, false],
            [7, 16, 30, 'Mentorship: site expansion plan', 'mentorship', $bobby, null, null, false],
            [8, 19, 120, 'Inventory and vendor management', 'live', $bobby, 'Costing & Control', 8, false],
            [9, 19, 120, 'Guest session: Hospital procurement', 'live', $anjali, null, null, true],
            [12, 19, 120, 'Your food-cost dashboard', 'live', $bobby, 'Costing & Control', 9, false],
        ];

        foreach ($seeds as $i => [$day, $hour, $mins, $title, $type, $coach, $module, $week, $cancelled]) {
            $starts = $at($day, $hour);
            $ends = $starts->addMinutes($mins);
            $past = $ends->isPast();
            $recorded = $type !== 'mentorship' && ! $cancelled;

            $session = ClassSession::create([
                'batch_id' => $batch->id,
                'title' => $title,
                'type' => $type,
                'coach_id' => $coach->id,
                'starts_at' => $starts,
                'ends_at' => $ends,
                'is_cancelled' => $cancelled,
                'module_title' => $module,
                'week' => $week,
                'platform' => 'zoom',
                'recording_enabled' => $type !== 'mentorship',
                'recording_status' => ! $recorded ? 'off' : ($past ? 'ready' : 'scheduled'),
                'recording_duration_sec' => $recorded && $past ? $mins * 60 - 300 - ($i % 5) * 120 : null,
            ]);

            if ($past && ! $cancelled && $i % 5 !== 3) {
                foreach ($students as $s) {
                    Attendance::create([
                        'class_session_id' => $session->id,
                        'user_id' => $s->id,
                        'joined_at' => $starts->addMinutes(2),
                        'left_at' => $ends->subMinutes(5),
                        'duration_sec' => (int) round($mins * 60 * (0.82 + ($i % 4) * 0.05)),
                    ]);
                }
            }
        }

        // One class running right now and one about to open, to try the join flow.
        $live = now()->subMinutes(22);
        ClassSession::create([
            'batch_id' => $batch->id, 'title' => 'Live Q&A: Your compliance doubts', 'type' => 'live', 'coach_id' => $bobby->id,
            'description' => 'Bring your SOP and HACCP questions. Open floor with MD Sir.',
            'starts_at' => $live, 'ends_at' => $live->copy()->addMinutes(90), 'module_title' => 'SOPs & Food Safety', 'week' => 7,
            'platform' => 'zoom', 'recording_enabled' => true, 'recording_status' => 'recording',
        ]);
        $soon = now()->addMinutes(7);
        ClassSession::create([
            'batch_id' => $batch->id, 'title' => 'Hot seat: Cost-plus pricing clinic', 'type' => 'webinar', 'coach_id' => $bobby->id,
            'description' => 'Three students present a live contract. Everyone learns.',
            'starts_at' => $soon, 'ends_at' => $soon->copy()->addMinutes(60), 'module_title' => 'Client Handling', 'week' => 7,
            'platform' => 'zoom', 'recording_enabled' => true, 'recording_status' => 'scheduled',
        ]);
    }

    private function seedProgress(Program $program, Batch $batch, $students): void
    {
        $week = $batch->currentWeek();

        // Sales Auto Pilot is part way through (first module done), so Learn has something to carry on with.
        $sales = Program::where('slug', ProgramSeeder::SAP)->first();
        $firstModule = $sales?->modules()->orderBy('sort')->first();
        foreach ($firstModule?->lessons()->orderBy('id')->get() ?? [] as $lesson) {
            foreach ($students as $s) {
                LessonProgress::updateOrCreate(['user_id' => $s->id, 'lesson_id' => $lesson->id], ['watched_sec' => $lesson->duration_sec, 'completed_at' => now()->subDays(3)]);
            }
        }

        foreach ($program->lessons()->where('week', '<=', $week)->get() as $lesson) {
            /** @var Lesson $lesson */
            $done = $lesson->week < $week;
            foreach ($students as $s) {
                LessonProgress::updateOrCreate(
                    ['user_id' => $s->id, 'lesson_id' => $lesson->id],
                    [
                        'watched_sec' => $done ? $lesson->duration_sec : (int) round($lesson->duration_sec * 0.42),
                        'completed_at' => $done ? now()->subDays(max(1, ($week - $lesson->week) * 7 - 2)) : null,
                    ],
                );
            }
        }
    }
}
