<?php

namespace App\Http\Controllers\Api\V1\Community;

use App\Http\Controllers\Controller;
use App\Models\Referral;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * "Refer and earn": the member's code and link, and the people who joined with it. What a referral earns
 * (a free course, a fee discount) is decided by the client, so it comes from config('community.referral_reward').
 */
class ReferralController extends Controller
{
    /** GET /my/referral */
    public function show(Request $request): JsonResponse
    {
        $me = $request->user();
        $code = $me->referralCode();
        $rows = Referral::where('referrer_id', $me->id)->with('referred')->latest()->get();
        $base = rtrim((string) config('community.web_url'), '/');

        return response()->json(['data' => [
            'code' => $code,
            'link' => "{$base}/register?ref={$code}",
            'reward' => config('community.referral_reward'),
            'joined' => $rows->count(),
            'enrolled' => $rows->where('status', 'enrolled')->count(),
            'people' => $rows->map(fn (Referral $r) => [
                'name' => $r->referred?->name ?? 'Member',
                'status' => $r->status,
                'joinedAt' => $r->created_at->toIso8601String(),
                'enrolledAt' => $r->enrolled_at?->toIso8601String(),
            ])->values(),
        ]]);
    }
}
