<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\Batch;
use App\Services\Notices;
use App\Services\Push;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/** Admin → Notices: a message to every student, or to one batch. It shows under the bell and is pushed to phones. */
class AnnouncementAdminController extends Controller
{
    /** GET /admin/announcements */
    public function index(Push $push): JsonResponse
    {
        $batches = Batch::pluck('name', 'id');

        return response()->json(['data' => [
            'pushReady' => $push->enabled(),
            'items' => Announcement::latest()->latest('id')->limit(500)->get()->map(fn ($a) => $this->shape($a, $batches[$a->batch_id] ?? null))->all(),
        ]]);
    }

    /** POST /admin/announcements {title, body, batchId?, pinned} */
    public function store(Request $request, Notices $notices): JsonResponse
    {
        $d = $request->validate([
            'title' => ['required', 'string', 'min:3', 'max:120'],
            'body' => ['required', 'string', 'min:3', 'max:2000'],
            'batchId' => ['nullable', 'integer', Rule::exists('batches', 'id')],
            'pinned' => ['sometimes', 'boolean'],
        ]);
        $a = Announcement::create(['title' => trim($d['title']), 'body' => trim($d['body']), 'batch_id' => $d['batchId'] ?? null, 'pinned' => $d['pinned'] ?? false]);
        $notices->announced($a);

        return response()->json(['data' => $this->shape($a, $a->batch_id ? Batch::find($a->batch_id)?->name : null)], 201);
    }

    /** DELETE /admin/announcements/{id} */
    public function destroy(int $id): Response
    {
        Announcement::findOrFail($id)->delete();

        return response()->noContent();
    }

    private function shape(Announcement $a, ?string $batch): array
    {
        return ['id' => $a->id, 'title' => $a->title, 'body' => $a->body, 'pinned' => (bool) $a->pinned, 'batchName' => $batch, 'createdAt' => $a->created_at->toIso8601String()];
    }
}
