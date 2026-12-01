<?php

namespace App\Http\Controllers\Api\V1\Community;

use App\Http\Controllers\Controller;
use App\Models\PollOption;
use App\Models\PollVote;
use App\Models\Post;
use App\Models\PostLike;
use App\Models\PostReport;
use App\Services\Community;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

/** The community feed: read a tab, post, like, vote, report. The team can pin, hide and delete anything. */
class FeedController extends Controller
{
    public function __construct(private Community $community) {}

    /** GET /community/feed?tab=feed|following|trending|news|polls&topic=&author=&page= */
    public function index(Request $request): JsonResponse
    {
        $d = $request->validate([
            'tab' => ['nullable', Rule::in(Community::TABS)],
            'topic' => ['nullable', Rule::in(Post::TOPICS)],
            'author' => ['nullable', 'integer'],
            'page' => ['nullable', 'integer', 'min:1', 'max:500'],
        ]);
        $page = (int) ($d['page'] ?? 1);
        $rows = $this->community->feed($d['tab'] ?? 'feed', $d['topic'] ?? null, $request->user(), $d['author'] ?? null)
            ->skip(($page - 1) * Community::PAGE)
            ->take(Community::PAGE + 1)
            ->get();
        $more = $rows->count() > Community::PAGE;

        return response()->json(['data' => [
            'items' => $this->community->posts($rows->take(Community::PAGE), $request->user()),
            'nextPage' => $more ? $page + 1 : null,
        ]]);
    }

    /** GET /community/topics: every topic with its number of posts. */
    public function topics(): JsonResponse
    {
        $counts = Post::where('is_hidden', false)->whereNotNull('topic')->selectRaw('topic, count(*) as n')->groupBy('topic')->pluck('n', 'topic');

        return response()->json(['data' => collect(Post::TOPICS)->map(fn ($t) => ['name' => $t, 'posts' => (int) ($counts[$t] ?? 0)])->values()]);
    }

    /** GET /community/posts/{id} */
    public function show(Request $request, int $id): JsonResponse
    {
        $post = Post::with('user', 'options')->where('is_hidden', false)->findOrFail($id);

        return response()->json(['data' => $this->community->posts(collect([$post]), $request->user())[0]]);
    }

    /**
     * POST /community/posts: { body, topic?, kind?: post|poll|news, options?: string[] (poll, 2 to 4), image?: file }.
     * News is for the team only.
     */
    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $d = $request->validate([
            'body' => ['required', 'string', 'min:2', 'max:3000'],
            'topic' => ['nullable', Rule::in(Post::TOPICS)],
            'kind' => ['nullable', Rule::in(Post::KINDS)],
            'options' => ['required_if:kind,poll', 'array', 'min:2', 'max:4'],
            'options.*' => ['required', 'string', 'min:1', 'max:80', 'distinct'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ], [
            'options.required_if' => 'A poll needs at least two choices.',
            'image.max' => 'The photo must be 5 MB or smaller.',
        ]);
        $kind = $d['kind'] ?? 'post';
        if ($kind === 'news' && ! $user->isTeam()) {
            return response()->json(['message' => 'Only the team can post news.'], 403);
        }

        $post = DB::transaction(function () use ($request, $user, $d, $kind) {
            $post = Post::create([
                'user_id' => $user->id,
                'kind' => $kind,
                'topic' => $d['topic'] ?? null,
                'body' => trim($d['body']),
                'image_path' => $request->hasFile('image') ? $request->file('image')->store('community', 'public') : null,
            ]);
            if ($kind === 'poll') {
                foreach (array_values($d['options']) as $i => $label) {
                    $post->options()->create(['label' => trim($label), 'sort' => $i]);
                }
            }

            return $post;
        });

        return response()->json(['data' => $this->community->posts(collect([$post->load('user', 'options')]), $user)[0]], 201);
    }

    /** DELETE /community/posts/{id}: the author or the team. */
    public function destroy(Request $request, int $id): Response|JsonResponse
    {
        $post = Post::findOrFail($id);
        if ($post->user_id !== $request->user()->id && ! $request->user()->isTeam()) {
            return response()->json(['message' => 'You can only delete your own posts.'], 403);
        }
        if ($post->image_path) {
            Storage::disk('public')->delete($post->image_path);
        }
        $post->delete();

        return response()->noContent();
    }

    /** POST /community/posts/{id}/like (safe to repeat) */
    public function like(Request $request, int $id): JsonResponse
    {
        $post = Post::where('is_hidden', false)->findOrFail($id);
        $like = PostLike::firstOrCreate(['post_id' => $post->id, 'user_id' => $request->user()->id]);
        if ($like->wasRecentlyCreated) {
            $post->increment('likes_count');
        }

        return response()->json(['data' => ['likes' => $post->fresh()->likes_count, 'likedByMe' => true]]);
    }

    /** DELETE /community/posts/{id}/like (safe to repeat) */
    public function unlike(Request $request, int $id): JsonResponse
    {
        $post = Post::findOrFail($id);
        if (PostLike::where('post_id', $post->id)->where('user_id', $request->user()->id)->delete()) {
            Post::where('id', $post->id)->where('likes_count', '>', 0)->decrement('likes_count');
        }

        return response()->json(['data' => ['likes' => $post->fresh()->likes_count, 'likedByMe' => false]]);
    }

    /** POST /community/posts/{id}/vote { optionId }: one vote per member; voting again moves the vote. */
    public function vote(Request $request, int $id): JsonResponse
    {
        $post = Post::where('kind', 'poll')->where('is_hidden', false)->findOrFail($id);
        $optionId = (int) $request->validate(['optionId' => ['required', 'integer']])['optionId'];
        $option = PollOption::where('post_id', $post->id)->findOrFail($optionId);
        $userId = $request->user()->id;

        DB::transaction(function () use ($post, $option, $userId) {
            $old = PollVote::where('post_id', $post->id)->where('user_id', $userId)->lockForUpdate()->first();
            if ($old?->poll_option_id === $option->id) {
                return;
            }
            if ($old) {
                PollOption::where('id', $old->poll_option_id)->where('votes_count', '>', 0)->decrement('votes_count');
                $old->update(['poll_option_id' => $option->id]);
            } else {
                PollVote::create(['post_id' => $post->id, 'poll_option_id' => $option->id, 'user_id' => $userId]);
            }
            $option->increment('votes_count');
        });

        return response()->json(['data' => $this->community->posts(collect([$post->fresh(['user', 'options'])]), $request->user())[0]]);
    }

    /** POST /community/posts/{id}/report { reason }: once per member. Three reports hide the post until the team looks. */
    public function report(Request $request, int $id): JsonResponse
    {
        $post = Post::findOrFail($id);
        $reason = $request->validate(['reason' => ['required', 'string', 'min:3', 'max:200']])['reason'];
        PostReport::firstOrCreate(['post_id' => $post->id, 'user_id' => $request->user()->id], ['reason' => $reason]);
        if ($post->reports()->count() >= 3 && ! $post->user->isTeam()) {
            $post->update(['is_hidden' => true]);
        }

        return response()->json(['data' => ['reported' => true]]);
    }

    /** PATCH /community/posts/{id}/moderate { isPinned?, isHidden? } (team only, see routes) */
    public function moderate(Request $request, int $id): JsonResponse
    {
        $post = Post::findOrFail($id);
        $d = $request->validate(['isPinned' => ['sometimes', 'boolean'], 'isHidden' => ['sometimes', 'boolean']]);
        $post->update(array_filter(['is_pinned' => $d['isPinned'] ?? null, 'is_hidden' => $d['isHidden'] ?? null], fn ($v) => $v !== null));

        return response()->json(['data' => ['id' => $post->id, 'isPinned' => $post->is_pinned, 'isHidden' => $post->is_hidden]]);
    }

    /** GET /admin/community/reports: reported posts, most reported first (team only). */
    public function reports(Request $request): JsonResponse
    {
        $posts = Post::with('user', 'options')->withCount('reports')->has('reports')->orderByDesc('reports_count')->latest()->get();
        $rows = $this->community->posts($posts, $request->user());
        foreach ($posts->values() as $i => $p) {
            $rows[$i]['reports'] = $p->reports_count;
            $rows[$i]['isHidden'] = $p->is_hidden;
            $rows[$i]['reasons'] = $p->reports()->latest()->limit(5)->pluck('reason')->all();
        }

        return response()->json(['data' => $rows]);
    }
}
