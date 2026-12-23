<?php

namespace Tests\Feature;

use App\Http\Controllers\Api\V1\AppDownloadController;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AppDownloadTest extends TestCase
{
    public function test_says_not_ready_when_there_is_no_apk(): void
    {
        Storage::fake('local');

        $this->getJson('/api/v1/app/info')
            ->assertOk()
            ->assertJsonPath('data.android.available', false)
            ->assertJsonPath('data.android.sizeBytes', null);

        $this->getJson('/api/v1/app/android')->assertNotFound();
    }

    public function test_serves_the_apk_to_anyone(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put(AppDownloadController::ANDROID_APK, str_repeat('x', 2048));

        $this->getJson('/api/v1/app/info')
            ->assertOk()
            ->assertJsonPath('data.android.available', true)
            ->assertJsonPath('data.android.sizeBytes', 2048);

        $res = $this->get('/api/v1/app/android')->assertOk();
        $this->assertSame('application/vnd.android.package-archive', $res->headers->get('Content-Type'));
        $this->assertStringContainsString('kitchen-auto-pilot.apk', (string) $res->headers->get('Content-Disposition'));
    }
}
