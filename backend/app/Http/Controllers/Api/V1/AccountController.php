<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Certificate;
use App\Models\CourseRequest;
use App\Models\Doubt;
use App\Models\Enrollment;
use App\Models\Installment;
use App\Models\Lead;
use App\Models\LessonProgress;
use App\Models\Payment;
use App\Models\PushToken;
use App\Models\ReminderPref;
use App\Models\User;
use App\Models\UserNotice;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * "Delete my account" (Play Store and App Store rule for any app that creates accounts).
 *
 * A student with no money on record is removed completely; the database cascades take their progress,
 * questions, certificates and the rest. A student who has paid keeps an anonymous shell: the invoices and
 * enrollments stay because Indian GST law asks for invoices to be kept, but the name, number, email, sign-in,
 * photo, progress, questions and certificates are gone and the account can never sign in again.
 * Team accounts are removed by the super admin, never here.
 */
class AccountController extends Controller
{
    /** DELETE /my/account {confirm: true} */
    public function destroy(Request $request): Response|JsonResponse
    {
        /** @var User $me */
        $me = $request->user();
        $request->validate(['confirm' => ['accepted']], ['confirm.accepted' => 'Confirm that you want to delete your account.']);

        if ($me->isTeam()) {
            return response()->json(['message' => 'Team accounts are removed by the super admin.'], 403);
        }

        DB::transaction(function () use ($me) {
            // Sales leads carry the same name and number, so they go too.
            if ($me->phone) {
                Lead::where('phone', $me->phone)->delete();
            }
            if ($me->email) {
                Lead::where('email', $me->email)->delete();
            }

            $avatar = $me->avatar;
            $me->tokens()->delete();

            if ($this->hasMoney($me)) {
                LessonProgress::where('user_id', $me->id)->delete();
                Doubt::where('user_id', $me->id)->delete();
                Certificate::where('user_id', $me->id)->delete();
                CourseRequest::where('user_id', $me->id)->delete();
                ReminderPref::where('user_id', $me->id)->delete();
                UserNotice::where('user_id', $me->id)->delete();
                PushToken::where('user_id', $me->id)->delete();
                $me->forceFill([
                    'name' => 'Deleted account',
                    'email' => null,
                    'phone' => null,
                    'username' => null,
                    'password' => null,
                    'email_verified_at' => null,
                    'phone_verified_at' => null,
                    'avatar' => null,
                    'title' => null,
                    'headline' => null,
                    'city' => null,
                    'state' => null,
                    'bio' => null,
                    'remember_token' => null,
                    'is_active' => false,
                ])->save();
            } else {
                $me->delete();
            }

            if ($avatar && str_starts_with($avatar, 'avatars/')) {
                Storage::disk('public')->delete($avatar);
            }
        });

        return response()->noContent();
    }

    private function hasMoney(User $me): bool
    {
        return Payment::where('user_id', $me->id)->exists()
            || Installment::whereIn('enrollment_id', Enrollment::where('user_id', $me->id)->pluck('id'))->whereNotNull('paid_at')->exists();
    }
}
