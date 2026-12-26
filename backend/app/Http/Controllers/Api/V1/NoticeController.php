<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\Enrollment;
use App\Models\PushToken;
use App\Models\User;
use App\Models\UserNotice;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/** The bell: the team's announcements and the notices for this person, how many are new, and the phones to push to. */
class NoticeController extends Controller
{
    /** Keeps the ids of personal notices apart from announcement ids in the one list both apps show. */
    private const PERSONAL = 1_000_000_000;

    /** GET /my/announcements: pinned first, then the newest. */
    public function index(Request $request): JsonResponse
    {
        $me = $request->user();
        $row = fn ($n, int $id, bool $pinned, ?string $link) => [
            'id' => $id, 'title' => $n->title, 'body' => $n->body, 'createdAt' => $n->created_at->toIso8601String(), 'pinned' => $pinned, 'link' => $link,
        ];
        $rows = $this->announcements($me)->orderByDesc('pinned')->latest()->limit(50)->get()->map(fn ($a) => $row($a, $a->id, $a->pinned, null))
            ->concat(UserNotice::where('user_id', $me->id)->latest()->latest('id')->limit(50)->get()->map(fn ($n) => $row($n, self::PERSONAL + $n->id, false, $n->link)))
            ->sortBy([['pinned', 'desc'], ['createdAt', 'desc']])->take(60)->values();

        return response()->json(['data' => $rows]);
    }

    /** GET /my/notices/unread → {count}: since the bell was last opened (or the account was made). */
    public function unread(Request $request): JsonResponse
    {
        $me = $request->user();
        $since = $me->notices_seen_at ?? $me->created_at;

        return response()->json(['data' => ['count' => $this->announcements($me)->where('created_at', '>', $since)->count()
            + UserNotice::where('user_id', $me->id)->where('created_at', '>', $since)->count()]]);
    }

    /** POST /my/notices/seen */
    public function seen(Request $request): JsonResponse
    {
        $request->user()->forceFill(['notices_seen_at' => now()])->save();

        return response()->json(['data' => ['count' => 0]]);
    }

    /** POST /my/push-token: this phone now belongs to the signed-in person. */
    public function addPhone(Request $request): Response
    {
        $d = $request->validate(['token' => ['required', 'string', 'min:20', 'max:512'], 'platform' => ['required', Rule::in(['android', 'ios'])]]);
        PushToken::updateOrCreate(['token' => $d['token']], ['user_id' => $request->user()->id, 'platform' => $d['platform']]);

        return response()->noContent();
    }

    /** DELETE /my/push-token: signing out on this phone. */
    public function removePhone(Request $request): Response
    {
        $d = $request->validate(['token' => ['required', 'string', 'max:512']]);
        PushToken::where('token', $d['token'])->where('user_id', $request->user()->id)->delete();

        return response()->noContent();
    }

    private function announcements(User $me): Builder
    {
        $batches = Enrollment::where('user_id', $me->id)->whereIn('status', ['active', 'completed'])->select('batch_id');

        return Announcement::where(fn ($q) => $q->whereNull('batch_id')->orWhereIn('batch_id', $batches));
    }
}
