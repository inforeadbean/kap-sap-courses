<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Program;
use App\Models\User;
use Database\Seeders\ProgramSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Admin → Course content: lessons with real video uploads, sent in pieces. */
class LessonUploadTest extends TestCase
{
    use RefreshDatabase;

    /** Upload pieces this test left in storage/app/private/uploads (the real folder) are removed afterwards. */
    private array $partsBefore = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->partsBefore = glob(storage_path('app/private/uploads/*.part')) ?: [];
    }

    protected function tearDown(): void
    {
        foreach (array_diff(glob(storage_path('app/private/uploads/*.part')) ?: [], $this->partsBefore) as $file) {
            @unlink($file);
        }
        parent::tearDown();
    }

    private function mp4(int $size): string
    {
        $head = "\x00\x00\x00\x18ftypmp42";

        return $head.str_repeat('v', $size - strlen($head));
    }

    private function kapModule(int $index = 0)
    {
        return Program::where('slug', ProgramSeeder::KAP)->first()->modules()->orderBy('sort')->get()[$index];
    }

    /** @return array{0: string, 1: string} upload id and the bytes */
    private function begin(array $body, int $size = 2500): array
    {
        $id = $this->postJson('/api/v1/admin/uploads', $body + ['fileName' => 'Class 2.mp4', 'size' => $size, 'durationSec' => 7200])
            ->assertCreated()->assertJsonPath('data.chunkSize', 1_000_000)->json('data.uploadId');

        return [$id, $this->mp4($size)];
    }

    private function sendPiece(string $id, int $offset, string $bytes)
    {
        return $this->call('PUT', "/api/v1/admin/uploads/{$id}?offset={$offset}", [], [], [], ['CONTENT_TYPE' => 'application/octet-stream', 'HTTP_ACCEPT' => 'application/json'], $bytes);
    }

    public function test_admin_adds_a_kap_lesson_by_uploading_its_video_in_pieces(): void
    {
        Storage::fake('videos');
        $this->seed(ProgramSeeder::class);
        Sanctum::actingAs(User::factory()->team(Role::Admin)->create());
        $module = $this->kapModule();

        [$id, $bytes] = $this->begin(['moduleId' => $module->id, 'title' => 'Class 2: Hospital kitchens', 'week' => 2, 'isPreview' => false]);

        $this->sendPiece($id, 0, substr($bytes, 0, 1000))->assertOk()->assertJsonPath('data.received', 1000);
        // Sent twice (a retry): ignored.
        $this->sendPiece($id, 0, substr($bytes, 0, 1000))->assertOk()->assertJsonPath('data.received', 1000);
        // Skipped ahead: the server says where to carry on.
        $this->sendPiece($id, 2000, substr($bytes, 2000))->assertStatus(409)->assertJsonPath('received', 1000);
        // Not finished yet.
        $this->postJson("/api/v1/admin/uploads/{$id}/finish")->assertStatus(422);
        $this->sendPiece($id, 1000, substr($bytes, 1000, 1000))->assertOk();
        $this->sendPiece($id, 2000, substr($bytes, 2000))->assertOk()->assertJsonPath('data.received', 2500);

        $modules = $this->postJson("/api/v1/admin/uploads/{$id}/finish")->assertCreated()->json('data');

        $lesson = Lesson::where('title', 'Class 2: Hospital kitchens')->firstOrFail();
        $this->assertSame($module->id, $lesson->program_module_id);
        $this->assertSame(2, $lesson->week);
        $this->assertSame(7200, $lesson->duration_sec);
        $this->assertStringStartsWith('lessons/kitchen-auto-pilot-', $lesson->video_path);
        Storage::disk('videos')->assertExists($lesson->video_path);
        $this->assertSame($bytes, Storage::disk('videos')->get($lesson->video_path));
        $this->assertContains($lesson->id, collect($modules)->flatMap(fn ($m) => $m['lessons'])->pluck('id')->all());
        // The upload is gone: it can't be finished twice.
        $this->postJson("/api/v1/admin/uploads/{$id}/finish")->assertNotFound();
    }

    public function test_a_new_video_replaces_the_old_one_and_clears_progress(): void
    {
        Storage::fake('videos');
        $this->seed(ProgramSeeder::class);
        $admin = User::factory()->team(Role::SuperAdmin)->create();
        Sanctum::actingAs($admin);
        $module = $this->kapModule();

        [$id, $bytes] = $this->begin(['moduleId' => $module->id, 'title' => 'Class 3', 'week' => 3]);
        $this->sendPiece($id, 0, $bytes)->assertOk();
        $this->postJson("/api/v1/admin/uploads/{$id}/finish")->assertCreated();
        $lesson = Lesson::where('title', 'Class 3')->firstOrFail();
        $first = $lesson->video_path;
        $student = User::factory()->create();
        LessonProgress::create(['user_id' => $student->id, 'lesson_id' => $lesson->id, 'watched_sec' => 600]);

        [$id2, $bytes2] = $this->begin(['lessonId' => $lesson->id], 3000);
        $this->sendPiece($id2, 0, $bytes2)->assertOk();
        $this->postJson("/api/v1/admin/uploads/{$id2}/finish")->assertCreated();

        $lesson->refresh();
        $this->assertNotSame($first, $lesson->video_path);
        Storage::disk('videos')->assertMissing($first);
        Storage::disk('videos')->assertExists($lesson->video_path);
        $this->assertSame(0, LessonProgress::where('lesson_id', $lesson->id)->count());
        $this->assertSame('Class 3', $lesson->title);
    }

    public function test_edit_and_delete_a_lesson(): void
    {
        Storage::fake('videos');
        $this->seed(ProgramSeeder::class);
        Sanctum::actingAs(User::factory()->team(Role::Admin)->create());
        [$id, $bytes] = $this->begin(['moduleId' => $this->kapModule()->id, 'title' => 'Class 4', 'week' => 4]);
        $this->sendPiece($id, 0, $bytes)->assertOk();
        $this->postJson("/api/v1/admin/uploads/{$id}/finish")->assertCreated();
        $lesson = Lesson::where('title', 'Class 4')->firstOrFail();
        $other = $this->kapModule(1);

        $this->patchJson("/api/v1/admin/lessons/{$lesson->id}", ['title' => 'Class 4: Corporate', 'week' => 13, 'isPreview' => true, 'moduleId' => $other->id])->assertOk();
        $lesson->refresh();
        $this->assertSame('Class 4: Corporate', $lesson->title);
        $this->assertSame(13, $lesson->week);
        $this->assertTrue($lesson->is_preview);
        $this->assertSame($other->id, $lesson->program_module_id);

        // A part of another course is refused.
        $sap = Program::where('slug', ProgramSeeder::SAP)->first()->modules()->first();
        $this->patchJson("/api/v1/admin/lessons/{$lesson->id}", ['moduleId' => $sap->id])->assertStatus(422);

        $path = $lesson->video_path;
        $this->deleteJson("/api/v1/admin/lessons/{$lesson->id}")->assertOk();
        $this->assertNull(Lesson::find($lesson->id));
        Storage::disk('videos')->assertMissing($path);
    }

    public function test_only_mp4_and_only_admins(): void
    {
        Storage::fake('videos');
        $this->seed(ProgramSeeder::class);
        $module = $this->kapModule();

        Sanctum::actingAs(User::factory()->team(Role::Admin)->create());
        $this->postJson('/api/v1/admin/uploads', ['moduleId' => $module->id, 'title' => 'Notes', 'fileName' => 'notes.pdf', 'size' => 5000, 'durationSec' => 10])->assertStatus(422);
        [$id] = $this->begin(['moduleId' => $module->id, 'title' => 'Fake video']);
        $this->sendPiece($id, 0, str_repeat('x', 2500))->assertOk();
        $this->postJson("/api/v1/admin/uploads/{$id}/finish")->assertStatus(422)->assertJsonPath('message', 'This file is not an MP4 video.');
        $this->assertSame(0, Lesson::where('title', 'Fake video')->count());

        // Another admin can't touch someone else's upload.
        [$mine] = $this->begin(['moduleId' => $module->id, 'title' => 'Mine']);
        Sanctum::actingAs(User::factory()->team(Role::Admin)->create());
        $this->sendPiece($mine, 0, 'abc')->assertNotFound();

        Sanctum::actingAs(User::factory()->team(Role::Coach)->create());
        $this->postJson('/api/v1/admin/uploads', ['moduleId' => $module->id, 'title' => 'Class', 'fileName' => 'a.mp4', 'size' => 5000, 'durationSec' => 10])->assertForbidden();
        Sanctum::actingAs(User::factory()->create());
        $this->postJson('/api/v1/admin/uploads', ['moduleId' => $module->id, 'title' => 'Class', 'fileName' => 'a.mp4', 'size' => 5000, 'durationSec' => 10])->assertForbidden();
    }
}
