<?php

namespace App\Http\Controllers\Api\V1\Community;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\EventInterest;
use App\Services\Community;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;

/** Events for the top of Home: upcoming list, one event, "I'm interested". The team adds and removes them. */
class EventController extends Controller
{
    public function __construct(private Community $community) {}

    /** GET /events: published events that have not finished, soonest first. */
    public function index(Request $request): JsonResponse
    {
        $events = Event::where('is_published', true)
            ->where(fn ($q) => $q->where('ends_at', '>=', now())->orWhere(fn ($w) => $w->whereNull('ends_at')->where('starts_at', '>=', now()->subHours(12))))
            ->orderBy('starts_at')
            ->limit(20)
            ->get();

        return response()->json(['data' => $this->rows($events, $request)]);
    }

    /** GET /events/{id} */
    public function show(Request $request, int $id): JsonResponse
    {
        $event = Event::where('is_published', true)->findOrFail($id);

        return response()->json(['data' => $this->rows(collect([$event]), $request)[0]]);
    }

    /** POST /events/{id}/interest and DELETE: "I'm interested", safe to repeat. */
    public function interest(Request $request, int $id): JsonResponse
    {
        $event = Event::where('is_published', true)->findOrFail($id);
        if (EventInterest::firstOrCreate(['event_id' => $event->id, 'user_id' => $request->user()->id])->wasRecentlyCreated) {
            $event->increment('interested_count');
        }

        return response()->json(['data' => ['interested' => true, 'interestedCount' => $event->fresh()->interested_count]]);
    }

    public function uninterest(Request $request, int $id): JsonResponse
    {
        $event = Event::findOrFail($id);
        if (EventInterest::where('event_id', $event->id)->where('user_id', $request->user()->id)->delete()) {
            Event::where('id', $event->id)->where('interested_count', '>', 0)->decrement('interested_count');
        }

        return response()->json(['data' => ['interested' => false, 'interestedCount' => $event->fresh()->interested_count]]);
    }

    /** POST /events (team): multipart with an optional poster image. */
    public function store(Request $request): JsonResponse
    {
        $d = $request->validate([
            'title' => ['required', 'string', 'min:3', 'max:140'],
            'subtitle' => ['nullable', 'string', 'max:200'],
            'description' => ['nullable', 'string', 'max:3000'],
            'startsAt' => ['required', 'date'],
            'endsAt' => ['nullable', 'date', 'after:startsAt'],
            'isOnline' => ['nullable', 'boolean'],
            'venue' => ['nullable', 'string', 'max:140'],
            'address' => ['nullable', 'string', 'max:250'],
            'city' => ['nullable', 'string', 'max:60'],
            'mapUrl' => ['nullable', 'url', 'max:500'],
            'phones' => ['nullable', 'array', 'max:3'],
            'phones.*' => ['string', 'regex:/^\+?[\d\s\-]{10,16}$/'],
            'registerUrl' => ['nullable', 'url', 'max:500'],
            'poster' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);
        $event = Event::create([
            'title' => $d['title'],
            'subtitle' => $d['subtitle'] ?? null,
            'description' => $d['description'] ?? null,
            'starts_at' => Carbon::parse($d['startsAt']),
            'ends_at' => isset($d['endsAt']) ? Carbon::parse($d['endsAt']) : null,
            'is_online' => (bool) ($d['isOnline'] ?? false),
            'venue' => $d['venue'] ?? null,
            'address' => $d['address'] ?? null,
            'city' => $d['city'] ?? null,
            'map_url' => $d['mapUrl'] ?? null,
            'phones' => $d['phones'] ?? null,
            'register_url' => $d['registerUrl'] ?? null,
            'poster' => $request->hasFile('poster') ? $request->file('poster')->store('events', 'public') : null,
            'created_by' => $request->user()->id,
        ]);

        return response()->json(['data' => $this->rows(collect([$event]), $request)[0]], 201);
    }

    /** DELETE /events/{id} (team) */
    public function destroy(int $id): Response
    {
        $event = Event::findOrFail($id);
        if ($event->poster && ! str_starts_with($event->poster, '/')) {
            Storage::disk('public')->delete($event->poster);
        }
        $event->delete();

        return response()->noContent();
    }

    /** URL of a speaker photo, only when the file is really there (so the card never shows a broken image). */
    private function photo(?string $path): ?string
    {
        if (! $path) {
            return null;
        }
        $exists = str_starts_with($path, '/') ? is_file(public_path(ltrim($path, '/'))) : Storage::disk('public')->exists($path);

        return $exists ? $this->community->url($path) : null;
    }

    /** @return list<array<string, mixed>> */
    private function rows(Collection $events, Request $request): array
    {
        $mine = EventInterest::where('user_id', $request->user()->id)->whereIn('event_id', $events->pluck('id'))->pluck('event_id')->flip();

        return $events->map(fn (Event $e) => [
            'id' => $e->id,
            'title' => $e->title,
            'subtitle' => $e->subtitle,
            'description' => $e->description,
            'startsAt' => $e->starts_at->toIso8601String(),
            'endsAt' => $e->ends_at?->toIso8601String(),
            'isOnline' => $e->is_online,
            'venue' => $e->venue,
            'address' => $e->address,
            'city' => $e->city,
            'mapUrl' => $e->map_url ?: ($e->venue ? 'https://www.google.com/maps/search/?api=1&query='.rawurlencode(trim("{$e->venue} {$e->address} {$e->city}")) : null),
            'posterUrl' => $this->community->url($e->poster),
            'speakerName' => $e->speaker_name ?? config('community.md.name'),
            'speakerTitle' => $e->speaker_title ?? ($e->speaker_name ? null : config('community.md.title')),
            'speakerPhotoUrl' => $this->photo($e->speaker_photo ?? ($e->speaker_name ? null : config('community.md.photo'))),
            'phones' => $e->phones ?? [],
            'registerUrl' => $e->register_url,
            'interestedCount' => $e->interested_count,
            'interested' => isset($mine[$e->id]),
        ])->values()->all();
    }
}
