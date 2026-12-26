<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StudentRequest;
use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\Attendance;
use App\Models\ClassSession;
use App\Models\CourseRequest;
use App\Models\Doubt;
use App\Models\Enrollment;
use App\Models\Lead;
use App\Models\LessonProgress;
use App\Models\User;
use App\Services\AdminStats;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/** Students in the cohort programs: the list, one full profile, and add / edit / remove. */
class StudentAdminController extends Controller
{
    public function __construct(private AdminStats $stats) {}

    /** GET /admin/students: one row per student (their latest batch), newest first. */
    public function index(): JsonResponse
    {
        return response()->json(['data' => $this->stats->studentRows($this->stats->studentEnrollments())]);
    }

    /**
     * GET /admin/signups: students who made an account themselves (Google or WhatsApp sign-up) but are not in a
     * batch yet, with what they filled on "Complete your profile". Newest first.
     */
    public function signups(): JsonResponse
    {
        $rows = User::where('role', Role::Student)->whereDoesntHave('enrollments')
            ->with(['courseRequests' => fn ($q) => $q->where('status', CourseRequest::APPROVED)->with('program')])->latest()->limit(1000)->get()
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => (string) $u->email,
                'phone' => (string) $u->phone,
                'city' => (string) $u->city,
                'state' => (string) $u->state,
                'lang' => $u->lang,
                'avatar' => $u->avatarUrl(),
                'profileComplete' => ! $u->needsProfile(),
                'isActive' => (bool) $u->is_active,
                // Courses our team opened for them without a batch
                'courses' => $u->courseRequests->map(fn (CourseRequest $r) => $r->program->title)->values(),
                'joinedAt' => $u->created_at->toIso8601String(),
            ]);

        return response()->json(['data' => $rows->values()]);
    }

    /**
     * POST /admin/signups/{id}/enroll {batchName, status, total}: put a student who signed up on their own into a
     * batch (they keep their account, sign-in and profile). Refused when they are already in a batch.
     */
    public function enroll(Request $request, int $id): JsonResponse
    {
        $user = User::where('role', Role::Student)->findOrFail($id);
        $d = $request->validate([
            'batchName' => ['required', 'string', \Illuminate\Validation\Rule::exists('batches', 'name')],
            'status' => ['required', \Illuminate\Validation\Rule::in(['pending', 'active', 'completed', 'cancelled'])],
            'total' => ['required', 'integer', 'min:0', 'max:10000000'],
        ], ['batchName.exists' => 'Pick a batch from the list.']);
        if (Enrollment::where('user_id', $user->id)->exists()) {
            return response()->json(['message' => "{$user->name} is already in a batch. Edit them under In a batch."], 422);
        }
        $batch = \App\Models\Batch::where('name', $d['batchName'])->firstOrFail();

        $enrollment = Enrollment::create([
            'user_id' => $user->id,
            'batch_id' => $batch->id,
            'status' => $d['status'],
            'fee_total' => $d['total'] === (int) $batch->price ? null : $d['total'],
            'enrolled_at' => now(),
        ]);

        $enrollment->load('user', 'batch.program', 'installments', 'payments');
        if ($enrollment->status === 'active') {
            app(\App\Services\Notices::class)->joinedBatch($enrollment);
        }

        return response()->json(['data' => $this->stats->studentRow($enrollment)], 201);
    }

    /** GET /admin/students/{id}: everything the student profile page shows. Money parts are hidden from coaches. */
    public function show(Request $request, int $id): JsonResponse
    {
        $user = User::where('role', Role::Student)->findOrFail($id);
        $e = $this->stats->enrollmentFor($user);
        abort_if(! $e, 404, 'This student is not in a batch.');
        $money = $request->user()->role !== Role::Coach;

        $lead = Lead::where('phone', $user->phone)->orWhere('email', $user->email)->latest()->first();
        $progressRows = LessonProgress::where('user_id', $user->id)->get();

        // Classes already held in the batch, with the student's attendance.
        $held = ClassSession::where('batch_id', $e->batch_id)->where('is_cancelled', false)->where('ends_at', '<', now())->orderByDesc('starts_at')->get();
        $att = Attendance::where('user_id', $user->id)->whereIn('class_session_id', $held->pluck('id'))->get()->keyBy('class_session_id');

        $modules = $e->batch->program->modules()->orderBy('sort')->with('lessons')->get()->map(function ($m) use ($progressRows) {
            $ids = $m->lessons->pluck('id');

            return ['title' => $m->title, 'done' => $progressRows->whereIn('lesson_id', $ids)->whereNotNull('completed_at')->count(), 'total' => $ids->count()];
        });

        $subs = AssignmentSubmission::where('user_id', $user->id)->get()->keyBy('assignment_id');
        $homework = Assignment::where('batch_id', $e->batch_id)->orderBy('due_at')->get()->map(function (Assignment $a) use ($subs) {
            $s = $subs->get($a->id);
            $status = $s ? ($s->score !== null ? 'reviewed' : 'submitted') : ($a->due_at->isPast() ? 'missing' : 'open');

            return ['title' => $a->title, 'status' => $status, 'score' => $s?->score, 'maxScore' => $a->max_score, 'dueAt' => $a->due_at->toIso8601String()];
        });
        $scored = $homework->where('status', 'reviewed')->filter(fn ($h) => $h['maxScore'] > 0);

        $lastToken = DB::table('personal_access_tokens')->where('tokenable_type', User::class)->where('tokenable_id', $user->id);
        $lastActive = collect([
            (clone $lastToken)->max('last_used_at'),
            $progressRows->max('updated_at'),
            $user->updated_at,
        ])->filter()->map(fn ($t) => \Illuminate\Support\Carbon::parse($t))->max();

        // Minutes watched per week for the last 8 weeks (by when progress was last saved).
        $weekly = collect(range(7, 0))->map(function (int $ago) use ($progressRows) {
            $from = now()->startOfWeek()->subWeeks($ago);
            $to = $from->copy()->addWeek();
            $sec = $progressRows->filter(fn ($p) => $p->updated_at >= $from && $p->updated_at < $to)->sum('watched_sec');

            return ['label' => $from->format('j M'), 'value' => (int) round($sec / 60)];
        })->values();

        return response()->json(['data' => [
            'student' => $this->stats->studentRow($e),
            'city' => (string) ($user->city ?: ($lead?->city ?? '')),
            'state' => (string) $user->state,
            'lang' => $user->lang,
            'profileComplete' => ! $user->needsProfile(),
            'businessType' => '',
            'lastActiveAt' => ($lastActive ?? $user->created_at)->toIso8601String(),
            'watchTimeSec' => (int) $progressRows->sum('watched_sec'),
            'loginsLast7d' => (clone $lastToken)->where('created_at', '>=', now()->subDays(7))->count(),
            'homeworkAvgPct' => $scored->isEmpty() ? null : (int) round($scored->avg(fn ($h) => $h['score'] / $h['maxScore'] * 100)),
            'attendance' => $held->map(fn (ClassSession $s) => [
                'id' => $s->id,
                'title' => $s->title,
                'startsAt' => $s->starts_at->toIso8601String(),
                'attended' => $att->has($s->id),
                'attendedSec' => $att->get($s->id)?->duration_sec,
                'durationSec' => (int) $s->starts_at->diffInSeconds($s->ends_at),
            ])->values(),
            'modules' => $modules->values(),
            'homework' => $homework->values(),
            'doubts' => Doubt::where('user_id', $user->id)->latest()->get()->map(fn (Doubt $d) => [
                'subject' => $d->subject,
                'status' => $d->answered_at ? 'answered' : 'open',
                'createdAt' => $d->created_at->toIso8601String(),
            ])->values(),
            'payments' => $money ? $e->installments->sortBy('due_date')->map(fn ($i) => [
                'label' => $i->label,
                'amount' => $i->amount,
                'status' => $i->status(),
                'date' => ($i->paid_at ?? $i->due_date)->toIso8601String(),
            ])->values() : [],
            'weeklyWatchMin' => $weekly,
        ]]);
    }

    /** POST /admin/students: a new student account in a batch. They sign in with their WhatsApp number. */
    public function store(StudentRequest $request): JsonResponse
    {
        $d = $request->validated();
        $batch = $request->batch();

        $enrollment = DB::transaction(function () use ($d, $request, $batch) {
            $user = User::create([
                'name' => $d['name'],
                'email' => mb_strtolower($d['email']),
                'phone' => $request->phone(),
                'username' => filled($d['username'] ?? null) ? mb_strtolower($d['username']) : null,
                'password' => filled($d['password'] ?? null) ? $d['password'] : null,
                'role' => Role::Student,
                'is_active' => true,
            ]);
            // Our team typed this email in for the student, so it counts as checked (lets them use Google sign-in).
            $user->forceFill(['email_verified_at' => now()])->save();

            return Enrollment::create([
                'user_id' => $user->id,
                'batch_id' => $batch->id,
                'status' => $d['status'],
                'fee_total' => $d['total'] === (int) $batch->price ? null : $d['total'],
                'enrolled_at' => now(),
            ]);
        });

        return response()->json(['data' => $this->stats->studentRow($enrollment->load('user', 'batch.program', 'installments', 'payments'))], 201);
    }

    /** PATCH /admin/students/{id}: account details, batch, status and fee. */
    public function update(StudentRequest $request, int $id): JsonResponse
    {
        $user = User::where('role', Role::Student)->findOrFail($id);
        $e = $this->stats->enrollmentFor($user);
        abort_if(! $e, 404, 'This student is not in a batch.');
        $d = $request->validated();

        DB::transaction(function () use ($user, $e, $d, $request) {
            $user->update(array_filter([
                'name' => $d['name'] ?? null,
                'email' => isset($d['email']) ? mb_strtolower($d['email']) : null,
                'phone' => isset($d['phone']) ? $request->phone() : null,
                'password' => $d['password'] ?? null, // blank keeps the old one
            ]));
            if (isset($d['email']) && $user->wasChanged('email')) {
                $user->forceFill(['email_verified_at' => now()])->save(); // entered by the team, see store()
            }
            if ($request->has('username')) {
                $user->update(['username' => filled($d['username'] ?? null) ? mb_strtolower($d['username']) : null]);
            }

            $batch = $request->batch() ?? $e->batch;
            if ($batch->id !== $e->batch_id && Enrollment::where('user_id', $user->id)->where('batch_id', $batch->id)->exists()) {
                abort(response()->json(['message' => "{$user->name} is already in {$batch->name}."], 422));
            }
            $e->update(array_filter([
                'batch_id' => $batch->id,
                'status' => $d['status'] ?? null,
            ]) + (array_key_exists('total', $d) ? ['fee_total' => $d['total'] === (int) $batch->price ? null : $d['total']] : []));
        });

        $fresh = $this->stats->enrollmentFor($user->fresh());

        return response()->json(['data' => $this->stats->studentRow($fresh)]);
    }

    /**
     * DELETE /admin/students/{id}: removes the account. Refused once money has come in, so the books stay
     * complete; set the status to cancelled instead.
     */
    public function destroy(int $id): Response|JsonResponse
    {
        $user = User::where('role', Role::Student)->findOrFail($id);
        $hasMoney = \App\Models\Payment::where('user_id', $user->id)->where('status', 'captured')->exists()
            || \App\Models\Installment::whereIn('enrollment_id', Enrollment::where('user_id', $user->id)->pluck('id'))->whereNotNull('paid_at')->exists();
        if ($hasMoney) {
            return response()->json(['message' => "{$user->name} has payments on record. Set the status to Cancelled instead."], 422);
        }
        $user->tokens()->delete();
        $user->delete();

        return response()->noContent();
    }
}
