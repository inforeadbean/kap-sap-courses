<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\CoachResource;
use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\Attendance;
use App\Models\ClassSession;
use App\Models\Doubt;
use App\Models\Enrollment;
use App\Models\Installment;
use App\Models\Lead;
use App\Models\LessonProgress;
use App\Models\Payment;
use App\Models\Program;
use App\Models\User;
use App\Services\AdminStats;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * Numbers for the admin console: the overview cards, business analytics (money, admin only) and learning
 * analytics (any team member). Shapes match web/src/lib/types.ts. Months and days are in Indian time.
 */
class AnalyticsController extends Controller
{
    private const TZ = 'Asia/Kolkata';

    public function __construct(private AdminStats $stats) {}

    /** GET /admin/overview. Coaches get zeros for the money figures. */
    public function overview(Request $request): JsonResponse
    {
        $money = $request->user()->role !== Role::Coach;
        $now = now(self::TZ);
        $students = $this->stats->studentEnrollments()->whereIn('status', ['active', 'pending'])->values();
        $attendance = $this->stats->attendance($students);
        $months = $this->revenueByMonth(6);

        return response()->json(['data' => [
            'revenueThisMonth' => $money ? $this->captured($now->copy()->startOfMonth(), $now->copy()->endOfMonth()) : 0,
            'revenueLastMonth' => $money ? $this->captured($now->copy()->subMonthNoOverflow()->startOfMonth(), $now->copy()->subMonthNoOverflow()->endOfMonth()) : 0,
            'activeStudents' => $students->where('status', 'active')->count(),
            'newLeads' => Lead::where('status', 'new')->count(),
            'avgAttendance' => $attendance ? (int) round(array_sum($attendance) / count($attendance)) : 0,
            'revenueByMonth' => $money ? $months->map(fn ($m) => ['month' => $m['label'], 'amount' => $m['value']])->all() : [],
            'leadFunnel' => $this->funnel(),
        ]]);
    }

    /** GET /admin/analytics/business (admin and super admin). */
    public function business(): JsonResponse
    {
        $now = now(self::TZ);
        $fyStart = Carbon::create($now->month >= 4 ? $now->year : $now->year - 1, 4, 1, 0, 0, 0, self::TZ);
        $payments = Payment::with('enrollment.batch')->get();
        $captured = $payments->where('status', 'captured');

        $rows = collect($this->stats->studentRows($this->stats->studentEnrollments()));
        $open = $rows->where('status', '!=', 'cancelled');

        $leads = Lead::all();
        $enrolled = $this->enrolledLeadIds($leads);
        $bySource = $leads->groupBy(fn (Lead $l) => $this->stats->sourceLabel($l->source))
            ->map(fn (Collection $g, string $source) => [
                'label' => $source,
                'value' => $g->count(),
                'note' => (int) round($g->whereIn('id', $enrolled)->count() / max(1, $g->count()) * 100).'% enrolled',
            ])->sortByDesc('value')->values();

        $byMethod = $captured->groupBy('method');
        $methods = collect(Payment::METHODS)->map(function (string $m) use ($byMethod, $captured) {
            $pct = (int) round(($byMethod->get($m)?->count() ?? 0) / max(1, $captured->count()) * 100);

            return ['label' => $m, 'value' => $pct, 'note' => "{$pct}%"];
        })->values();

        $byBatch = $captured->groupBy(fn (Payment $p) => $p->enrollment?->batch?->name ?? 'No batch')
            ->map(fn (Collection $g, string $name) => ['label' => $name, 'value' => (int) $g->sum('amount')])
            ->sortByDesc('value')->values();

        $today = $now->copy()->startOfDay();
        $dues = $open->filter(fn ($s) => $s['nextDue'] && $s['paid'] < $s['total'])->map(function ($s) use ($today) {
            $inst = Installment::whereHas('enrollment', fn ($q) => $q->where('user_id', $s['id']))->whereNull('paid_at')->orderBy('due_date')->first();
            $due = Carbon::parse($s['nextDue'])->timezone(self::TZ)->startOfDay();

            return [
                'studentId' => $s['id'],
                'name' => $s['name'],
                'batch' => explode(' · ', $s['batchName'])[0],
                'amount' => (int) ($inst?->amount ?? 0),
                'dueDate' => $s['nextDue'],
                'daysOverdue' => max(0, (int) $due->diffInDays($today, false)),
            ];
        })->sortBy([['daysOverdue', 'desc'], ['dueDate', 'asc']])->values();

        $payers = $captured->pluck('user_id')->unique()->count();

        return response()->json(['data' => [
            'revenueFY' => (int) $captured->filter(fn (Payment $p) => $p->paid_at->gte($fyStart))->sum('amount'),
            'collectedThisMonth' => $this->captured($now->copy()->startOfMonth(), $now->copy()->endOfMonth()),
            'outstanding' => (int) $open->sum(fn ($s) => max(0, $s['total'] - $s['paid'])),
            'overdueCount' => $dues->where('daysOverdue', '>', 0)->count(),
            'avgFeePerStudent' => $payers ? (int) round($captured->sum('amount') / $payers) : 0,
            'leadConversionPct' => $leads->isEmpty() ? 0 : (int) round(count($enrolled) / $leads->count() * 100),
            'refundPct' => $payments->isEmpty() ? 0 : (int) round($payments->where('status', 'refunded')->count() / $payments->count() * 100),
            'revenueByMonth' => $this->revenueByMonth(12)->all(),
            'leadsBySource' => $bySource->all(),
            'revenueByBatch' => $byBatch->all(),
            'paymentMethods' => $methods->all(),
            'dues' => $dues->all(),
        ]]);
    }

    /** GET /admin/analytics/learning (any team member). */
    public function learning(): JsonResponse
    {
        $enrollments = $this->stats->studentEnrollments()->where('status', '!=', 'cancelled')->values();
        $rows = collect($this->stats->studentRows($enrollments));
        $batchIds = $enrollments->pluck('batch_id')->unique();
        $userIds = $enrollments->pluck('user_id');
        $studentsPerBatch = $enrollments->countBy('batch_id');

        // Attendance by week of the program, across batches.
        $held = ClassSession::with('batch')->whereIn('batch_id', $batchIds)->where('is_cancelled', false)->where('ends_at', '<', now())->get();
        $joined = Attendance::whereIn('class_session_id', $held->pluck('id'))->whereIn('user_id', $userIds)->selectRaw('class_session_id, count(*) as n')->groupBy('class_session_id')->pluck('n', 'class_session_id');
        $attendanceByWeek = $held->groupBy(fn (ClassSession $s) => $s->week ?? max(1, (int) floor($s->batch->start_date->copy()->startOfDay()->diffInDays($s->starts_at, false) / 7) + 1))
            ->sortKeys()
            ->map(function (Collection $g, int $week) use ($joined, $studentsPerBatch) {
                $possible = $g->sum(fn (ClassSession $s) => $studentsPerBatch[$s->batch_id] ?? 0);

                return ['label' => "W{$week}", 'value' => $possible ? (int) round($g->sum(fn ($s) => (int) ($joined[$s->id] ?? 0)) / $possible * 100) : 0];
            })->values();

        // The program most students are on, for module and lesson charts.
        $programId = $enrollments->countBy(fn (Enrollment $e) => $e->batch->program_id)->sortDesc()->keys()->first();
        $program = $programId ? Program::with(['modules' => fn ($q) => $q->orderBy('sort'), 'modules.lessons' => fn ($q) => $q->orderBy('sort')])->find($programId) : null;
        $onProgram = $enrollments->filter(fn (Enrollment $e) => $e->batch->program_id === $programId);
        $done = LessonProgress::whereIn('user_id', $onProgram->pluck('user_id'))->whereNotNull('completed_at')->get(['user_id', 'lesson_id'])->groupBy('lesson_id');
        $n = max(1, $onProgram->count());

        $moduleCompletion = collect($program?->modules ?? [])->map(function ($m) use ($done, $n) {
            $total = $m->lessons->count() * $n;

            return ['label' => $m->title, 'value' => $total ? (int) round($m->lessons->sum(fn ($l) => $done->get($l->id)?->count() ?? 0) / $total * 100) : 0];
        })->values();

        // Lessons students have reached (unlocked by week for the furthest batch), the six least finished.
        $maxWeek = $onProgram->map(fn (Enrollment $e) => $e->batch->start_date->lte(now()) ? $e->batch->currentWeek() : 0)->max() ?? 0;
        $lessonDropoff = collect($program?->modules ?? [])->flatMap(fn ($m) => $m->lessons)
            ->filter(fn ($l) => ($l->week ?? 1) <= $maxWeek && $l->type === 'video')
            ->map(function ($l) use ($done, $n) {
                $v = (int) round(($done->get($l->id)?->count() ?? 0) / $n * 100);

                return ['label' => $l->title, 'value' => $v, 'note' => "{$v}% finished"];
            })->sortBy('value')->take(6)->values();

        // Homework handed in, for tasks due by three days from now.
        $assignments = Assignment::whereIn('batch_id', $batchIds)->where('due_at', '<=', now()->addDays(3))->orderBy('due_at')->get();
        $subCounts = AssignmentSubmission::whereIn('assignment_id', $assignments->pluck('id'))->whereIn('user_id', $userIds)->selectRaw('assignment_id, count(*) as n')->groupBy('assignment_id')->pluck('n', 'assignment_id');
        $homeworkSubmission = $assignments->map(function (Assignment $a) use ($subCounts, $studentsPerBatch) {
            $v = (int) round(((int) ($subCounts[$a->id] ?? 0)) / max(1, $studentsPerBatch[$a->batch_id] ?? 0) * 100);

            return ['label' => $a->title, 'value' => $v, 'note' => "{$v}% submitted"];
        })->values();

        $scored = AssignmentSubmission::with('assignment')->whereIn('user_id', $userIds)->whereNotNull('score')->get()->filter(fn ($s) => $s->assignment && $s->assignment->max_score > 0);
        $answered = Doubt::whereNotNull('answered_at')->get();

        $atRisk = $rows->filter(fn ($s) => $s['attendancePct'] < 75 || $s['progressPct'] < 35)->map(fn ($s) => [
            'studentId' => $s['id'],
            'name' => $s['name'],
            'batch' => explode(' · ', $s['batchName'])[0],
            'attendancePct' => $s['attendancePct'],
            'progressPct' => $s['progressPct'],
            'reason' => $s['attendancePct'] < 75 && $s['progressPct'] < 35 ? 'Low attendance and behind on lessons' : ($s['attendancePct'] < 75 ? 'Attendance below 75%' : 'Behind on lessons'),
        ])->sortBy(fn ($s) => $s['attendancePct'] + $s['progressPct'])->values();

        return response()->json(['data' => [
            'avgProgress' => $rows->isEmpty() ? 0 : (int) round($rows->avg('progressPct')),
            'avgAttendance' => $rows->isEmpty() ? 0 : (int) round($rows->avg('attendancePct')),
            'submissionRate' => $homeworkSubmission->isEmpty() ? 0 : (int) round($homeworkSubmission->avg('value')),
            'avgScore' => $scored->isEmpty() ? 0 : (int) round($scored->avg(fn ($s) => $s->score / $s->assignment->max_score) * 100),
            'openDoubts' => Doubt::whereNull('answered_at')->count(),
            'avgAnswerHours' => $answered->isEmpty() ? 0 : (int) round($answered->avg(fn (Doubt $d) => $d->created_at->diffInMinutes($d->answered_at) / 60)),
            'attendanceByWeek' => $attendanceByWeek->all(),
            'moduleCompletion' => $moduleCompletion->all(),
            'lessonDropoff' => $lessonDropoff->all(),
            'homeworkSubmission' => $homeworkSubmission->all(),
            'atRisk' => $atRisk->all(),
        ]]);
    }

    /** GET /admin/doubts: every student question, open ones first, newest first. Answering comes with the doubts endpoints. */
    public function doubts(): JsonResponse
    {
        $rows = Doubt::with('user', 'answerer')->orderByRaw('answered_at is not null')->latest()->latest('id')->get();

        return response()->json(['data' => $rows->map->toStudentArray()->values()]);
    }

    /**
     * GET /admin/sessions: every class of every batch, oldest first (read only; creating and editing classes
     * comes with the Zoom work). Attendance fields are the viewer's own, so they stay empty for the team.
     */
    public function sessions(Request $request): JsonResponse
    {
        $sessions = ClassSession::with(['batch.program', 'coach', 'attendances' => fn ($q) => $q->where('user_id', $request->user()->id)])
            ->orderBy('starts_at')
            ->get();

        return response()->json(['data' => \App\Http\Resources\ClassSessionResource::collection($sessions)->resolve()]);
    }

    /** GET /admin/coaches: the team members a batch or lead can be given to. */
    public function coaches(): JsonResponse
    {
        $team = User::whereIn('role', Role::team())->where('is_active', true)->orderBy('name')->get();

        return response()->json(['data' => CoachResource::collection($team)->resolve()]);
    }

    /** Captured rupees between two moments. */
    private function captured(Carbon $from, Carbon $to): int
    {
        return (int) Payment::where('status', 'captured')->whereBetween('paid_at', [$from->copy()->utc(), $to->copy()->utc()])->sum('amount');
    }

    /** @return Collection<int, array{label: string, value: int}> the last $n months, oldest first */
    private function revenueByMonth(int $n): Collection
    {
        $now = now(self::TZ);

        return collect(range($n - 1, 0))->map(function (int $ago) use ($now) {
            $m = $now->copy()->startOfMonth()->subMonthsNoOverflow($ago);

            return ['label' => $m->format('M'), 'value' => $this->captured($m, $m->copy()->endOfMonth())];
        })->values();
    }

    /** @return list<array{stage: string, count: int}> */
    private function funnel(): array
    {
        $leads = Lead::all();

        return [
            ['stage' => 'Applied', 'count' => $leads->count()],
            ['stage' => 'Contacted', 'count' => $leads->where('status', '!=', 'new')->count()],
            ['stage' => 'Approved', 'count' => $leads->where('status', 'approved')->count()],
            ['stage' => 'Enrolled', 'count' => count($this->enrolledLeadIds($leads))],
        ];
    }

    /**
     * Leads that became students: same phone or email as a student with an enrollment.
     *
     * @return list<int>
     */
    private function enrolledLeadIds(Collection $leads): array
    {
        $students = User::where('role', Role::Student)->whereHas('enrollments')->get(['phone', 'email']);
        $phones = $students->pluck('phone')->filter()->map(fn ($p) => substr(preg_replace('/\D/', '', $p), -10))->flip();
        $emails = $students->pluck('email')->filter()->map(fn ($e) => mb_strtolower($e))->flip();

        return $leads->filter(fn (Lead $l) => isset($phones[substr(preg_replace('/\D/', '', (string) $l->phone), -10)]) || isset($emails[mb_strtolower((string) $l->email)]))
            ->pluck('id')->values()->all();
    }
}
