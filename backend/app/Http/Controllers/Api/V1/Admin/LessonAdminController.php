<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Program;
use App\Models\ProgramModule;
use App\Services\CurriculumService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Admin → Course content: add, edit and remove lessons of any course (Kitchen Auto Pilot too) and upload their
 * videos from the browser.
 *
 * A video arrives in pieces so a 13 GB class recording passes the body limits of nginx and Next (10 MB each):
 *  1. POST   /admin/uploads             the lesson details + file size + length → { uploadId, chunkSize }
 *  2. PUT    /admin/uploads/{id}?offset  the raw bytes of one piece, in order (a repeated piece is ignored)
 *  3. POST   /admin/uploads/{id}/finish  the file goes to the private videos disk and the lesson is saved
 * Nothing changes for students until step 3, so a half-finished upload never shows a broken lesson.
 * The video plays at once; app:shrink-videos then makes a small copy in the background and removes the big file.
 * Each step answers with the whole module list, so the admin page redraws from one source.
 */
class LessonAdminController extends Controller
{
    /** Bytes per piece: under the 10 MB body limits of nginx and Next. Bigger pieces = fewer round trips = faster. */
    public const CHUNK = 8_000_000;

    /** Largest piece we accept (a bigger nginx limit lets the browser send more). */
    private const MAX_CHUNK = 8 * 1024 * 1024;

    /** 20 GB: a full Zoom class in 1080p is about 13 GB. */
    private const MAX_SIZE = 20 * 1024 * 1024 * 1024;

    /** Space that always stays free on the server: other sites live on the same disk. */
    private const KEEP_FREE = 10 * 1024 * 1024 * 1024;

    /** Videos uploaded here live under this folder of the videos disk; only those are ever deleted. */
    private const FOLDER = 'lessons';

    public function __construct(private CurriculumService $curriculum) {}

    /** POST /admin/uploads: start an upload for a new lesson (`moduleId`) or for a new video of a lesson (`lessonId`). */
    public function start(Request $request): JsonResponse
    {
        $data = $request->validate([
            'lessonId' => ['nullable', 'integer', 'required_without:moduleId', Rule::exists('lessons', 'id')],
            'moduleId' => ['nullable', 'integer', 'required_without:lessonId', Rule::exists('program_modules', 'id')],
            'title' => ['required_without:lessonId', 'nullable', 'string', 'min:3', 'max:160'],
            'week' => ['nullable', 'integer', 'min:1', 'max:520'],
            'isPreview' => ['nullable', 'boolean'],
            'fileName' => ['required', 'string', 'max:240'],
            'size' => ['required', 'integer', 'min:1024', 'max:'.self::MAX_SIZE],
            'durationSec' => ['required', 'integer', 'min:1', 'max:86400'],
        ], ['size.max' => 'This video is bigger than 20 GB. Export it in 720p, or split it into two parts.']);
        if (preg_match('/\.(zip|rar|7z)$/i', $data['fileName'])) {
            return $this->refuse('Upload the MP4 itself, not a zip. A zip does not make a video smaller; the server shrinks it by itself after the upload.');
        }
        if (! preg_match('/\.(mp4|m4v|mov)$/i', $data['fileName'])) {
            return $this->refuse('Upload an MP4 video (a Zoom recording is MP4).');
        }

        $id = Str::random(32);
        File::ensureDirectoryExists($this->tmpDir());
        if (disk_free_space($this->tmpDir()) < $data['size'] + self::KEEP_FREE) {
            return $this->refuse('The server does not have enough free space for this video. Delete old videos first.');
        }
        File::put($this->part($id), '');
        Cache::put($this->key($id), $data + ['userId' => $request->user()->id], now()->addDay());

        return response()->json(['data' => ['uploadId' => $id, 'chunkSize' => self::CHUNK]], Response::HTTP_CREATED);
    }

    /** PUT /admin/uploads/{id}?offset=N: one piece, as the raw request body. */
    public function chunk(Request $request, string $id): JsonResponse
    {
        $state = $this->state($request, $id);
        $offset = (int) $request->query('offset', '-1');
        $bytes = $request->getContent();
        $len = strlen($bytes);
        clearstatcache(true, $this->part($id));
        $have = filesize($this->part($id));

        if ($len === 0 || $len > self::MAX_CHUNK) {
            return $this->refuse('Empty or too large piece.');
        }
        if ($offset === $have) {
            if ($have + $len > $state['size']) {
                return $this->refuse('More bytes than the file size you sent.');
            }
            File::append($this->part($id), $bytes);
            $have += $len;
        } elseif (! ($offset >= 0 && $offset + $len <= $have)) {
            // Out of order: tell the browser where to carry on from. (A piece we already have is just ignored.)
            return response()->json(['message' => 'Out of order.', 'received' => $have], Response::HTTP_CONFLICT);
        }

        return response()->json(['data' => ['received' => $have]]);
    }

    /** POST /admin/uploads/{id}/finish */
    public function finish(Request $request, string $id): JsonResponse
    {
        $state = $this->state($request, $id);
        $part = $this->part($id);
        clearstatcache(true, $part);
        if (filesize($part) !== $state['size']) {
            return $this->refuse('The upload is not complete yet.');
        }
        $head = (string) file_get_contents($part, false, null, 0, 12);
        if (substr($head, 4, 4) !== 'ftyp') {
            $this->drop($id);

            return $this->refuse('This file is not an MP4 video.');
        }

        $lesson = isset($state['lessonId']) ? Lesson::with('module')->find($state['lessonId']) : null;
        $module = $lesson?->module ?? ProgramModule::find($state['moduleId'] ?? 0);
        if (! $module) {
            $this->drop($id);

            return $this->refuse('That part of the course no longer exists.');
        }
        $program = Program::findOrFail($module->program_id);

        $path = self::FOLDER.'/'.$program->slug.'-'.now()->format('Ymd-His').'-'.Str::lower(Str::random(6)).'.mp4';
        $disk = Storage::disk('videos');
        File::ensureDirectoryExists(dirname($disk->path($path)));
        File::move($part, $disk->path($path));
        Cache::forget($this->key($id));

        $old = $lesson?->video_path;
        $added = DB::transaction(function () use ($lesson, $module, $state, $path) {
            if ($lesson) {
                // A new video for the same lesson: the old watch progress no longer matches it.
                $lesson->update(['video_path' => $path, 'duration_sec' => $state['durationSec'], 'type' => 'video', 'shrink_status' => 'pending', 'video_bytes' => $state['size'], 'uploaded_bytes' => $state['size']]);
                LessonProgress::where('lesson_id', $lesson->id)->delete();

                return null;
            }

            return Lesson::create([
                'program_module_id' => $module->id,
                'title' => trim($state['title']),
                'type' => 'video',
                'video_path' => $path,
                'shrink_status' => 'pending',
                'video_bytes' => $state['size'],
                'uploaded_bytes' => $state['size'],
                'duration_sec' => $state['durationSec'],
                'sort' => (int) Lesson::where('program_module_id', $module->id)->max('sort') + 1,
                'is_preview' => (bool) ($state['isPreview'] ?? false),
                'week' => $state['week'] ?? $module->week_from,
            ]);
        });
        $this->forgetFile($old);
        if ($added) {
            app(\App\Services\Notices::class)->lessonAdded($added->fresh(), $program);
        }

        return $this->modules($request, $program, Response::HTTP_CREATED);
    }

    /** DELETE /admin/uploads/{id}: the admin cancelled. */
    public function cancel(Request $request, string $id): Response
    {
        $this->state($request, $id);
        $this->drop($id);

        return response()->noContent();
    }

    /** PATCH /admin/lessons/{id}: title, week, free preview, or move it to another part of the same course. */
    public function update(Request $request, int $id): JsonResponse
    {
        $lesson = Lesson::with('module')->findOrFail($id);
        $data = $request->validate([
            'title' => ['sometimes', 'string', 'min:3', 'max:160'],
            'week' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:520'],
            'isPreview' => ['sometimes', 'boolean'],
            'moduleId' => ['sometimes', 'integer', Rule::exists('program_modules', 'id')->where('program_id', $lesson->module->program_id)],
        ]);

        $changes = array_filter([
            'title' => isset($data['title']) ? trim($data['title']) : null,
            'is_preview' => $data['isPreview'] ?? null,
        ], fn ($v) => $v !== null);
        if (array_key_exists('week', $data)) {
            $changes['week'] = $data['week'];
        }
        if (isset($data['moduleId']) && $data['moduleId'] !== $lesson->program_module_id) {
            $changes['program_module_id'] = $data['moduleId'];
            $changes['sort'] = (int) Lesson::where('program_module_id', $data['moduleId'])->max('sort') + 1;
        }
        $lesson->update($changes);

        return $this->modules($request, Program::findOrFail($lesson->module->program_id));
    }

    /** DELETE /admin/lessons/{id}: the lesson, its watch progress and (when nothing else plays it) its uploaded file. */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $lesson = Lesson::with('module')->findOrFail($id);
        $program = Program::findOrFail($lesson->module->program_id);
        $file = $lesson->video_path;

        DB::transaction(function () use ($lesson) {
            LessonProgress::where('lesson_id', $lesson->id)->delete();
            $lesson->delete();
        });
        $this->forgetFile($file);

        return $this->modules($request, $program);
    }

    private function modules(Request $request, Program $program, int $status = Response::HTTP_OK): JsonResponse
    {
        $program->unsetRelation('modules');

        return response()->json(['data' => $this->curriculum->forUser($program, $request->user(), $program->duration_weeks)], $status);
    }

    /** Remove a file this panel uploaded once no lesson plays it. Seeded files (outside `lessons/`) are left alone. */
    private function forgetFile(?string $path): void
    {
        if (! $path || ! str_starts_with($path, self::FOLDER.'/') || str_contains($path, '..')) {
            return;
        }
        if (! Lesson::where('video_path', $path)->exists()) {
            Storage::disk('videos')->delete($path);
        }
    }

    /** @return array<string, mixed> */
    private function state(Request $request, string $id): array
    {
        abort_unless(preg_match('/^[A-Za-z0-9]{32}$/', $id) === 1, 404);
        $state = Cache::get($this->key($id));
        abort_unless(is_array($state) && $state['userId'] === $request->user()->id && is_file($this->part($id)), 404, 'This upload has expired. Start it again.');

        return $state;
    }

    private function drop(string $id): void
    {
        Cache::forget($this->key($id));
        File::delete($this->part($id));
    }

    private function tmpDir(): string
    {
        return storage_path('app/private/uploads');
    }

    private function part(string $id): string
    {
        return $this->tmpDir().'/'.$id.'.part';
    }

    private function key(string $id): string
    {
        return 'lesson-upload:'.$id;
    }

    private function refuse(string $message): JsonResponse
    {
        return response()->json(['message' => $message], Response::HTTP_UNPROCESSABLE_ENTITY);
    }
}
