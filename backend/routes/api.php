<?php

use App\Http\Controllers\Api\V1\AccountController;
use App\Http\Controllers\Api\V1\AppDownloadController;
use App\Http\Controllers\Api\V1\Admin\AnalyticsController;
use App\Http\Controllers\Api\V1\Admin\AnnouncementAdminController;
use App\Http\Controllers\Api\V1\Admin\BatchAdminController;
use App\Http\Controllers\Api\V1\Admin\CourseAdminController;
use App\Http\Controllers\Api\V1\Admin\CourseRequestAdminController;
use App\Http\Controllers\Api\V1\Admin\DoubtAdminController;
use App\Http\Controllers\Api\V1\Admin\LeadAdminController;
use App\Http\Controllers\Api\V1\Admin\LessonAdminController;
use App\Http\Controllers\Api\V1\Admin\PaymentAdminController;
use App\Http\Controllers\Api\V1\Admin\SessionAdminController;
use App\Http\Controllers\Api\V1\Admin\StudentAdminController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CertificateController;
use App\Http\Controllers\Api\V1\Community\ChatController;
use App\Http\Controllers\Api\V1\Community\CoachController;
use App\Http\Controllers\Api\V1\Community\CommentController;
use App\Http\Controllers\Api\V1\Community\EventController;
use App\Http\Controllers\Api\V1\Community\ShortsController;
use App\Http\Controllers\Api\V1\Community\FeedController;
use App\Http\Controllers\Api\V1\Community\NetworkController;
use App\Http\Controllers\Api\V1\Community\ReferralController;
use App\Http\Controllers\Api\V1\LeadController;
use App\Http\Controllers\Api\V1\LessonController;
use App\Http\Controllers\Api\V1\StudentController;
use App\Http\Controllers\Api\V1\MyController;
use App\Http\Controllers\Api\V1\HomeController;
use App\Http\Controllers\Api\V1\NoticeController;
use App\Http\Controllers\Api\V1\ProfileController;
use App\Http\Controllers\Api\V1\ProgramController;
use App\Http\Controllers\Api\V1\SessionController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    // Public
    Route::post('leads', [LeadController::class, 'store'])->middleware('throttle:leads');
    Route::get('programs', [ProgramController::class, 'index']);
    Route::get('programs/{slug}', [ProgramController::class, 'show']);
    Route::get('certificates/{code}', [CertificateController::class, 'verify'])->middleware('throttle:60,1');
    // The Android app file, shared from the website until it is on the Play Store.
    Route::get('app/info', [AppDownloadController::class, 'info'])->middleware('throttle:60,1');
    Route::get('app/android', [AppDownloadController::class, 'android'])->middleware('throttle:20,1');
    Route::get('avatars/{file}', [ProfileController::class, 'show'])->where('file', '[A-Za-z0-9]{20,64}\\.(jpg|jpeg|png|webp)')->name('avatars.show');

    // The video bytes. Authority comes from the signature, which is only issued by /lessons/{id}/stream.
    Route::get('lessons/{id}/video', [LessonController::class, 'video'])->whereNumber('id')->middleware('signed')->name('lessons.video');
    Route::get('shorts/{id}/video', [ShortsController::class, 'video'])->whereNumber('id')->middleware(['feature:community', 'signed'])->name('shorts.video');

    Route::prefix('auth')->group(function () {
        Route::post('otp/request', [AuthController::class, 'requestOtp'])->middleware('throttle:otp-request');
        Route::post('otp/verify', [AuthController::class, 'verifyOtp'])->middleware('throttle:otp-verify');
        Route::post('register/otp', [AuthController::class, 'registerOtp'])->middleware('throttle:otp-request');
        Route::post('register/verify', [AuthController::class, 'registerVerify'])->middleware('throttle:otp-verify');
        Route::post('google', [AuthController::class, 'google'])->middleware('throttle:google-login');
        Route::post('password/login',[AuthController::class, 'passwordLogin'])->middleware('throttle:password-login');
        Route::post('admin/login',[AuthController::class, 'adminLogin'])->middleware('throttle:admin-login');

        Route::post('logout', [AuthController::class, 'logout'])->middleware('auth:sanctum');
    });

    // Signed in (and the account still switched on)
    Route::middleware(['auth:sanctum', 'active'])->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::put('my/details', [ProfileController::class, 'update']);
        Route::post('my/photo', [ProfileController::class, 'photo'])->middleware('throttle:20,1');
        Route::delete('my/photo', [ProfileController::class, 'removePhoto']);
        Route::delete('my/account', [AccountController::class, 'destroy'])->middleware('throttle:5,1');

        Route::get('my/enrollments', [MyController::class, 'enrollments']);
        Route::get('my/schedule', [MyController::class, 'schedule']);
        Route::get('sessions/{id}', [SessionController::class, 'show'])->whereNumber('id');
        Route::post('sessions/{id}/join', [SessionController::class, 'join'])->whereNumber('id')->middleware('throttle:30,1');

        Route::get('my/payments', [StudentController::class, 'payments']);
        // The bell: announcements and this person's own notices, and the phones that get them as push
        Route::get('my/announcements', [NoticeController::class, 'index']);
        Route::get('my/notices/unread', [NoticeController::class, 'unread']);
        Route::post('my/notices/seen', [NoticeController::class, 'seen']);
        Route::post('my/push-token', [NoticeController::class, 'addPhone'])->middleware('throttle:30,1');
        Route::delete('my/push-token', [NoticeController::class, 'removePhone']);
        Route::get('my/assignments', [StudentController::class, 'assignments']);
        Route::post('assignments/{id}/submissions', [StudentController::class, 'submit'])->whereNumber('id');
        Route::get('my/doubts', [StudentController::class, 'doubts']);
        Route::post('my/doubts', [StudentController::class, 'askDoubt']);
        Route::get('my/billing-profile', [StudentController::class, 'billing']);
        Route::put('my/billing-profile', [StudentController::class, 'saveBilling']);
        Route::get('my/reminder-prefs', [StudentController::class, 'prefs']);
        Route::put('my/reminder-prefs', [StudentController::class, 'savePrefs']);
        Route::get('my/courses', [StudentController::class, 'courses']);
        Route::get('my/certificates', [CertificateController::class, 'mine']);

        Route::get('lessons/{id}/stream', [LessonController::class, 'stream'])->whereNumber('id');
        Route::get('lessons/{id}/questions', [LessonController::class, 'questions'])->whereNumber('id');
        Route::post('lessons/{id}/progress', [LessonController::class, 'progress'])->whereNumber('id')->middleware('throttle:120,1');
        Route::post('lessons/{id}/complete', [LessonController::class, 'complete'])->whereNumber('id');
        Route::get('programs/{slug}/modules', [ProgramController::class, 'modules']);

        // Business community: feed, comments, polls, network, referrals, shorts, chat, AI coach. Switched off
        // (config/features.php `community`): neither the website nor the app uses it, so it answers 404.
        Route::middleware('feature:community')->group(function () {
            Route::prefix('community')->group(function () {
                Route::get('feed', [FeedController::class, 'index']);
                Route::get('topics', [FeedController::class, 'topics']);
                Route::get('posts/{id}', [FeedController::class, 'show'])->whereNumber('id');
                Route::post('posts', [FeedController::class, 'store'])->middleware('throttle:10,1');
                Route::delete('posts/{id}', [FeedController::class, 'destroy'])->whereNumber('id');
                Route::post('posts/{id}/like', [FeedController::class, 'like'])->whereNumber('id')->middleware('throttle:120,1');
                Route::delete('posts/{id}/like', [FeedController::class, 'unlike'])->whereNumber('id')->middleware('throttle:120,1');
                Route::post('posts/{id}/vote', [FeedController::class, 'vote'])->whereNumber('id')->middleware('throttle:60,1');
                Route::post('posts/{id}/report', [FeedController::class, 'report'])->whereNumber('id')->middleware('throttle:20,1');
                Route::patch('posts/{id}/moderate', [FeedController::class, 'moderate'])->whereNumber('id')->middleware('role');
                Route::get('posts/{id}/comments', [CommentController::class, 'index'])->whereNumber('id');
                Route::post('posts/{id}/comments', [CommentController::class, 'store'])->whereNumber('id')->middleware('throttle:30,1');
                Route::delete('comments/{id}', [CommentController::class, 'destroy'])->whereNumber('id');
            });
            Route::get('network', [NetworkController::class, 'overview']);
            Route::get('network/members', [NetworkController::class, 'members']);
            Route::get('network/members/{id}', [NetworkController::class, 'show'])->whereNumber('id');
            Route::get('network/followers', [NetworkController::class, 'followers']);
            Route::get('network/following', [NetworkController::class, 'following']);
            Route::post('network/follow/{id}', [NetworkController::class, 'follow'])->whereNumber('id')->middleware('throttle:60,1');
            Route::delete('network/follow/{id}', [NetworkController::class, 'unfollow'])->whereNumber('id');
            Route::put('my/profile', [NetworkController::class, 'updateProfile']);
            Route::post('my/profile', [NetworkController::class, 'updateProfile']); // multipart with a photo
            Route::get('my/referral', [ReferralController::class, 'show']);

            Route::get('shorts', [ShortsController::class, 'index']);
            Route::post('shorts/{id}/view', [ShortsController::class, 'view'])->whereNumber('id')->middleware('throttle:120,1');
            Route::post('shorts/{id}/like', [ShortsController::class, 'like'])->whereNumber('id')->middleware('throttle:120,1');
            Route::delete('shorts/{id}/like', [ShortsController::class, 'unlike'])->whereNumber('id')->middleware('throttle:120,1');
            Route::post('shorts', [ShortsController::class, 'store'])->middleware('role');
            Route::delete('shorts/{id}', [ShortsController::class, 'destroy'])->whereNumber('id')->middleware('role');

            Route::get('chat', [ChatController::class, 'index']);
            Route::get('chat/unread', [ChatController::class, 'unread']);
            Route::get('chat/{userId}', [ChatController::class, 'show'])->whereNumber('userId');
            Route::post('chat/{userId}', [ChatController::class, 'store'])->whereNumber('userId')->middleware('throttle:30,1');

            Route::get('coach', [CoachController::class, 'index']);
            Route::post('coach', [CoachController::class, 'store'])->middleware('throttle:10,1');
            Route::delete('coach', [CoachController::class, 'destroy']);
        });

        Route::get('home', [HomeController::class, 'index']);
        Route::get('home/courses/{slug}', [HomeController::class, 'show']);
        // Ask our team to open a locked course. /buy is what app builds up to 1.0.0 (2) call; it does the same.
        Route::post('home/courses/{slug}/request', [HomeController::class, 'requestAccess'])->middleware('throttle:10,1');
        Route::post('home/courses/{slug}/buy', [HomeController::class, 'requestAccess'])->middleware('throttle:10,1');

        Route::get('events', [EventController::class, 'index']);
        Route::get('events/{id}', [EventController::class, 'show'])->whereNumber('id');
        Route::post('events/{id}/interest', [EventController::class, 'interest'])->whereNumber('id');
        Route::delete('events/{id}/interest', [EventController::class, 'uninterest'])->whereNumber('id');
        Route::post('events', [EventController::class, 'store'])->middleware('role');
        Route::delete('events/{id}', [EventController::class, 'destroy'])->whereNumber('id')->middleware('role');

        // Admin console. `role` = any team member (coach, admin, super admin); money and edits need admin.
        Route::prefix('admin')->middleware('role')->group(function () {
            Route::get('overview', [AnalyticsController::class, 'overview']);
            Route::get('analytics/learning', [AnalyticsController::class, 'learning']);
            Route::get('coaches', [AnalyticsController::class, 'coaches']);
            Route::get('doubts', [AnalyticsController::class, 'doubts']);
            Route::get('sessions', [AnalyticsController::class, 'sessions']);
            // Live classes on Zoom: coaches schedule their own classes too, so these sit in the team group.
            Route::post('sessions', [SessionAdminController::class, 'store']);
            Route::patch('sessions/{id}', [SessionAdminController::class, 'update'])->whereNumber('id');
            Route::delete('sessions/{id}', [SessionAdminController::class, 'destroy'])->whereNumber('id');
            Route::post('sessions/{id}/start', [SessionAdminController::class, 'start'])->whereNumber('id');
            Route::get('community/reports', [FeedController::class, 'reports'])->middleware('feature:community');
            // The coach records the final test result (certificate step while homework is on).
            Route::post('enrollments/{id}/final-passed', [CertificateController::class, 'markFinalPassed'])->whereNumber('id');
            Route::get('leads', [LeadAdminController::class, 'index']);
            Route::get('students', [StudentAdminController::class, 'index']);
            Route::get('students/{id}', [StudentAdminController::class, 'show'])->whereNumber('id');
            Route::get('signups', [StudentAdminController::class, 'signups']);
            Route::get('batches', [BatchAdminController::class, 'index']);
            Route::get('course-requests', [CourseRequestAdminController::class, 'index']);
            Route::get('announcements', [AnnouncementAdminController::class, 'index']);
            Route::get('courses', [CourseAdminController::class, 'index']);
            Route::get('courses/{slug}', [CourseAdminController::class, 'show']);
            Route::get('programs/{slug}/modules', [ProgramController::class, 'modules']);
            Route::post('doubts/{id}/answer', [DoubtAdminController::class, 'answer'])->whereNumber('id');
            Route::delete('doubts/{id}', [DoubtAdminController::class, 'destroy'])->whereNumber('id');

            Route::middleware('role:admin,super_admin')->group(function () {
                Route::get('analytics/business', [AnalyticsController::class, 'business']);

                Route::post('leads', [LeadAdminController::class, 'store']);
                Route::post('signups/{id}/enroll', [StudentAdminController::class, 'enroll'])->whereNumber('id');
                Route::patch('leads/{id}', [LeadAdminController::class, 'update'])->whereNumber('id');
                Route::delete('leads/{id}', [LeadAdminController::class, 'destroy'])->whereNumber('id');

                Route::post('students', [StudentAdminController::class, 'store']);
                Route::patch('students/{id}', [StudentAdminController::class, 'update'])->whereNumber('id');
                Route::delete('students/{id}', [StudentAdminController::class, 'destroy'])->whereNumber('id');

                Route::post('batches', [BatchAdminController::class, 'store']);
                Route::patch('batches/{id}', [BatchAdminController::class, 'update'])->whereNumber('id');
                Route::delete('batches/{id}', [BatchAdminController::class, 'destroy'])->whereNumber('id');

                Route::patch('course-requests/{id}', [CourseRequestAdminController::class, 'update'])->whereNumber('id');
                Route::post('announcements', [AnnouncementAdminController::class, 'store'])->middleware('throttle:20,1');
                Route::delete('announcements/{id}', [AnnouncementAdminController::class, 'destroy'])->whereNumber('id');
                Route::post('courses', [CourseAdminController::class, 'store']);
                Route::patch('courses/{slug}', [CourseAdminController::class, 'update']);
                Route::delete('courses/{slug}', [CourseAdminController::class, 'destroy']);

                // Course content: lessons and their videos (uploaded in pieces, see LessonAdminController).
                Route::post('uploads', [LessonAdminController::class, 'start'])->middleware('throttle:30,1');
                Route::put('uploads/{id}', [LessonAdminController::class, 'chunk'])->where('id', '[A-Za-z0-9]{32}');
                Route::post('uploads/{id}/finish', [LessonAdminController::class, 'finish'])->where('id', '[A-Za-z0-9]{32}');
                Route::delete('uploads/{id}', [LessonAdminController::class, 'cancel'])->where('id', '[A-Za-z0-9]{32}');
                Route::patch('lessons/{id}', [LessonAdminController::class, 'update'])->whereNumber('id');
                Route::delete('lessons/{id}', [LessonAdminController::class, 'destroy'])->whereNumber('id');

                Route::get('payments', [PaymentAdminController::class, 'index']);
                Route::post('payments', [PaymentAdminController::class, 'store']);
                Route::patch('payments/{id}', [PaymentAdminController::class, 'update'])->whereNumber('id');
                Route::delete('payments/{id}', [PaymentAdminController::class, 'destroy'])->whereNumber('id')->middleware('role:super_admin');
            });
        });
    });
});
