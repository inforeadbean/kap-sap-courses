<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\ClassSessionResource;
use App\Models\Batch;
use App\Models\ClassSession;
use App\Services\Notices;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

/**
 * Live classes on Zoom (Dec 8). The team makes the meeting in their own Zoom and pastes its link here; students in
 * the batch get a Join button from 10 minutes before the start (POST /sessions/{id}/join, which also notes that
 * they joined). After the class the team can paste the recording link. When the Zoom API is connected later
 * (Server-to-Server OAuth), store() can create the meeting itself and fill join_url.
 */
class SessionAdminController extends Controller
{
    public function __construct(private Notices $notices) {}

    private const TYPES = ['live', 'webinar', 'mentorship'];

    /** POST /admin/sessions */
    public function store(Request $request): JsonResponse
    {
        $d = $request->validate([
            'title' => ['required', 'string', 'min:3', 'max:160'],
            'description' => ['nullable', 'string', 'max:2000'],
            'type' => ['required', Rule::in(self::TYPES)],
            'batch_id' => ['required', 'integer', 'exists:batches,id'],
            'starts_at' => ['required', 'date'],
            'duration_min' => ['required', 'integer', 'min:15', 'max:480'],
            'join_url' => ['required', 'url:https', 'max:500'],
            'auto_record' => ['sometimes', 'boolean'],
        ], $this->messages());

        $me = $request->user();
        $batch = Batch::findOrFail($d['batch_id']);
        $starts = Carbon::parse($d['starts_at'])->utc();

        $session = ClassSession::create([
            'batch_id' => $batch->id,
            'title' => trim($d['title']),
            'description' => $d['description'] ?? null,
            'type' => $d['type'],
            // A coach teaches their own class; admins schedule for the batch's coach.
            'coach_id' => $me->role === Role::Coach ? $me->id : ($batch->coach_id ?? $me->id),
            'starts_at' => $starts,
            'ends_at' => $starts->copy()->addMinutes($d['duration_min']),
            'platform' => 'zoom',
            'recording_enabled' => (bool) ($d['auto_record'] ?? true),
            'recording_status' => 'off',
            'join_url' => $d['join_url'],
        ]);
        if ($session->ends_at->isFuture()) {
            $this->notices->classNews($session, 'added');
        }

        return response()->json(['data' => $this->shape($request, $session)], 201);
    }

    /** PATCH /admin/sessions/{id}: any of title, type, time, length, Zoom link, recording link, record switch. */
    public function update(Request $request, int $id): JsonResponse
    {
        $session = ClassSession::findOrFail($id);
        $d = $request->validate([
            'title' => ['sometimes', 'string', 'min:3', 'max:160'],
            'description' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'type' => ['sometimes', Rule::in(self::TYPES)],
            'starts_at' => ['sometimes', 'date'],
            'duration_min' => ['sometimes', 'integer', 'min:15', 'max:480'],
            'join_url' => ['sometimes', 'url:https', 'max:500'],
            'recording_url' => ['sometimes', 'nullable', 'url:https', 'max:500'],
            'auto_record' => ['sometimes', 'boolean'],
            'is_cancelled' => ['sometimes', 'boolean'],
        ], $this->messages());

        $minutes = $d['duration_min'] ?? (int) $session->starts_at->diffInMinutes($session->ends_at);
        $starts = isset($d['starts_at']) ? Carbon::parse($d['starts_at'])->utc() : $session->starts_at;

        $session->fill(array_filter([
            'title' => isset($d['title']) ? trim($d['title']) : null,
            'type' => $d['type'] ?? null,
            'join_url' => $d['join_url'] ?? null,
        ], fn ($v) => $v !== null));
        if (array_key_exists('description', $d)) {
            $session->description = $d['description'];
        }
        if (array_key_exists('recording_url', $d)) {
            $session->recording_url = $d['recording_url'] ?: null;
            $session->recording_status = $session->recording_url ? 'ready' : 'off';
        }
        if (array_key_exists('auto_record', $d)) {
            $session->recording_enabled = $d['auto_record'];
        }
        if (array_key_exists('is_cancelled', $d)) {
            $session->is_cancelled = $d['is_cancelled'];
        }
        if (isset($d['starts_at']) || isset($d['duration_min'])) {
            $session->starts_at = $starts;
            $session->ends_at = $starts->copy()->addMinutes($minutes);
        }
        $moved = $session->isDirty('starts_at');
        if ($moved) {
            $session->forceFill(['reminded_day_at' => null, 'reminded_min15_at' => null]);
        }
        $cancelled = $session->isDirty('is_cancelled');
        $recording = $session->isDirty('recording_url') && $session->recording_url;
        $session->save();
        $ahead = $session->ends_at->isFuture();
        if ($recording) {
            $this->notices->classNews($session, 'recording');
        } elseif ($ahead && $cancelled) {
            $this->notices->classNews($session, $session->is_cancelled ? 'cancelled' : 'added');
        } elseif ($ahead && $moved && ! $session->is_cancelled) {
            $this->notices->classNews($session, 'moved');
        }

        return response()->json(['data' => $this->shape($request, $session)]);
    }

    /** DELETE /admin/sessions/{id}: removes the class (and who joined it). */
    public function destroy(int $id): Response
    {
        $session = ClassSession::findOrFail($id);
        if ($session->starts_at->isFuture() && ! $session->is_cancelled) {
            $this->notices->classNews($session, 'cancelled');
        }
        $session->delete();

        return response()->noContent();
    }

    /** POST /admin/sessions/{id}/start: the link the coach opens to start the class (sign in to Zoom as the host). */
    public function start(int $id): JsonResponse
    {
        $session = ClassSession::findOrFail($id);

        return response()->json(['data' => ['url' => $session->join_url]]);
    }

    private function shape(Request $request, ClassSession $session): array
    {
        $session->load(['batch.program', 'coach', 'attendances' => fn ($q) => $q->where('user_id', $request->user()->id)]);

        return (new ClassSessionResource($session))->resolve($request);
    }

    /** @return array<string, string> */
    private function messages(): array
    {
        return [
            'join_url.required' => 'Paste the Zoom meeting link.',
            'join_url.url' => 'Paste the full Zoom link, starting with https://',
            'recording_url.url' => 'Paste the full recording link, starting with https://',
            'batch_id.exists' => 'Pick a batch.',
        ];
    }
}
