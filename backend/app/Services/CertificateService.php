<?php

namespace App\Services;

use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\Attendance;
use App\Models\Certificate;
use App\Models\ClassSession;
use App\Models\Enrollment;
use App\Models\LessonProgress;
use App\Models\Program;
use App\Models\User;

/**
 * Who has earned which certificate. The rules match the web portal's checklist:
 *  cohort program: every lesson done and the course run to its end (the batch's last day has passed, or the team
 *  set the enrollment to completed), plus (only while switched on in config/features.php) attendance 75% or more,
 *  every homework sent and the final test passed. Without the course-end step a student could earn the program
 *  certificate early by finishing the few lessons that are out so far (lessons are added week by week);
 *  self-paced course: every lesson done.
 * A certificate is issued the first time all steps are met, and never taken back automatically.
 */
class CertificateService
{
    public function __construct(private CourseAccess $access) {}

    public const MIN_ATTENDANCE = 75;

    /** @return array<int, array<string, mixed>> one entry per course the student is on */
    public function forUser(User $user): array
    {
        $out = [];

        $enrollments = Enrollment::where('user_id', $user->id)->whereIn('status', ['active', 'completed'])->with('batch.program')->get();
        foreach ($enrollments as $e) {
            $out[] = $this->entry($user, $e->batch->program, $this->programSteps($user, $e), $e->batch_id, $e->batch->name);
        }
        // A program our team opened without a batch: every lesson done, and the full course year passed.
        foreach ($this->access->directEnrollments($user) as $e) {
            $out[] = $this->entry($user, $e->batch->program, $this->programSteps($user, $e), null, null);
        }

        // Self-paced courses show up once the student has started them.
        $started = LessonProgress::where('user_id', $user->id)->pluck('lesson_id');
        $shortCourses = Program::where('kind', 'short')->where('is_published', true)
            ->whereHas('lessons', fn ($q) => $q->whereIn('lessons.id', $started))->orderBy('id')->get();
        foreach ($shortCourses as $course) {
            // Locked again and never finished: nothing to show.
            if (! $this->access->has($user, $course) && ! Certificate::where('user_id', $user->id)->where('program_id', $course->id)->exists()) {
                continue;
            }
            $out[] = $this->entry($user, $course, [$this->lessonsStep($user, $course)], null, null);
        }

        return $out;
    }

    private function entry(User $user, Program $program, array $steps, ?int $batchId, ?string $batchName): array
    {
        $done = collect($steps)->every(fn ($s) => $s['done']);

        $certificate = Certificate::where('user_id', $user->id)->where('program_id', $program->id)->first();
        if (! $certificate && $done) {
            $certificate = Certificate::create([
                'user_id' => $user->id,
                'program_id' => $program->id,
                'batch_id' => $batchId,
                'student_name' => $user->name,
                'course_title' => $program->title,
            ]);
        }

        return [
            'course' => ['id' => $program->id, 'slug' => $program->slug, 'title' => $program->title, 'kind' => $program->kind, 'batchName' => $batchName],
            'status' => $certificate?->isValid() ? 'earned' : 'in_progress',
            'steps' => $steps,
            'stepsDone' => collect($steps)->where('done', true)->count(),
            'certificate' => $certificate?->isValid() ? [
                'code' => $certificate->code,
                'studentName' => $certificate->student_name,
                'courseTitle' => $certificate->course_title,
                'issuedAt' => $certificate->issued_at->toIso8601String(),
                'url' => $certificate->verifyUrl(),
            ] : null,
        ];
    }

    private function programSteps(User $user, Enrollment $e): array
    {
        $steps = [];

        // Steps for a switched-off feature (config/features.php) are not asked for. The final test goes with homework.
        // Someone without a batch has no classes or homework to count.
        $hasBatch = (bool) $e->batch_id;
        if ($hasBatch && config('features.attendance')) {
            $held = ClassSession::where('batch_id', $e->batch_id)->where('is_cancelled', false)->where('ends_at', '<', now())->pluck('id');
            $joined = $held->isEmpty() ? 0 : Attendance::where('user_id', $user->id)->whereIn('class_session_id', $held)->count();
            $pct = $held->isEmpty() ? 0 : (int) round($joined / $held->count() * 100);
            $steps[] = ['key' => 'attendance', 'label' => 'Attend 75% or more of the classes', 'done' => $held->isNotEmpty() && $pct >= self::MIN_ATTENDANCE, 'current' => $pct, 'total' => 100, 'unit' => '%'];
        }

        $steps[] = $this->lessonsStep($user, $e->batch->program);
        $steps[] = $this->courseEndStep($e);

        if ($hasBatch && config('features.homework')) {
            $assignments = Assignment::where('batch_id', $e->batch_id)->pluck('id');
            $sent = AssignmentSubmission::where('user_id', $user->id)->whereIn('assignment_id', $assignments)->count();
            $steps[] = ['key' => 'homework', 'label' => 'Send all your homework', 'done' => $assignments->isNotEmpty() && $sent >= $assignments->count(), 'current' => $sent, 'total' => $assignments->count(), 'unit' => null];
            $steps[] = ['key' => 'final', 'label' => 'Pass the final test', 'done' => (bool) $e->final_passed_at, 'current' => $e->final_passed_at ? 1 : 0, 'total' => 1, 'unit' => null, 'hint' => $e->final_passed_at ? null : 'The final test is in the last week.'];
        }

        return $steps;
    }

    /** The program has run its full length: the batch has ended, or the team marked the enrollment completed. */
    private function courseEndStep(Enrollment $e): array
    {
        $batch = $e->batch;
        $weeks = max(1, (int) $batch->program->duration_weeks);
        $over = $e->status === 'completed' || ($batch->end_date && $batch->end_date->copy()->endOfDay()->isPast());

        return ['key' => 'weeks', 'label' => "Complete all {$weeks} weeks of the course", 'done' => $over, 'current' => $over ? $weeks : $batch->currentWeek(), 'total' => $weeks, 'unit' => null];
    }

    private function lessonsStep(User $user, Program $program): array
    {
        $ids = $program->lessons()->pluck('lessons.id');
        $done = $ids->isEmpty() ? 0 : LessonProgress::where('user_id', $user->id)->whereIn('lesson_id', $ids)->whereNotNull('completed_at')->count();

        return ['key' => 'lessons', 'label' => 'Finish every lesson', 'done' => $ids->isNotEmpty() && $done >= $ids->count(), 'current' => $done, 'total' => $ids->count(), 'unit' => null];
    }
}
