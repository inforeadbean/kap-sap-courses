<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\CoachResource;
use App\Models\Lesson;
use App\Models\Program;
use App\Models\ProgramModule;
use App\Models\User;
use App\Services\CurriculumService;
use Database\Seeders\ProgramSeeder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Admin → Courses, in the shapes of web/src/lib/types.ts `Course`.
 *
 * Built-in courses (Kitchen Auto Pilot, Sales Auto Pilot) change their details and photo only, so students
 * keep their progress on the existing lessons; Kitchen Auto Pilot can't be unpublished and neither can be
 * deleted. Courses made in the admin panel are self-paced (`kind = short`) and can change everything:
 * dates, modules and lessons, each lesson opening on its own `release_at`.
 */
class CourseAdminController extends Controller
{
    private const BUILT_IN = [ProgramSeeder::KAP, ProgramSeeder::SAP];

    private const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

    public function __construct(private CurriculumService $curriculum) {}

    /** GET /admin/courses: made in the admin panel first (newest first), then the built-in ones. */
    public function index(Request $request): JsonResponse
    {
        $courses = Program::with('coach')->get()
            ->sortBy(fn (Program $p) => [in_array($p->slug, self::BUILT_IN, true) ? 1 : 0, -$p->id])
            ->values();

        return response()->json(['data' => $courses->map(fn (Program $p) => $this->shape($p, $request->user()))->all()]);
    }

    /** GET /admin/courses/{slug} */
    public function show(Request $request, string $slug): JsonResponse
    {
        $program = Program::with('coach')->where('slug', $slug)->firstOrFail();

        return response()->json(['data' => $this->shape($program, $request->user())]);
    }

    /** POST /admin/courses: a new self-paced course with its modules and lessons. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate($this->rules(full: true));

        $program = DB::transaction(function () use ($data) {
            $program = Program::create([
                'title' => $data['title'],
                'slug' => $this->uniqueSlug($data['title']),
                'tagline' => $data['tagline'],
                'description' => $data['description'] ?? '',
                'level' => $data['level'],
                'coach_id' => $data['coachId'],
                'cover' => $data['cover'] ?? null,
                'kind' => 'short',
                'duration_weeks' => $this->weeks($data['startsAt'], $data['endsAt']),
                'is_published' => $data['publish'],
                'access' => $data['access'] ?? 'request',
            ]);
            $this->syncModules($program, $data['modules']);

            return $program;
        });

        return response()->json(['data' => ['id' => $program->id, 'slug' => $program->slug]], Response::HTTP_CREATED);
    }

    /**
     * PATCH /admin/courses/{slug}. `{ publish }` alone switches publishing; otherwise the details
     * (and, for courses made here, dates, modules and lessons).
     */
    public function update(Request $request, string $slug): JsonResponse
    {
        $program = Program::where('slug', $slug)->firstOrFail();
        $builtIn = in_array($program->slug, self::BUILT_IN, true);

        if ($request->keys() === ['publish']) {
            $publish = $request->validate(['publish' => ['required', 'boolean']])['publish'];
            if (! $publish && $program->slug === ProgramSeeder::KAP) {
                return $this->refuse('Kitchen Auto Pilot is what enrolled students study. It can\'t be unpublished.');
            }
            $program->update(['is_published' => $publish]);

            return response()->json(['data' => ['slug' => $program->slug]]);
        }

        $full = ! $builtIn && $request->has('modules');
        $data = $request->validate($this->rules(full: $full));
        if (! $data['publish'] && $program->slug === ProgramSeeder::KAP) {
            return $this->refuse('Kitchen Auto Pilot is what enrolled students study. It can\'t be unpublished.');
        }

        DB::transaction(function () use ($program, $data, $full) {
            $program->update([
                'title' => $data['title'],
                'tagline' => $data['tagline'],
                'description' => $data['description'] ?? '',
                'level' => $data['level'],
                'coach_id' => $data['coachId'],
                'cover' => $data['cover'] ?? null,
                'is_published' => $data['publish'],
                'access' => $data['access'] ?? $program->access,
            ] + ($full ? ['duration_weeks' => $this->weeks($data['startsAt'], $data['endsAt'])] : []));
            if ($full) {
                $this->syncModules($program, $data['modules']);
            }
        });

        return response()->json(['data' => ['slug' => $program->slug]]);
    }

    /** DELETE /admin/courses/{slug}: only courses made in the admin panel. */
    public function destroy(string $slug): Response|JsonResponse
    {
        $program = Program::where('slug', $slug)->firstOrFail();
        if (in_array($program->slug, self::BUILT_IN, true)) {
            return $this->refuse('Built-in courses can\'t be deleted. Unpublish it instead.');
        }
        if ($program->batches()->exists()) {
            return $this->refuse('This course has batches. Remove the batches first.');
        }

        DB::transaction(function () use ($program) {
            $moduleIds = ProgramModule::where('program_id', $program->id)->pluck('id');
            Lesson::whereIn('program_module_id', $moduleIds)->delete();
            ProgramModule::whereIn('id', $moduleIds)->delete();
            $program->delete();
        });

        return response()->noContent();
    }

    /** @return array<string, mixed> */
    private function shape(Program $p, User $viewer): array
    {
        return [
            'id' => $p->id,
            'slug' => $p->slug,
            'title' => $p->title,
            'tagline' => (string) $p->tagline,
            'kind' => $p->kind === 'short' ? 'short' : 'program',
            'level' => $p->level,
            'coach' => $p->coach ? new CoachResource($p->coach) : null,
            'description' => $p->description,
            'cover' => $p->cover,
            'status' => $p->is_published ? 'published' : 'draft',
            'access' => $p->access,
            'builtIn' => in_array($p->slug, self::BUILT_IN, true),
            // Team members see every lesson unlocked (a full preview).
            'modules' => $this->curriculum->forUser($p, $viewer, $p->duration_weeks),
        ];
    }

    /** @return array<string, mixed> */
    private function rules(bool $full): array
    {
        $rules = [
            'title' => ['required', 'string', 'min:3', 'max:120'],
            'tagline' => ['required', 'string', 'min:10', 'max:200'],
            'description' => ['nullable', 'string', 'max:4000'],
            'level' => ['required', Rule::in(self::LEVELS)],
            // The coach shown on the course must be on the team, never a student account.
            'coachId' => ['required', 'integer', Rule::exists('users', 'id')->whereIn('role', array_map(fn ($r) => $r->value, Role::team()))],
            'publish' => ['required', 'boolean'],
            // request = locked until our team approves the student; open = every signed-in student
            'access' => ['nullable', Rule::in(['request', 'open'])],
            // Only photos from the site's own library (web/src/lib/course-covers.ts).
            'cover' => ['nullable', 'string', 'max:200', 'regex:#^/photos/[a-z0-9-]+\.(webp|jpg|jpeg|png)$#'],
        ];
        if (! $full) {
            return $rules;
        }

        return $rules + [
            'startsAt' => ['required', 'date'],
            'endsAt' => ['required', 'date', 'after:startsAt'],
            'modules' => ['required', 'array', 'min:1', 'max:30'],
            'modules.*.id' => ['nullable', 'integer'],
            'modules.*.title' => ['required', 'string', 'min:2', 'max:120'],
            'modules.*.lessons' => ['required', 'array', 'min:1', 'max:60'],
            'modules.*.lessons.*.id' => ['nullable', 'integer'],
            'modules.*.lessons.*.title' => ['required', 'string', 'min:3', 'max:160'],
            'modules.*.lessons.*.releaseAt' => ['required', 'date'],
            'modules.*.lessons.*.isPreview' => ['required', 'boolean'],
            'modules.*.lessons.*.fileName' => ['nullable', 'string', 'max:240'],
        ];
    }

    /**
     * Make the course's modules and lessons match the list sent by the course builder. Rows with an `id` of
     * this course are updated (students keep their progress), new rows are created, rows left out are removed.
     *
     * @param  array<int, array<string, mixed>>  $modules
     */
    private function syncModules(Program $program, array $modules): void
    {
        $keepModules = [];
        foreach (array_values($modules) as $mi => $m) {
            $module = isset($m['id'])
                ? ProgramModule::where('program_id', $program->id)->find($m['id'])
                : null;
            $module ??= new ProgramModule(['program_id' => $program->id]);
            $module->fill(['title' => $m['title'], 'summary' => $module->summary ?? '', 'sort' => $mi + 1])->save();
            $keepModules[] = $module->id;

            $keepLessons = [];
            foreach (array_values($m['lessons']) as $li => $l) {
                $lesson = isset($l['id'])
                    ? Lesson::where('program_module_id', $module->id)->find($l['id'])
                    : null;
                $lesson ??= new Lesson(['program_module_id' => $module->id, 'type' => 'video', 'duration_sec' => 0]);
                $lesson->fill([
                    'title' => $l['title'],
                    'sort' => $li + 1,
                    'is_preview' => $l['isPreview'],
                    'release_at' => Carbon::parse($l['releaseAt']),
                ])->save();
                $keepLessons[] = $lesson->id;
            }
            Lesson::where('program_module_id', $module->id)->whereNotIn('id', $keepLessons)->delete();
        }

        $removed = ProgramModule::where('program_id', $program->id)->whereNotIn('id', $keepModules)->pluck('id');
        Lesson::whereIn('program_module_id', $removed)->delete();
        ProgramModule::whereIn('id', $removed)->delete();
    }

    private function uniqueSlug(string $title): string
    {
        $base = Str::slug($title) ?: 'course';
        $slug = Str::limit($base, 60, '');
        for ($i = 2; Program::where('slug', $slug)->exists(); $i++) {
            $slug = Str::limit($base, 56, '').'-'.$i;
        }

        return $slug;
    }

    private function weeks(string $startsAt, string $endsAt): int
    {
        return max(1, (int) ceil(Carbon::parse($startsAt)->diffInDays(Carbon::parse($endsAt)) / 7));
    }

    private function refuse(string $message): JsonResponse
    {
        return response()->json(['message' => $message], Response::HTTP_UNPROCESSABLE_ENTITY);
    }
}
