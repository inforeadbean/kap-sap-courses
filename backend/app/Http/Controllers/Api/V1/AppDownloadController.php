<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

/**
 * The Android app, shared as an APK file until it is on the Play Store.
 *
 * The file lives on the private local disk (storage/app/private/app/kitchen-auto-pilot.apk), so a new version is
 * just a new upload of that file: no web rebuild. infra/deploy-kap.sh --apk <file> puts it there.
 */
class AppDownloadController extends Controller
{
    public const ANDROID_APK = 'app/kitchen-auto-pilot.apk';

    /** GET /app/info: whether the Android file is there, its size and when it was uploaded. */
    public function info(): JsonResponse
    {
        $disk = Storage::disk('local');
        $has = $disk->exists(self::ANDROID_APK);

        return response()->json(['data' => [
            'android' => [
                'available' => $has,
                'sizeBytes' => $has ? $disk->size(self::ANDROID_APK) : null,
                'updatedAt' => $has ? date(DATE_ATOM, $disk->lastModified(self::ANDROID_APK)) : null,
            ],
        ]]);
    }

    /** GET /app/android: the APK itself. */
    public function android(): Response
    {
        $disk = Storage::disk('local');
        if (! $disk->exists(self::ANDROID_APK)) {
            return response()->json(['message' => 'The Android app is not ready to download yet.'], 404);
        }

        return $disk->download(self::ANDROID_APK, 'kitchen-auto-pilot.apk', [
            'Content-Type' => 'application/vnd.android.package-archive',
            'Cache-Control' => 'no-cache',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
