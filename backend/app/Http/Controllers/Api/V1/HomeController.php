<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Batch;
use App\Models\Enrollment;
use App\Models\CourseRequest;
use App\Models\LessonProgress;
use App\Models\Program;
use App\Models\User;
use App\Services\Community;
use App\Services\CourseAccess;
use App\Services\Notices;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * The app Home: every course (open, or locked until our team approves a request), free videos from MD Sir's
 * YouTube channel, partner testimonials and the life-story film. Prices are never sent to students.
 */
class HomeController extends Controller
{
    public function __construct(private Community $community, private CourseAccess $access) {}

    /** GET /home */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $programs = Program::where('is_published', true)->where('is_featured', true)
            ->withCount(['lessons', 'modules'])->withSum('lessons', 'duration_sec')->get()
            ->sortBy(fn (Program $p) => [$p->kind === 'program' ? 0 : 1, $p->id])->values();

        $story = config('home.story');

        return response()->json(['data' => [
            'featured' => $programs->map(fn (Program $p) => $this->row($p, $user))->all(),
            'videos' => $this->videos(),
            'testimonials' => collect(config('home.testimonials'))->map(fn (array $t) => $t + [
                'thumbnailUrl' => $this->thumb($t['youtubeId']),
                'url' => $this->watch($t['youtubeId']),
            ])->all(),
            'story' => [
                'title' => $story['title'],
                'blurb' => $story['blurb'],
                'youtubeId' => $story['youtubeId'] ?: null,
                'thumbnailUrl' => $story['youtubeId'] ? $this->thumb($story['youtubeId']) : null,
                'url' => $story['youtubeId'] ? $this->watch($story['youtubeId']) : null,
                'photoUrl' => $this->community->url(config('community.md.photo')),
            ],
            'channelUrl' => 'https://www.youtube.com/channel/'.config('home.youtube_channel_id'),
        ]]);
    }

    /** GET /home/courses/{slug}: the course details page. */
    public function show(Request $request, string $slug): JsonResponse
    {
        $model = Program::where('slug', $slug)->where('is_published', true)->withCount(['lessons', 'modules'])->withSum('lessons', 'duration_sec')
            ->with(['modules' => fn ($q) => $q->withCount('lessons')])->firstOrFail();
        $row = $this->row($model, $request->user());
        $sales = $model->sales ?? [];

        return response()->json(['data' => $row + [
            'description' => $model->description,
            'learn' => $sales['learn'] ?? [],
            'includes' => $sales['includes'] ?? [],
            'audience' => $sales['audience'] ?? [],
            'modules' => $model->modules->map(fn ($m) => [
                'title' => $m->title,
                'lessons' => $m->lessons_count,
                'weeks' => $model->kind === 'program' && $m->week_from ? ($m->week_from === $m->week_to ? "Week {$m->week_from}" : "Weeks {$m->week_from}–{$m->week_to}") : null,
            ])->all(),
            'coach' => [
                'name' => config('community.md.name'),
                'title' => config('community.md.title'),
                'photoUrl' => $this->community->url(config('community.md.photo')),
            ],
        ]]);
    }

    /** @return array<string, mixed> One course card: what it is, whether it is open to this student, and their request. */
    private function row(Program $program, User $user): array
    {
        $batch = $program->kind === 'program'
            ? Batch::where('program_id', $program->id)->where('status', 'upcoming')->whereDate('start_date', '>=', today())
                ->withCount(['enrollments' => fn ($q) => $q->whereIn('status', ['active', 'pending'])])->orderBy('start_date')->first()
            : null;
        $owned = $this->access->has($user, $program);
        $request = $owned ? null : $this->access->requestFor($user, $program);

        return [
            'slug' => $program->slug,
            'title' => $program->title,
            'tagline' => $program->tagline,
            'kind' => $program->kind,
            'level' => $program->level,
            'durationWeeks' => $program->duration_weeks,
            'coverUrl' => $this->community->url($program->cover),
            'lessons' => $program->lessons_count,
            'modulesCount' => $program->modules_count,
            'durationSec' => (int) ($program->lessons_sum_duration_sec ?? 0),
            'learners' => $this->learners($program),
            // Kept (always empty) for app builds up to 1.0.0 (2), which still read them.
            'price' => null,
            'mrp' => null,
            'gst' => 0,
            'total' => null,
            'nextBatch' => $batch ? [
                'name' => $batch->name,
                'startDate' => $batch->start_date->toDateString(),
                'seatsLeft' => max(0, $batch->seats - $batch->enrollments_count),
            ] : null,
            // Open to this student now. Otherwise the course is locked, and `request` says where their request stands.
            'owned' => $owned,
            'request' => $request?->toStudentArray(),
        ];
    }

    /** People learning this course: students in its batches, those our team approved, and (self-paced) anyone who has started a lesson. */
    private function learners(Program $program): int
    {
        $approved = CourseRequest::where('program_id', $program->id)->where('status', CourseRequest::APPROVED)->pluck('user_id');
        $active = $program->kind === 'program'
            ? Enrollment::whereIn('status', ['active', 'completed'])->whereHas('batch', fn ($q) => $q->where('program_id', $program->id))->pluck('user_id')
            : LessonProgress::whereIn('lesson_id', $program->lessons()->select('lessons.id'))->distinct()->pluck('user_id');

        return $approved->merge($active)->unique()->count();
    }

    /** POST /home/courses/{slug}/request {note?}: ask our team to open a locked course. Asking twice changes nothing. */
    public function requestAccess(Request $request, string $slug): JsonResponse
    {
        $d = $request->validate(['note' => ['nullable', 'string', 'max:500']]);
        $program = Program::where('slug', $slug)->where('is_published', true)->firstOrFail();
        $row = $this->access->ask($request->user(), $program, $d['note'] ?? null);

        // Asking twice while it waits tells the team only once
        if ($row->wasRecentlyCreated || $row->wasChanged('status')) {
            app(Notices::class)->courseAsked($row->load('user', 'program'));
        }

        return response()->json(['data' => $row->toStudentArray() + [
            'message' => 'Our team will check it. The course opens here as soon as it is approved.',
        ]], $row->wasRecentlyCreated ? 201 : 200);
    }

    /** @return list<array<string, string>> Latest uploads from the channel feed; an empty list if YouTube is down. */
    private function videos(): array
    {
        $channel = config('home.youtube_channel_id');
        $key = "home.youtube.{$channel}";
        $cached = Cache::get($key);
        if (is_array($cached)) {
            return $cached;
        }

        $videos = [];
        try {
            $res = Http::timeout(6)->get('https://www.youtube.com/feeds/videos.xml', ['channel_id' => $channel]);
            if ($res->successful()) {
                $xml = @simplexml_load_string($res->body());
                if ($xml !== false) {
                    $skip = collect(config('home.testimonials'))->pluck('youtubeId')->push(config('home.story.youtubeId'))->filter()->flip();
                    foreach ($xml->entry as $entry) {
                        $id = (string) $entry->children('yt', true)->videoId;
                        if ($id === '' || isset($skip[$id])) {
                            continue;
                        }
                        $videos[] = [
                            'youtubeId' => $id,
                            'title' => html_entity_decode((string) $entry->title, ENT_QUOTES),
                            'publishedAt' => (string) $entry->published,
                            'thumbnailUrl' => $this->thumb($id),
                            'url' => $this->watch($id),
                        ];
                        if (count($videos) >= config('home.free_videos')) {
                            break;
                        }
                    }
                }
            }
        } catch (Throwable $e) {
            Log::warning('YouTube feed failed: '.$e->getMessage());
        }

        // A failed fetch is retried after 10 minutes, a good one is kept for a few hours.
        Cache::put($key, $videos, $videos ? now()->addMinutes(config('home.youtube_cache_minutes')) : now()->addMinutes(10));

        return $videos;
    }

    private function thumb(string $id): string
    {
        return "https://i.ytimg.com/vi/{$id}/hqdefault.jpg";
    }

    private function watch(string $id): string
    {
        return "https://www.youtube.com/watch?v={$id}";
    }
}
