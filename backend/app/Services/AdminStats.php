<?php

namespace App\Services;

use App\Enums\Role;
use App\Models\Attendance;
use App\Models\Batch;
use App\Models\ClassSession;
use App\Models\Enrollment;
use App\Models\Lead;
use App\Models\LessonProgress;
use App\Models\Payment;
use App\Models\Program;
use App\Models\User;
use Illuminate\Support\Collection;

/**
 * Builds the admin console shapes (web/src/lib/types.ts: StudentRow, BatchSummary, PaymentRow, Lead) and the
 * per-student numbers behind them. Lesson progress and attendance are worked out for many enrollments in a
 * few queries, using the same rules as the student app (EnrollmentResource).
 */
class AdminStats
{
    /** @var array<int, Collection<int, int>> program id => lesson ids */
    private array $lessonIds = [];

    /** @var array<int, Collection<int, int>> batch id => ids of classes already held */
    private array $heldIds = [];

    /** The cohort enrollments of students, newest first: one per student (their latest batch). */
    public function studentEnrollments(): Collection
    {
        return Enrollment::query()
            ->whereHas('user', fn ($q) => $q->where('role', Role::Student))
            ->with(['user', 'batch.program', 'installments', 'payments'])
            ->orderByDesc('enrolled_at')
            ->orderByDesc('id')
            ->get()
            ->unique('user_id')
            ->values();
    }

    /** The student's latest enrollment, or null. */
    public function enrollmentFor(User $user): ?Enrollment
    {
        return Enrollment::where('user_id', $user->id)
            ->with(['user', 'batch.program', 'installments', 'payments'])
            ->orderByDesc('enrolled_at')
            ->orderByDesc('id')
            ->first();
    }

    /** @return list<array<string, mixed>> */
    public function studentRows(Collection $enrollments): array
    {
        $progress = $this->progress($enrollments);
        $attendance = $this->attendance($enrollments);

        return $enrollments->map(fn (Enrollment $e) => $this->studentRow($e, $progress[$e->id] ?? 0, $attendance[$e->id] ?? 0))->all();
    }

    /** @return array<string, mixed> */
    public function studentRow(Enrollment $e, ?int $progressPct = null, ?int $attendancePct = null): array
    {
        $progressPct ??= $this->progress(collect([$e]))[$e->id] ?? 0;
        $attendancePct ??= $this->attendance(collect([$e]))[$e->id] ?? 0;
        $next = $e->installments->whereNull('paid_at')->sortBy('due_date')->first();

        return [
            'id' => $e->user->id,
            'name' => $e->user->name,
            'email' => (string) $e->user->email,
            'phone' => (string) $e->user->phone,
            'username' => (string) $e->user->username,
            'city' => (string) $e->user->city,
            'state' => (string) $e->user->state,
            'lang' => $e->user->lang,
            'avatar' => $e->user->avatarUrl(),
            'batchName' => $e->batch->name,
            'status' => $e->status,
            'progressPct' => $progressPct,
            'attendancePct' => $attendancePct,
            'paid' => $this->paid($e),
            'total' => $e->feeTotal(),
            'nextDue' => $next?->due_date->toIso8601String(),
            'joinedAt' => $e->enrolled_at->toIso8601String(),
        ];
    }

    /** Money received for the enrollment: paid instalments plus captured payments not tied to an instalment. */
    public function paid(Enrollment $e): int
    {
        $installments = (int) $e->installments->whereNotNull('paid_at')->sum('amount');
        $loose = (int) $e->payments->where('status', 'captured')->whereNull('installment_id')->sum('amount');

        return $installments + $loose;
    }

    /**
     * Lesson progress per enrollment (share of the program's lessons the student finished, 0-100).
     *
     * @return array<int, int> enrollment id => pct
     */
    public function progress(Collection $enrollments): array
    {
        $out = [];
        foreach ($enrollments->groupBy(fn (Enrollment $e) => $e->batch->program_id) as $programId => $group) {
            $ids = $this->lessonIdsFor((int) $programId);
            if ($ids->isEmpty()) {
                continue;
            }
            $done = LessonProgress::whereIn('user_id', $group->pluck('user_id'))
                ->whereIn('lesson_id', $ids)
                ->whereNotNull('completed_at')
                ->selectRaw('user_id, count(*) as n')
                ->groupBy('user_id')
                ->pluck('n', 'user_id');
            foreach ($group as $e) {
                $out[$e->id] = (int) round(((int) ($done[$e->user_id] ?? 0)) / $ids->count() * 100);
            }
        }

        return $out;
    }

    /**
     * Attendance per enrollment (share of the batch's finished, non-cancelled classes the student joined, 0-100).
     *
     * @return array<int, int> enrollment id => pct
     */
    public function attendance(Collection $enrollments): array
    {
        $out = [];
        foreach ($enrollments->groupBy('batch_id') as $batchId => $group) {
            $held = $this->heldIdsFor((int) $batchId);
            if ($held->isEmpty()) {
                continue;
            }
            $joined = Attendance::whereIn('user_id', $group->pluck('user_id'))
                ->whereIn('class_session_id', $held)
                ->selectRaw('user_id, count(*) as n')
                ->groupBy('user_id')
                ->pluck('n', 'user_id');
            foreach ($group as $e) {
                $out[$e->id] = (int) round(((int) ($joined[$e->user_id] ?? 0)) / $held->count() * 100);
            }
        }

        return $out;
    }

    /** @return Collection<int, int> */
    public function lessonIdsFor(int $programId): Collection
    {
        return $this->lessonIds[$programId] ??= Program::find($programId)?->lessons()->pluck('lessons.id') ?? collect();
    }

    /** @return Collection<int, int> */
    public function heldIdsFor(int $batchId): Collection
    {
        return $this->heldIds[$batchId] ??= ClassSession::where('batch_id', $batchId)->where('is_cancelled', false)->where('ends_at', '<', now())->pluck('id');
    }

    /** @return array<string, mixed> BatchSummary */
    public function batchRow(Batch $b): array
    {
        $members = $b->enrollments()->whereIn('status', ['pending', 'active', 'completed'])->with('batch.program', 'user')->get();
        $attendance = $this->attendance($members);
        $started = $b->start_date->copy()->startOfDay()->lte(now());

        return [
            'id' => $b->id,
            'programTitle' => $b->program->title,
            'name' => $b->name,
            'startDate' => $b->start_date->toIso8601String(),
            'endDate' => $b->end_date->toIso8601String(),
            'seats' => $b->seats,
            'seatsTaken' => $members->count(),
            'coachName' => $b->coach?->name ?? '',
            'price' => $b->price,
            'status' => $b->status,
            'currentWeek' => $started ? $b->currentWeek() : 0,
            'attendancePct' => $attendance ? (int) round(array_sum($attendance) / count($attendance)) : 0,
        ];
    }

    /** @return array<string, mixed> PaymentRow */
    public function paymentRow(Payment $p): array
    {
        return [
            'id' => $p->id,
            'studentName' => $p->user->name,
            'batchName' => $p->enrollment?->batch?->name ?? '',
            'amount' => $p->amount,
            'gst' => $p->gst,
            'method' => $p->method,
            'status' => $p->status,
            'invoiceNo' => $p->invoice_no,
            'razorpayPaymentId' => $p->razorpay_payment_id,
            'paidAt' => $p->paid_at->toIso8601String(),
        ];
    }

    /** @return array<string, mixed> Lead */
    public function leadRow(Lead $l): array
    {
        return [
            'id' => $l->id,
            'name' => $l->name,
            'email' => $l->email,
            'phone' => $l->phone,
            'city' => (string) $l->city,
            'businessGoals' => (string) $l->business_goals,
            'source' => $this->sourceLabel($l->source),
            'status' => in_array($l->status, Lead::STATUSES, true) ? $l->status : 'new',
            'assignedTo' => $l->assignee?->name,
            'createdAt' => $l->created_at->toIso8601String(),
        ];
    }

    /** "website" → "Website" for older rows saved by the public form. */
    public function sourceLabel(?string $source): string
    {
        $s = trim((string) $source);

        return $s === '' ? 'Website' : (ctype_lower($s) ? ucfirst($s) : $s);
    }
}
