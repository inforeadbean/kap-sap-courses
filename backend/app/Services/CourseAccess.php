<?php

namespace App\Services;

use App\Models\Batch;
use App\Models\CourseRequest;
use App\Models\Enrollment;
use App\Models\Program;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The one place that decides who may watch a course. A course is open to:
 *  - the team, always;
 *  - every signed-in student, when the course is set to "open to everyone" (programs.access = open);
 *  - a student whose request the team approved: the whole course at once;
 *  - a student in a batch of a cohort program: week by week, as their batch moves on.
 * Everyone else sees the course as locked and can ask for it.
 */
class CourseAccess
{
    /** Nothing is held back by week (a lesson with its own opening date still waits for that date). */
    public const ALL_WEEKS = PHP_INT_MAX;

    /** Up to which week the lessons are open for this person; null = the course is locked for them. */
    public function week(User $user, Program $program): ?int
    {
        if ($user->isTeam() || $this->fullyOpen($user, $program)) {
            return self::ALL_WEEKS;
        }

        return $this->batchEnrollment($user, $program)?->batch->currentWeek();
    }

    public function has(User $user, Program $program): bool
    {
        return $this->week($user, $program) !== null;
    }

    /** The student's request for this course, whatever its state. */
    public function requestFor(User $user, Program $program): ?CourseRequest
    {
        return CourseRequest::where('user_id', $user->id)->where('program_id', $program->id)->first();
    }

    /**
     * A cohort program opened without a batch still needs an enrollment for the dashboard, the lesson list and the
     * certificate. This makes one that is never saved: the course year counts from the day access was given.
     */
    public function directEnrollment(User $user, Program $program): ?Enrollment
    {
        if ($user->isTeam() || $program->kind !== 'program' || ! $this->fullyOpen($user, $program) || $this->batchEnrollment($user, $program)) {
            return null;
        }
        $request = $this->requestFor($user, $program);
        $since = $request?->status === CourseRequest::APPROVED ? $request->decided_at : $user->created_at;

        return $this->unsavedEnrollment($user, $program, 'Full access', $since);
    }

    /** All of the above, one per cohort program that is open to the student without a batch. */
    public function directEnrollments(User $user): Collection
    {
        return Program::where('kind', 'program')->where('is_published', true)->with('coach')->orderBy('id')->get()
            ->map(fn (Program $p) => $this->directEnrollment($user, $p))->filter()->values();
    }

    public function unsavedEnrollment(User $user, Program $program, string $name, \DateTimeInterface $since): Enrollment
    {
        $start = \Illuminate\Support\Carbon::instance($since)->startOfDay();
        $batch = (new Batch)->forceFill([
            'id' => 0,
            'program_id' => $program->id,
            'name' => $name,
            'start_date' => $start,
            'end_date' => $start->copy()->addWeeks($program->duration_weeks)->subDay(),
            'seats' => 0,
            'coach_id' => $program->coach_id,
            'price' => 0,
            'status' => 'running',
        ]);
        $batch->setRelation('program', $program)->setRelation('coach', $program->coach);

        return (new Enrollment)->forceFill([
            'id' => 0,
            'user_id' => $user->id,
            'batch_id' => 0,
            'status' => 'active',
            'enrolled_at' => $since,
        ])->setRelation('batch', $batch);
    }

    /** The student asks for a locked course. Asking twice changes nothing; asking after a "no" opens the request again. */
    public function ask(User $user, Program $program, ?string $note): CourseRequest
    {
        if ($user->isTeam()) {
            throw ValidationException::withMessages(['course' => 'Team accounts already see every course.']);
        }
        if ($this->has($user, $program)) {
            throw ValidationException::withMessages(['course' => 'This course is already open for you.']);
        }

        $request = CourseRequest::createOrFirst(
            ['user_id' => $user->id, 'program_id' => $program->id],
            ['status' => CourseRequest::PENDING, 'note' => $note, 'requested_at' => now()],
        );
        if (! $request->wasRecentlyCreated && $request->status !== CourseRequest::PENDING) {
            $request->update([
                'status' => CourseRequest::PENDING, 'note' => $note, 'reply' => null, 'batch_id' => null,
                'requested_at' => now(), 'decided_at' => null, 'decided_by' => null,
            ]);
        }

        return $request;
    }

    /**
     * The team answers a request. Approve works on anything not approved yet (also after a "no"), reject only on a
     * waiting one, revoke only on an approved one, so two people answering at once can't undo each other silently.
     */
    public function decide(CourseRequest $request, string $status, User $by, ?string $reply = null, ?Batch $batch = null): CourseRequest
    {
        return DB::transaction(function () use ($request, $status, $by, $reply, $batch) {
            $request = CourseRequest::with('program', 'user')->lockForUpdate()->findOrFail($request->id);
            $allowed = match ($status) {
                CourseRequest::APPROVED => $request->status !== CourseRequest::APPROVED,
                CourseRequest::REJECTED => $request->status === CourseRequest::PENDING,
                CourseRequest::REVOKED => $request->status === CourseRequest::APPROVED,
                default => false,
            };
            if (! $allowed) {
                throw ValidationException::withMessages(['status' => "This request is already {$request->status}. Reload the page."]);
            }

            if ($status === CourseRequest::APPROVED && $batch) {
                $this->joinBatch($request, $batch);
            }
            // Taking access back really locks the course, so an active seat in one of its batches is cancelled as well.
            if ($status === CourseRequest::REVOKED) {
                Enrollment::where('user_id', $request->user_id)->where('status', 'active')
                    ->whereHas('batch', fn ($q) => $q->where('program_id', $request->program_id))->update(['status' => 'cancelled']);
            }

            $request->update([
                'status' => $status,
                'reply' => $reply,
                'batch_id' => $status === CourseRequest::APPROVED ? $batch?->id : $request->batch_id,
                'decided_at' => now(),
                'decided_by' => $by->id,
            ]);

            return $request;
        });
    }

    private function joinBatch(CourseRequest $request, Batch $batch): void
    {
        if ($batch->program_id !== $request->program_id) {
            throw ValidationException::withMessages(['batchId' => 'This batch belongs to another course.']);
        }
        if ($batch->status === 'completed') {
            throw ValidationException::withMessages(['batchId' => 'This batch is over. Pick another one.']);
        }
        $enrollment = Enrollment::firstOrNew(['user_id' => $request->user_id, 'batch_id' => $batch->id]);
        if ($enrollment->exists && in_array($enrollment->status, ['active', 'completed'], true)) {
            return;
        }
        $taken = $batch->enrollments()->whereIn('status', ['pending', 'active', 'completed'])->where('user_id', '!=', $request->user_id)->count();
        if ($taken >= $batch->seats) {
            throw ValidationException::withMessages(['batchId' => "{$batch->name} is full ({$batch->seats} seats)."]);
        }
        $enrollment->fill(['status' => 'active', 'enrolled_at' => $enrollment->enrolled_at ?? now()])->save();
    }

    private function fullyOpen(User $user, Program $program): bool
    {
        return $program->is_published && ($program->access === 'open'
            || $this->requestFor($user, $program)?->status === CourseRequest::APPROVED);
    }

    private function batchEnrollment(User $user, Program $program): ?Enrollment
    {
        return Enrollment::where('user_id', $user->id)->whereIn('status', ['active', 'completed'])
            ->whereHas('batch', fn ($q) => $q->where('program_id', $program->id))
            ->with('batch.program')->latest('enrolled_at')->first();
    }
}
