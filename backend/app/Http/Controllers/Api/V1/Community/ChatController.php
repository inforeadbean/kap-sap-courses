<?php

namespace App\Http\Controllers\Api\V1\Community;

use App\Http\Controllers\Controller;
use App\Models\ChatMessage;
use App\Models\Conversation;
use App\Models\Follow;
use App\Models\User;
use App\Services\Community;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * One-to-one chat between members. To keep strangers from spamming, you can message someone only if one of
 * you follows the other, or one of you is on the team. The apps refresh by asking again (no websockets yet).
 */
class ChatController extends Controller
{
    public function __construct(private Community $community) {}

    /** GET /chat: my conversations, latest first, with the last message and how many are unread. */
    public function index(Request $request): JsonResponse
    {
        $me = $request->user();
        $convs = Conversation::where(fn ($q) => $q->where('user_a_id', $me->id)->orWhere('user_b_id', $me->id))
            ->whereNotNull('last_message_at')->orderByDesc('last_message_at')->limit(100)->get();
        $others = User::whereIn('id', $convs->map(fn ($c) => $c->otherId($me->id)))->get()->keyBy('id');
        $following = $this->community->followingIds($me, $others->keys());
        $last = ChatMessage::whereIn('id', ChatMessage::selectRaw('max(id)')->whereIn('conversation_id', $convs->pluck('id'))->groupBy('conversation_id'))->get()->keyBy('conversation_id');
        $unread = ChatMessage::whereIn('conversation_id', $convs->pluck('id'))->where('user_id', '!=', $me->id)->whereNull('read_at')
            ->selectRaw('conversation_id, count(*) as n')->groupBy('conversation_id')->pluck('n', 'conversation_id');

        $rows = $convs->filter(fn ($c) => $others->has($c->otherId($me->id)))->map(fn (Conversation $c) => [
            'with' => $this->community->author($others[$c->otherId($me->id)], $me, $following),
            'lastMessage' => $last->has($c->id) ? ['body' => $last[$c->id]->body, 'fromMe' => $last[$c->id]->user_id === $me->id, 'at' => $last[$c->id]->created_at->toIso8601String()] : null,
            'unread' => (int) ($unread[$c->id] ?? 0),
        ])->values();

        return response()->json(['data' => ['items' => $rows, 'unreadTotal' => (int) $unread->sum()]]);
    }

    /** GET /chat/{userId}?before=: messages with one member, newest 50 (older with before=<id>). Marks theirs read. */
    public function show(Request $request, int $userId): JsonResponse
    {
        $me = $request->user();
        $other = User::where('is_active', true)->findOrFail($userId);
        $before = (int) ($request->validate(['before' => ['nullable', 'integer']])['before'] ?? 0);
        $conv = Conversation::where('user_a_id', min($me->id, $other->id))->where('user_b_id', max($me->id, $other->id))->first();

        $messages = collect();
        if ($conv) {
            $messages = $conv->messages()->when($before, fn ($q) => $q->where('id', '<', $before))->orderByDesc('id')->limit(50)->get()->reverse()->values();
            $conv->messages()->where('user_id', $other->id)->whereNull('read_at')->update(['read_at' => now()]);
        }

        return response()->json(['data' => [
            'with' => $this->community->author($other, $me, $this->community->followingIds($me, collect([$other->id]))),
            'canMessage' => $this->allowed($me, $other),
            'items' => $messages->map(fn (ChatMessage $m) => $this->row($m, $me))->all(),
            'olderBefore' => $messages->count() === 50 ? $messages->first()->id : null,
        ]]);
    }

    /** POST /chat/{userId} { body } */
    public function store(Request $request, int $userId): JsonResponse
    {
        $me = $request->user();
        abort_if($userId === $me->id, 422, 'You cannot message yourself.');
        $other = User::where('is_active', true)->findOrFail($userId);
        if (! $this->allowed($me, $other)) {
            return response()->json(['message' => 'Follow this member first, or wait for them to follow you, to send a message.'], 403);
        }
        $body = trim($request->validate(['body' => ['required', 'string', 'min:1', 'max:2000']])['body']);

        $msg = DB::transaction(function () use ($me, $other, $body) {
            $conv = Conversation::between($me->id, $other->id);
            $m = $conv->messages()->create(['user_id' => $me->id, 'body' => $body]);
            $conv->update(['last_message_at' => $m->created_at]);

            return $m;
        });

        return response()->json(['data' => $this->row($msg, $me)], 201);
    }

    /** GET /chat/unread: the badge number. */
    public function unread(Request $request): JsonResponse
    {
        $me = $request->user();
        $ids = Conversation::where('user_a_id', $me->id)->orWhere('user_b_id', $me->id)->pluck('id');

        return response()->json(['data' => ['unread' => ChatMessage::whereIn('conversation_id', $ids)->where('user_id', '!=', $me->id)->whereNull('read_at')->count()]]);
    }

    private function allowed(User $me, User $other): bool
    {
        if ($me->isTeam() || $other->isTeam()) {
            return true;
        }

        return Follow::where(fn ($q) => $q->where('follower_id', $me->id)->where('following_id', $other->id))
            ->orWhere(fn ($q) => $q->where('follower_id', $other->id)->where('following_id', $me->id))
            ->exists();
    }

    private function row(ChatMessage $m, User $me): array
    {
        return ['id' => $m->id, 'body' => $m->body, 'fromMe' => $m->user_id === $me->id, 'at' => $m->created_at->toIso8601String(), 'read' => (bool) $m->read_at];
    }
}
