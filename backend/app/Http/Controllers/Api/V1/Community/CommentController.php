<?php

namespace App\Http\Controllers\Api\V1\Community;

use App\Http\Controllers\Controller;
use App\Models\Post;
use App\Models\PostComment;
use App\Services\Community;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/** Comments under a community post, oldest first like a conversation. */
class CommentController extends Controller
{
    public function __construct(private Community $community) {}

    /** GET /community/posts/{id}/comments */
    public function index(Request $request, int $id): JsonResponse
    {
        $post = Post::where('is_hidden', false)->findOrFail($id);
        $comments = $post->comments()->with('user')->oldest()->oldest('id')->limit(200)->get();
        $following = $this->community->followingIds($request->user(), $comments->pluck('user_id'));

        return response()->json(['data' => $comments->map(fn (PostComment $c) => $this->row($c, $request, $following))->values()]);
    }

    /** POST /community/posts/{id}/comments { body } */
    public function store(Request $request, int $id): JsonResponse
    {
        $post = Post::where('is_hidden', false)->findOrFail($id);
        $body = $request->validate(['body' => ['required', 'string', 'min:1', 'max:1500']])['body'];

        $comment = DB::transaction(function () use ($post, $request, $body) {
            $c = PostComment::create(['post_id' => $post->id, 'user_id' => $request->user()->id, 'body' => trim($body)]);
            $post->increment('comments_count');

            return $c;
        });

        return response()->json(['data' => $this->row($comment->load('user'), $request, [])], 201);
    }

    /** DELETE /community/comments/{id}: the writer, the post's author, or the team. */
    public function destroy(Request $request, int $id): Response|JsonResponse
    {
        $c = PostComment::with('post')->findOrFail($id);
        $me = $request->user();
        if ($c->user_id !== $me->id && $c->post->user_id !== $me->id && ! $me->isTeam()) {
            return response()->json(['message' => 'You can only delete your own comments.'], 403);
        }
        DB::transaction(function () use ($c) {
            $c->delete();
            Post::where('id', $c->post_id)->where('comments_count', '>', 0)->decrement('comments_count');
        });

        return response()->noContent();
    }

    /** @param  array<int, true>  $following */
    private function row(PostComment $c, Request $request, array $following): array
    {
        $me = $request->user();

        return [
            'id' => $c->id,
            'body' => $c->body,
            'createdAt' => $c->created_at->toIso8601String(),
            'author' => $this->community->author($c->user, $me, $following),
            'canDelete' => $c->user_id === $me->id || $me->isTeam(),
        ];
    }
}
