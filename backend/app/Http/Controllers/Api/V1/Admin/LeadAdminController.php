<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\LeadRequest;
use App\Models\Lead;
use App\Services\AdminStats;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

/** Applications from the website and leads the team adds by hand. */
class LeadAdminController extends Controller
{
    public function __construct(private AdminStats $stats) {}

    /** GET /admin/leads: newest first. */
    public function index(): JsonResponse
    {
        $leads = Lead::with('assignee')->latest()->latest('id')->get();

        return response()->json(['data' => $leads->map(fn (Lead $l) => $this->stats->leadRow($l))->all()]);
    }

    /** POST /admin/leads */
    public function store(LeadRequest $request): JsonResponse
    {
        $lead = Lead::create($request->columns());

        return response()->json(['data' => $this->stats->leadRow($lead->load('assignee'))], 201);
    }

    /** PATCH /admin/leads/{id}: any of the fields, e.g. just { status }. */
    public function update(LeadRequest $request, int $id): JsonResponse
    {
        $lead = Lead::findOrFail($id);
        $lead->update($request->columns());

        return response()->json(['data' => $this->stats->leadRow($lead->fresh('assignee'))]);
    }

    /** DELETE /admin/leads/{id} */
    public function destroy(int $id): Response
    {
        Lead::findOrFail($id)->delete();

        return response()->noContent();
    }
}
