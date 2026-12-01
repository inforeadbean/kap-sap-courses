<?php

namespace App\Services;

use App\Models\Enrollment;
use App\Models\Follow;
use App\Models\PollVote;
use App\Models\Post;
use App\Models\PostLike;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;

/**
 * The business community: which posts each feed tab shows, and the JSON shapes for posts and members
 * (camelCase, shared by the web portal and the app). Per-viewer bits (liked, voted, following) are
 * looked up for the whole page at once.
 */
class Community
{
    public const PAGE = 20;

    public const TABS = ['feed', 'following', 'trending', 'news', 'polls'];

    /** Posts for a feed tab, newest first (trending: most liked and discussed in the last 14 days). */
    public function feed(string $tab, ?string $topic, User $viewer, ?int $authorId = null): Builder
    {
        $q = Post::query()->where('is_hidden', false)->with(['user', 'options']);

        if ($topic) {
            $q->where('topic', $topic);
        }
        if ($authorId) {
            $q->where('user_id', $authorId);
        }

        return match ($tab) {
            'following' => $q->whereIn('user_id', Follow::where('follower_id', $viewer->id)->pluck('following_id')->push($viewer->id))->latest()->latest('id'),
            'trending' => $q->where('created_at', '>=', now()->subDays(14))->orderByRaw('(likes_count * 2 + comments_count * 3) desc')->latest(),
            'news' => $q->where('kind', 'news')->latest()->latest('id'),
            'polls' => $q->where('kind', 'poll')->latest()->latest('id'),
            default => $q->orderByDesc('is_pinned')->latest()->latest('id'),
        };
    }

    /**
     * @param  Collection<int, Post>  $posts
     * @return list<array<string, mixed>>
     */
    public function posts(Collection $posts, User $viewer): array
    {
        $ids = $posts->pluck('id');
        $liked = PostLike::where('user_id', $viewer->id)->whereIn('post_id', $ids)->pluck('post_id')->flip();
        $votes = PollVote::where('user_id', $viewer->id)->whereIn('post_id', $ids)->pluck('poll_option_id', 'post_id');
        $following = $this->followingIds($viewer, $posts->pluck('user_id'));

        return $posts->map(fn (Post $p) => $this->post($p, $viewer, isset($liked[$p->id]), $votes[$p->id] ?? null, $following))->values()->all();
    }

    /** @param  array<int, true>  $following */
    public function post(Post $p, User $viewer, bool $liked, ?int $myVote, array $following): array
    {
        $poll = null;
        if ($p->kind === 'poll') {
            $total = (int) $p->options->sum('votes_count');
            $poll = [
                'options' => $p->options->map(fn ($o) => [
                    'id' => $o->id,
                    'label' => $o->label,
                    'votes' => $o->votes_count,
                    'pct' => $total ? (int) round($o->votes_count / $total * 100) : 0,
                ])->values()->all(),
                'totalVotes' => $total,
                'myVoteId' => $myVote,
            ];
        }

        return [
            'id' => $p->id,
            'kind' => $p->kind,
            'topic' => $p->topic,
            'body' => $p->body,
            'imageUrl' => $this->url($p->image_path),
            'createdAt' => $p->created_at->toIso8601String(),
            'isPinned' => $p->is_pinned,
            'author' => $this->author($p->user, $viewer, $following),
            'likes' => $p->likes_count,
            'comments' => $p->comments_count,
            'likedByMe' => $liked,
            'canDelete' => $p->user_id === $viewer->id || $viewer->isTeam(),
            'poll' => $poll,
        ];
    }

    /** @param  array<int, true>  $following */
    public function author(User $u, User $viewer, array $following): array
    {
        return [
            'id' => $u->id,
            'name' => $u->name,
            'headline' => $u->headline ?? ($u->isTeam() ? ($u->title ?? 'Kitchen Auto Pilot team') : null),
            'city' => $u->city,
            'avatarUrl' => $this->url($u->avatar),
            'isTeam' => $u->isTeam(),
            'isMe' => $u->id === $viewer->id,
            'isFollowing' => isset($following[$u->id]),
        ];
    }

    /**
     * A member card for the network pages.
     *
     * @param  array<int, true>  $following
     * @param  array<int, int>  $followerCounts
     * @param  array<int, string>  $batchNames
     */
    public function member(User $u, User $viewer, array $following, array $followerCounts = [], array $batchNames = []): array
    {
        return $this->author($u, $viewer, $following) + [
            'followers' => $followerCounts[$u->id] ?? 0,
            'batchName' => $batchNames[$u->id] ?? null,
        ];
    }

    /**
     * Member cards for many users with follower counts and batch names in two queries.
     *
     * @param  Collection<int, User>  $users
     * @return list<array<string, mixed>>
     */
    public function members(Collection $users, User $viewer): array
    {
        $ids = $users->pluck('id');
        $following = $this->followingIds($viewer, $ids);
        $counts = Follow::whereIn('following_id', $ids)->selectRaw('following_id, count(*) as n')->groupBy('following_id')->pluck('n', 'following_id')->map(fn ($n) => (int) $n)->all();
        $batches = Enrollment::whereIn('user_id', $ids)->with('batch')->orderBy('enrolled_at')->get()->mapWithKeys(fn (Enrollment $e) => [$e->user_id => $e->batch->name])->all();

        return $users->map(fn (User $u) => $this->member($u, $viewer, $following, $counts, $batches))->values()->all();
    }

    /**
     * Which of the given users the viewer follows.
     *
     * @return array<int, true>
     */
    public function followingIds(User $viewer, Collection $userIds): array
    {
        return Follow::where('follower_id', $viewer->id)->whereIn('following_id', $userIds->unique())->pluck('following_id')->mapWithKeys(fn ($id) => [$id => true])->all();
    }

    /** Public URL of a file on the public disk, or null. */
    public function url(?string $path): ?string
    {
        if (! $path) {
            return null;
        }

        if (preg_match('#^https?://#', $path)) {
            return $path;
        }

        // /photos/... are the bundled photos in backend/public; anything else was uploaded to the public disk.
        return str_starts_with($path, '/') ? url($path) : Storage::disk('public')->url($path);
    }
}
