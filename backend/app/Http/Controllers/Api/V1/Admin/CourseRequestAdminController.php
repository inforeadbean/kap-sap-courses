<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Batch;
use App\Models\CourseRequest;
use App\Services\CourseAccess;
use App\Services\Notices;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Admin → Course requests: who asked for which course, and the team's answer. */
class CourseRequestAdminController extends Controller
{
    /** GET /admin/course-requests: waiting ones first, then the latest answers. */
    public function index(): JsonResponse
    {
        $rows = CourseRequest::with('user', 'program', 'batch', 'decider')
            ->orderByRaw("case status when 'pending' then 0 else 1 end")->latest('requested_at')->limit(1000)->get();

        return response()->json(['data' => $rows->map(fn (CourseRequest $r) => $this->shape($r))->all()]);
    }

    /** PATCH /admin/course-requests/{id} {status: approved|rejected|revoked, reply?, batchId?} */
    public function update(Request $request, int $id, CourseAccess $access): JsonResponse
    {
        $d = $request->validate([
            'status' => ['required', Rule::in([CourseRequest::APPROVED, CourseRequest::REJECTED, CourseRequest::REVOKED])],
            'reply' => ['nullable', 'string', 'max:500'],
            'batchId' => ['nullable', 'integer', Rule::exists('batches', 'id')],
        ], ['batchId.exists' => 'Pick a batch from the list.']);

        $row = $access->decide(
            CourseRequest::findOrFail($id), $d['status'], $request->user(), $d['reply'] ?? null,
            isset($d['batchId']) ? Batch::find($d['batchId']) : null,
        );

        app(Notices::class)->courseDecided($row->load('user', 'program'));

        return response()->json(['data' => $this->shape($row->load('user', 'program', 'batch', 'decider'))]);
    }

    /** @return array<string, mixed> */
    private function shape(CourseRequest $r): array
    {
        return [
            'id' => $r->id,
            'status' => $r->status,
            'student' => [
                'id' => $r->user->id,
                'name' => $r->user->name,
                'phone' => (string) $r->user->phone,
                'email' => (string) $r->user->email,
                'city' => (string) $r->user->city,
                'state' => (string) $r->user->state,
                'avatar' => $r->user->avatarUrl(),
            ],
            'course' => ['slug' => $r->program->slug, 'title' => $r->program->title, 'kind' => $r->program->kind],
            'note' => $r->note,
            'reply' => $r->reply,
            'batchName' => $r->batch?->name,
            'requestedAt' => $r->requested_at->toIso8601String(),
            'decidedAt' => $r->decided_at?->toIso8601String(),
            'decidedBy' => $r->decider?->name,
        ];
    }
}
