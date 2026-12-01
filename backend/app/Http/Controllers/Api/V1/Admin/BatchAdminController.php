<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\BatchRequest;
use App\Models\Batch;
use App\Services\AdminStats;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;

/** Batches of the cohort programs: dates, seats, coach and fee. */
class BatchAdminController extends Controller
{
    public function __construct(private AdminStats $stats) {}

    /** GET /admin/batches: latest start first. */
    public function index(): JsonResponse
    {
        $batches = Batch::with('program', 'coach')->orderByDesc('start_date')->orderByDesc('id')->get();

        return response()->json(['data' => $batches->map(fn (Batch $b) => $this->stats->batchRow($b))->all()]);
    }

    /** POST /admin/batches */
    public function store(BatchRequest $request): JsonResponse
    {
        $batch = Batch::create($this->columns($request));

        return response()->json(['data' => $this->stats->batchRow($batch->load('program', 'coach'))], 201);
    }

    /** PATCH /admin/batches/{id}. Seats can never go below the students already in it. */
    public function update(BatchRequest $request, int $id): JsonResponse
    {
        $batch = Batch::findOrFail($id);
        $cols = $this->columns($request);
        $taken = $batch->enrollments()->whereIn('status', ['pending', 'active', 'completed'])->count();
        if (isset($cols['seats']) && $cols['seats'] < $taken) {
            return response()->json(['message' => "This batch already has {$taken} students. Seats can't be fewer.", 'errors' => ['seats' => ["At least {$taken} seats."]]], 422);
        }
        $batch->update($cols);

        return response()->json(['data' => $this->stats->batchRow($batch->fresh(['program', 'coach']))]);
    }

    /** DELETE /admin/batches/{id}: only an empty batch, so no student, class or payment is lost. */
    public function destroy(int $id): Response|JsonResponse
    {
        $batch = Batch::findOrFail($id);
        $students = $batch->enrollments()->count();
        if ($students > 0) {
            return response()->json(['message' => "{$batch->name} has {$students} students. Move or remove them first."], 422);
        }
        $batch->delete();

        return response()->noContent();
    }

    /** @return array<string, mixed> */
    private function columns(BatchRequest $request): array
    {
        $d = $request->validated();
        $out = [];
        if (array_key_exists('name', $d)) {
            $out['name'] = $d['name'];
        }
        if (array_key_exists('programTitle', $d)) {
            $out['program_id'] = $request->program()->id;
        }
        if (array_key_exists('coachName', $d)) {
            $out['coach_id'] = $request->coach()->id;
        }
        // Dates are calendar days in India.
        foreach (['startDate' => 'start_date', 'endDate' => 'end_date'] as $in => $col) {
            if (array_key_exists($in, $d)) {
                $out[$col] = Carbon::parse($d[$in])->timezone('Asia/Kolkata')->toDateString();
            }
        }
        foreach (['seats', 'price', 'status'] as $k) {
            if (array_key_exists($k, $d)) {
                $out[$k] = $d[$k];
            }
        }

        return $out;
    }
}
