<?php

namespace App\Http\Controllers\Api\V1\Community;

use App\Http\Controllers\Controller;
use App\Models\Short;
use App\Models\ShortLike;
use App\Services\Community;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * Shorts: short tip videos from the coaches, watched one after another. Files sit on the private videos disk
 * and play through 30-minute signed URLs, like lessons.
 */
class ShortsController extends Controller
{
    public function __construct(private Community $community) {}

    /** GET /shorts?page=&topic=: newest first, optionally one category. */
    public function index(Request $request): JsonResponse
    {
        $d = $request->validate(['page' => ['nullable', 'integer', 'min:1', 'max:500'], 'topic' => ['nullable', 'string', 'max:40']]);
        $page = max(1, (int) ($d['page'] ?? 1));
        $rows = Short::with('user')->where('is_published', true)->when($d['topic'] ?? null, fn ($q, $t) => $q->where('topic', $t))->latest()->latest('id')
            ->skip(($page - 1) * Community::PAGE)->take(Community::PAGE + 1)->get();

        return response()->json(['data' => [
            'items' => $this->rows($rows->take(Community::PAGE), $request),
            'nextPage' => $rows->count() > Community::PAGE ? $page + 1 : null,
        ]]);
    }

    /** POST /shorts/{id}/view: counted once per play by the client. */
    public function view(int $id): JsonResponse
    {
        $short = Short::where('is_published', true)->findOrFail($id);
        $short->increment('views_count');

        return response()->json(['data' => ['views' => $short->views_count]]);
    }

    public function like(Request $request, int $id): JsonResponse
    {
        $short = Short::where('is_published', true)->findOrFail($id);
        if (ShortLike::firstOrCreate(['short_id' => $short->id, 'user_id' => $request->user()->id])->wasRecentlyCreated) {
            $short->increment('likes_count');
        }

        return response()->json(['data' => ['likes' => $short->fresh()->likes_count, 'likedByMe' => true]]);
    }

    public function unlike(Request $request, int $id): JsonResponse
    {
        $short = Short::findOrFail($id);
        if (ShortLike::where('short_id', $short->id)->where('user_id', $request->user()->id)->delete()) {
            Short::where('id', $short->id)->where('likes_count', '>', 0)->decrement('likes_count');
        }

        return response()->json(['data' => ['likes' => $short->fresh()->likes_count, 'likedByMe' => false]]);
    }

    /** POST /shorts (team): multipart { title, description?, topic?, durationSec, video: mp4, cover?: /photos/... } */
    public function store(Request $request): JsonResponse
    {
        $d = $request->validate([
            'title' => ['required', 'string', 'min:3', 'max:140'],
            'description' => ['nullable', 'string', 'max:1000'],
            'topic' => ['nullable', 'string', 'max:40'],
            'durationSec' => ['required', 'integer', 'min:1', 'max:600'],
            'video' => ['required', 'file', 'mimetypes:video/mp4', 'max:204800'],
            'cover' => ['nullable', 'string', 'regex:#^/photos/[\w\-]+\.(webp|jpg|jpeg|png)$#'],
        ]);
        $short = Short::create([
            'user_id' => $request->user()->id,
            'title' => trim($d['title']),
            'description' => $d['description'] ?? null,
            'topic' => $d['topic'] ?? null,
            'duration_sec' => $d['durationSec'],
            'video_path' => $request->file('video')->store('shorts', 'videos'),
            'cover' => $d['cover'] ?? null,
        ]);

        return response()->json(['data' => $this->rows(collect([$short->load('user')]), $request)[0]], 201);
    }

    /** DELETE /shorts/{id} (team) */
    public function destroy(int $id): Response
    {
        $short = Short::findOrFail($id);
        Storage::disk('videos')->delete($short->video_path);
        $short->delete();

        return response()->noContent();
    }

    /** GET /shorts/{id}/video?signature=: the file, with Range support. */
    public function video(int $id): BinaryFileResponse
    {
        $short = Short::findOrFail($id);
        abort_unless(Storage::disk('videos')->exists($short->video_path), 404);

        return response()->file(Storage::disk('videos')->path($short->video_path), ['Content-Type' => 'video/mp4', 'Cache-Control' => 'private, max-age=0']);
    }

    /** @return list<array<string, mixed>> */
    private function rows(Collection $shorts, Request $request): array
    {
        $me = $request->user();
        $liked = ShortLike::where('user_id', $me->id)->whereIn('short_id', $shorts->pluck('id'))->pluck('short_id')->flip();
        $following = $this->community->followingIds($me, $shorts->pluck('user_id'));

        return $shorts->map(fn (Short $s) => [
            'id' => $s->id,
            'title' => $s->title,
            'description' => $s->description,
            'topic' => $s->topic,
            'durationSec' => $s->duration_sec,
            'coverUrl' => $this->community->url($s->cover),
            'videoUrl' => URL::temporarySignedRoute('shorts.video', now()->addMinutes(30), ['id' => $s->id]),
            'views' => $s->views_count,
            'likes' => $s->likes_count,
            'likedByMe' => isset($liked[$s->id]),
            'createdAt' => $s->created_at->toIso8601String(),
            'author' => $this->community->author($s->user, $me, $following),
        ])->values()->all();
    }
}
