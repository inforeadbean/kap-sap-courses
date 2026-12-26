<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Doubt;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** Admin → Doubts: the teaching team answers students' questions (Ask a question in the portal). */
class DoubtAdminController extends Controller
{
    /** POST /admin/doubts/{id}/answer {body}: saves (or replaces) the answer the student sees. */
    public function answer(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['body' => ['required', 'string', 'min:2', 'max:4000']]);
        $doubt = Doubt::with('user', 'answerer')->findOrFail($id);
        $first = ! $doubt->answered_at; // editing an answer later stays quiet
        $doubt->update(['answer_body' => trim($data['body']), 'answered_by' => $request->user()->id, 'answered_at' => now()]);
        if ($first) {
            app(\App\Services\Notices::class)->questionAnswered($doubt);
        }

        return response()->json(['data' => $doubt->fresh(['user', 'answerer'])->toStudentArray()]);
    }

    /** DELETE /admin/doubts/{id} */
    public function destroy(int $id): Response
    {
        Doubt::findOrFail($id)->delete();

        return response()->noContent();
    }
}
