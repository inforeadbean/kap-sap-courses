<?php

namespace App\Http\Controllers\Api\V1\Community;

use App\Http\Controllers\Controller;
use App\Models\Enrollment;
use App\Models\Follow;
use App\Models\Post;
use App\Models\User;
use App\Services\Community;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/** Members following each other: the "My network" page, search, profiles, follow and unfollow. */
class NetworkController extends Controller
{
    public function __construct(private Community $community) {}

    /**
     * GET /network: counts and the five latest of each list, plus people to follow
     * (same batch first, then same city, then the team).
     */
    public function overview(Request $request): JsonResponse
    {
        $me = $request->user();
        $following = $me->following()->where('is_active', true)->orderByPivot('created_at', 'desc')->limit(5)->get();
        $followers = $me->followers()->where('is_active', true)->orderByPivot('created_at', 'desc')->limit(5)->get();

        return response()->json(['data' => [
            'followingCount' => $me->following()->count(),
            'followersCount' => $me->followers()->count(),
            'following' => $this->community->members($following, $me),
            'followers' => $this->community->members($followers, $me),
            'suggestions' => $this->community->members($this->suggestions($me, 10), $me),
        ]]);
    }

    /** GET /network/members?q=&page=: everyone in the community, by name, city or headline. */
    public function members(Request $request): JsonResponse
    {
        $d = $request->validate(['q' => ['nullable', 'string', 'max:60'], 'page' => ['nullable', 'integer', 'min:1', 'max:500']]);
        $page = (int) ($d['page'] ?? 1);
        $q = trim((string) ($d['q'] ?? ''));
        $rows = User::where('is_active', true)
            ->where('id', '!=', $request->user()->id)
            ->when($q !== '', fn ($w) => $w->where(fn ($x) => $x->where('name', 'like', "%{$q}%")->orWhere('city', 'like', "%{$q}%")->orWhere('headline', 'like', "%{$q}%")))
            ->orderBy('name')
            ->skip(($page - 1) * Community::PAGE)
            ->take(Community::PAGE + 1)
            ->get();

        return response()->json(['data' => [
            'items' => $this->community->members($rows->take(Community::PAGE), $request->user()),
            'nextPage' => $rows->count() > Community::PAGE ? $page + 1 : null,
        ]]);
    }

    /** GET /network/followers and /network/following: the full lists, newest first. */
    public function followers(Request $request): JsonResponse
    {
        return $this->list($request, 'followers');
    }

    public function following(Request $request): JsonResponse
    {
        return $this->list($request, 'following');
    }

    /** POST /network/follow/{id} (safe to repeat) */
    public function follow(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        abort_if($id === $me->id, 422, 'You cannot follow yourself.');
        User::where('is_active', true)->findOrFail($id);
        Follow::firstOrCreate(['follower_id' => $me->id, 'following_id' => $id]);

        return response()->json(['data' => ['isFollowing' => true, 'followers' => Follow::where('following_id', $id)->count()]]);
    }

    /** DELETE /network/follow/{id} (safe to repeat) */
    public function unfollow(Request $request, int $id): JsonResponse
    {
        Follow::where('follower_id', $request->user()->id)->where('following_id', $id)->delete();

        return response()->json(['data' => ['isFollowing' => false, 'followers' => Follow::where('following_id', $id)->count()]]);
    }

    /** GET /network/members/{id}: a member's profile with their latest posts. Contact details stay private. */
    public function show(Request $request, int $id): JsonResponse
    {
        $me = $request->user();
        $user = User::where('is_active', true)->findOrFail($id);
        $posts = $this->community->feed('feed', null, $me, $user->id)->limit(10)->get();

        return response()->json(['data' => $this->community->members(collect([$user]), $me)[0] + [
            'bio' => $user->bio,
            'followingCount' => Follow::where('follower_id', $user->id)->count(),
            'postsCount' => Post::where('user_id', $user->id)->where('is_hidden', false)->count(),
            'joinedAt' => $user->created_at->toIso8601String(),
            'posts' => $this->community->posts($posts, $me),
        ]]);
    }

    /** PUT /my/profile { headline?, city?, bio?, avatar?: file } */
    public function updateProfile(Request $request): JsonResponse
    {
        $me = $request->user();
        $d = $request->validate([
            'headline' => ['sometimes', 'nullable', 'string', 'max:120'],
            'city' => ['sometimes', 'nullable', 'string', 'max:60'],
            'bio' => ['sometimes', 'nullable', 'string', 'max:600'],
            'avatar' => ['sometimes', 'nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
        ]);
        $cols = array_intersect_key($d, array_flip(['headline', 'city', 'bio']));
        if ($request->hasFile('avatar')) {
            if ($me->avatar && ! str_starts_with($me->avatar, 'http') && ! str_starts_with($me->avatar, '/')) {
                Storage::disk('public')->delete($me->avatar);
            }
            $cols['avatar'] = $request->file('avatar')->store('avatars', 'public');
        }
        $me->update(array_map(fn ($v) => is_string($v) ? (trim($v) ?: null) : $v, $cols));

        return response()->json(['data' => $this->community->members(collect([$me->fresh()]), $me)[0] + ['bio' => $me->fresh()->bio]]);
    }

    private function list(Request $request, string $which): JsonResponse
    {
        $page = max(1, (int) ($request->validate(['page' => ['nullable', 'integer', 'min:1', 'max:500']])['page'] ?? 1));
        $rows = $request->user()->{$which}()->where('is_active', true)->orderByPivot('created_at', 'desc')
            ->skip(($page - 1) * Community::PAGE)->take(Community::PAGE + 1)->get();

        return response()->json(['data' => [
            'items' => $this->community->members($rows->take(Community::PAGE), $request->user()),
            'nextPage' => $rows->count() > Community::PAGE ? $page + 1 : null,
        ]]);
    }

    /** @return \Illuminate\Support\Collection<int, User> */
    private function suggestions(User $me, int $n)
    {
        $skip = Follow::where('follower_id', $me->id)->pluck('following_id')->push($me->id);
        $batchIds = Enrollment::where('user_id', $me->id)->pluck('batch_id');
        $classmates = Enrollment::whereIn('batch_id', $batchIds)->pluck('user_id');

        $base = fn () => User::where('is_active', true)->whereNotIn('id', $skip);
        $out = $base()->whereIn('id', $classmates)->limit($n)->get();
        if ($out->count() < $n && $me->city) {
            $out = $out->merge($base()->where('city', $me->city)->whereNotIn('id', $out->pluck('id'))->limit($n - $out->count())->get());
        }
        if ($out->count() < $n) {
            $out = $out->merge($base()->whereIn('role', \App\Enums\Role::team())->whereNotIn('id', $out->pluck('id'))->limit($n - $out->count())->get());
        }
        if ($out->count() < $n) {
            $out = $out->merge($base()->whereNotIn('id', $out->pluck('id'))->latest()->limit($n - $out->count())->get());
        }

        return $out->values();
    }
}
