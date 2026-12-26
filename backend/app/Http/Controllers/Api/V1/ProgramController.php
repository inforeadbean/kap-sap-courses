<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProgramResource;
use App\Models\Program;
use App\Services\CourseAccess;
use App\Services\CurriculumService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ProgramController extends Controller
{
    /** GET /programs: public catalogue. */
    public function index(): AnonymousResourceCollection
    {
        return ProgramResource::collection(Program::where('is_published', true)->where('kind', 'program')->orderBy('id')->get());
    }

    /** GET /programs/{slug}: public detail with the module outline (no lessons). */
    public function show(string $slug): ProgramResource
    {
        $program = Program::where('is_published', true)->where('slug', $slug)->with('modules.lessons')->firstOrFail();

        return new ProgramResource($program);
    }

    /** GET /programs/{slug}/modules: the full lesson tree with the caller's progress. Only for those who may watch it (see CourseAccess). */
    public function modules(Request $request, string $slug, CurriculumService $curriculum, CourseAccess $access): JsonResponse
    {
        $user = $request->user();
        $program = Program::where('slug', $slug)->firstOrFail();

        $week = $access->week($user, $program);
        abort_if($week === null, 403, 'This course is locked. Send a request and our team will open it.');

        return response()->json(['data' => $curriculum->forUser($program, $user, $week)]);
    }
}
