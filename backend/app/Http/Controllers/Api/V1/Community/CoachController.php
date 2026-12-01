<?php

namespace App\Http\Controllers\Api\V1\Community;

use Anthropic\Core\Exceptions\APIConnectionException;
use Anthropic\Core\Exceptions\APIStatusException;
use Anthropic\Core\Exceptions\RateLimitException;
use App\Http\Controllers\Controller;
use App\Models\CoachMessage;
use App\Services\AiCoach;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;

/** The AI business coach chat: history, send a message, start over. Each member has a daily limit. */
class CoachController extends Controller
{
    /** Turns of history sent with each question (the oldest drop off). */
    private const CONTEXT_TURNS = 20;

    public function __construct(private AiCoach $coach) {}

    /** GET /coach: the last 50 turns, oldest first, and today's limit. */
    public function index(Request $request): JsonResponse
    {
        $rows = CoachMessage::where('user_id', $request->user()->id)->orderByDesc('id')->limit(50)->get()->reverse()->values();

        return response()->json(['data' => [
            'enabled' => $this->coach->enabled(),
            'usedToday' => $this->usedToday($request),
            'dailyLimit' => (int) config('services.anthropic.coach_daily_limit'),
            'items' => $rows->map(fn (CoachMessage $m) => $this->row($m))->all(),
        ]]);
    }

    /** POST /coach { message } → { question, answer } */
    public function store(Request $request): JsonResponse
    {
        $text = trim($request->validate(['message' => ['required', 'string', 'min:1', 'max:2000']])['message']);
        if (! $this->coach->enabled()) {
            return response()->json(['message' => 'The AI coach is not switched on yet. Please use "Ask a question" for now.'], 503);
        }
        $limit = (int) config('services.anthropic.coach_daily_limit');
        if ($this->usedToday($request) >= $limit) {
            return response()->json(['message' => "You have used today's {$limit} questions. The coach is back tomorrow."], 429);
        }

        $me = $request->user();
        $question = CoachMessage::create(['user_id' => $me->id, 'role' => 'user', 'content' => $text]);
        $history = CoachMessage::where('user_id', $me->id)->orderByDesc('id')->limit(self::CONTEXT_TURNS)->get()->reverse()->values();
        // The API needs the first turn to be the member's; drop a leading coach reply left by the window.
        while ($history->isNotEmpty() && $history->first()->role !== 'user') {
            $history->shift();
        }

        try {
            $reply = $this->coach->reply($history->map(fn (CoachMessage $m) => ['role' => $m->role, 'content' => $m->content])->all());
        } catch (RateLimitException $e) {
            $question->delete();

            return response()->json(['message' => 'The coach is busy right now. Please try again in a minute.'], 503);
        } catch (APIStatusException|APIConnectionException $e) {
            $question->delete();
            Log::warning('AI coach call failed', ['error' => $e->getMessage()]);

            return response()->json(['message' => 'The coach could not answer just now. Please try again.'], 502);
        }

        $answer = CoachMessage::create([
            'user_id' => $me->id,
            'role' => 'assistant',
            'content' => $reply['text'],
            'input_tokens' => $reply['inputTokens'],
            'output_tokens' => $reply['outputTokens'],
        ]);

        return response()->json(['data' => [
            'question' => $this->row($question),
            'answer' => $this->row($answer),
            'usedToday' => $this->usedToday($request),
        ]], 201);
    }

    /** DELETE /coach: start a new chat. */
    public function destroy(Request $request): Response
    {
        CoachMessage::where('user_id', $request->user()->id)->delete();

        return response()->noContent();
    }

    private function usedToday(Request $request): int
    {
        return CoachMessage::where('user_id', $request->user()->id)->where('role', 'user')
            ->where('created_at', '>=', now('Asia/Kolkata')->startOfDay()->utc())->count();
    }

    private function row(CoachMessage $m): array
    {
        return ['id' => $m->id, 'role' => $m->role, 'content' => $m->content, 'at' => $m->created_at->toIso8601String()];
    }
}
