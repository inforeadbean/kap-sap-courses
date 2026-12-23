<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ClassSessionResource;
use App\Http\Resources\EnrollmentResource;
use App\Models\Batch;
use App\Models\ClassSession;
use App\Models\Enrollment;
use App\Models\Program;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class MyController extends Controller
{
    /** GET /my/enrollments: active and completed first, newest first. */
    public function enrollments(Request $request): AnonymousResourceCollection
    {
        $enrollments = Enrollment::where('user_id', $request->user()->id)
            ->where('status', '!=', 'cancelled')
            ->with('batch.program', 'batch.coach')
            ->orderByRaw("case status when 'active' then 0 when 'completed' then 1 else 2 end")
            ->latest('enrolled_at')
            ->get();

        $user = $request->user();
        if ($enrollments->isEmpty() && $user->isTeam()) {
            $enrollments = $this->teamPreview($user);
        }

        return EnrollmentResource::collection($enrollments);
    }

    /**
     * A team member in no batch sees the student side as a preview: one unsaved enrollment per published cohort
     * program, in a made-up "Team preview" batch that is at its last week, so every lesson is open (the modules
     * endpoint opens everything for the team as well). Nothing is written to the database, and seat counts,
     * attendance and certificates never see it.
     */
    private function teamPreview(User $user): Collection
    {
        return Program::where('kind', 'program')->where('is_published', true)->with('coach')->orderBy('id')->get()
            ->map(function (Program $program) use ($user) {
                $batch = (new Batch)->forceFill([
                    'id' => 0,
                    'program_id' => $program->id,
                    'name' => 'Team preview',
                    'start_date' => today()->subWeeks($program->duration_weeks),
                    'end_date' => today()->addDay(),
                    'seats' => 0,
                    'coach_id' => $program->coach_id,
                    'price' => $program->price,
                    'status' => 'running',
                ]);
                $batch->setRelation('program', $program)->setRelation('coach', $program->coach);

                return (new Enrollment)->forceFill([
                    'id' => 0,
                    'user_id' => $user->id,
                    'batch_id' => 0,
                    'status' => 'active',
                    'enrolled_at' => now(),
                ])->setRelation('batch', $batch);
            });
    }

    /** GET /my/schedule?from=&to=&batch=&type=: classes of the batches the student is active in. */
    public function schedule(Request $request): AnonymousResourceCollection
    {
        $data = $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
            'batch' => ['nullable', 'integer'],
            'type' => ['nullable', 'in:live,webinar,mentorship'],
        ]);
        $user = $request->user();

        $batchIds = Enrollment::where('user_id', $user->id)->where('status', 'active')->pluck('batch_id');

        $sessions = ClassSession::whereIn('batch_id', $batchIds)
            ->when($data['batch'] ?? null, fn ($q, $v) => $q->where('batch_id', $v))
            ->when($data['type'] ?? null, fn ($q, $v) => $q->where('type', $v))
            ->when($data['from'] ?? null, fn ($q, $v) => $q->where('ends_at', '>=', $v))
            ->when($data['to'] ?? null, fn ($q, $v) => $q->where('starts_at', '<=', $v))
            ->with(['batch.program', 'coach', 'attendances' => fn ($q) => $q->where('user_id', $user->id)])
            ->orderBy('starts_at')
            ->get();

        return ClassSessionResource::collection($sessions);
    }
}
