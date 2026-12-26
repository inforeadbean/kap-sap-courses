<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Lesson;
use App\Models\Program;
use App\Models\User;
use Database\Seeders\ProgramSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Uploaded videos are made smaller in the background; the original goes only when the small copy is good. */
class ShrinkVideosTest extends TestCase
{
    use RefreshDatabase;

    private const BIG = 'lessons/kap-big.mp4';

    private const SMALL = 'lessons/kap-big-720p.mp4';

    private Lesson $lesson;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('videos');
        $this->seed(ProgramSeeder::class);
        Storage::disk('videos')->put(self::BIG, str_repeat('v', 1000));
        $this->lesson = Program::where('slug', ProgramSeeder::KAP)->first()->modules()->first()->lessons()->create([
            'title' => 'Class', 'type' => 'video', 'video_path' => self::BIG, 'duration_sec' => 100, 'sort' => 99,
            'shrink_status' => 'pending', 'video_bytes' => 1000, 'uploaded_bytes' => 1000,
        ]);
    }

    /** A stand-in for ffmpeg: writes $bytes, and ffprobe says the copy is $seconds long (the original is 100 s). */
    private function fakeFfmpeg(int $bytes, string $seconds = '100.4', ?callable $during = null): void
    {
        Process::fake(function ($process) use ($bytes, $seconds, $during) {
            $cmd = $process->command;
            if (in_array('-show_entries', $cmd, true)) {
                return Process::result(str_contains(end($cmd), '-720p') ? $seconds : '100.0');
            }
            if (in_array('libx264', $cmd, true)) {
                Storage::disk('videos')->put(self::SMALL, str_repeat('s', $bytes));
                $during && $during();
            }

            return Process::result('ok');
        });
    }

    public function test_the_small_copy_replaces_the_big_file(): void
    {
        $this->fakeFfmpeg(100);
        $this->artisan('app:shrink-videos')->assertSuccessful();

        $l = $this->lesson->fresh();
        $this->assertSame([self::SMALL, 'done', 100, 1000, 100], [$l->video_path, $l->shrink_status, $l->video_bytes, $l->uploaded_bytes, $l->duration_sec]);
        Storage::disk('videos')->assertMissing(self::BIG)->assertExists(self::SMALL);
    }

    public function test_a_broken_or_not_smaller_copy_keeps_the_original(): void
    {
        foreach ([[100, '40.0', 'failed'], [950, '100.0', 'kept']] as [$bytes, $seconds, $status]) {
            Process::swap(new \Illuminate\Process\Factory); // a second fake would wait behind the first
            Lesson::whereKey($this->lesson->id)->update(['shrink_status' => 'pending']);
            $this->fakeFfmpeg($bytes, $seconds);
            $this->artisan('app:shrink-videos')->assertSuccessful();
            $this->assertSame([self::BIG, $status], [$this->lesson->fresh()->video_path, $this->lesson->fresh()->shrink_status]);
            Storage::disk('videos')->assertExists(self::BIG)->assertMissing(self::SMALL);
        }
    }

    public function test_a_video_replaced_meanwhile_is_left_alone(): void
    {
        $this->fakeFfmpeg(100, '100.0', fn () => Lesson::whereKey($this->lesson->id)->update(['video_path' => 'lessons/new.mp4', 'shrink_status' => 'kept']));
        $this->artisan('app:shrink-videos')->assertSuccessful();
        $this->assertSame('lessons/new.mp4', $this->lesson->fresh()->video_path);
        Storage::disk('videos')->assertMissing(self::SMALL);
    }

    public function test_upload_limits_and_only_the_team_sees_sizes(): void
    {
        $module = $this->lesson->module;
        $student = User::factory()->create();
        Program::whereKey($module->program_id)->update(['access' => 'open']);
        $row = fn () => collect($this->getJson('/api/v1/programs/kitchen-auto-pilot/modules')->assertOk()->json('data'))->flatMap(fn ($m) => $m['lessons'])->firstWhere('id', $this->lesson->id);
        Sanctum::actingAs($student);
        $this->assertArrayNotHasKey('videoBytes', $row());

        Sanctum::actingAs(User::factory()->team(Role::Admin)->create());
        $this->assertSame(1000, $row()['videoBytes']);
        $body = ['moduleId' => $module->id, 'title' => 'Class 2', 'durationSec' => 12310];
        $gb = 1024 ** 3;
        $this->postJson('/api/v1/admin/uploads', $body + ['fileName' => 'a.mp4', 'size' => 21 * $gb])->assertStatus(422)->assertJsonPath('message', 'This video is bigger than 20 GB. Export it in 720p, or split it into two parts.');
        $this->assertStringContainsString('not a zip', $this->postJson('/api/v1/admin/uploads', $body + ['fileName' => 'a.zip', 'size' => $gb])->assertStatus(422)->json('message'));
    }
}
