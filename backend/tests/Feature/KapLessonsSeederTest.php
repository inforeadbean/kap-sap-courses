<?php

namespace Tests\Feature;

use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\Program;
use App\Models\User;
use Database\Seeders\KapLessonsSeeder;
use Database\Seeders\ProgramSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** The 2 real lessons made from Class 1 (the 3 h 25 min recording) go into the Foundation phase. */
class KapLessonsSeederTest extends TestCase
{
    use RefreshDatabase;

    private Program $kap;

    protected function setUp(): void
    {
        parent::setUp();
        config(['team.seed_demo' => false]); // the real run: phases without sample clips, then the real lessons
        $this->seed(ProgramSeeder::class);
        $this->kap = Program::where('slug', ProgramSeeder::KAP)->firstOrFail();
    }

    private function lessons()
    {
        return Lesson::whereIn('program_module_id', $this->kap->modules()->pluck('id'))->orderBy('sort')->get();
    }

    public function test_the_real_run_seeds_two_lessons_in_foundation_and_no_sample_clips(): void
    {
        $lessons = $this->lessons();

        $this->assertCount(2, $lessons);
        $this->assertSame('Foundation', $lessons[0]->module->title);
        $this->assertSame([1, 2], $lessons->pluck('sort')->all());
        $this->assertSame(array_column(KapLessonsSeeder::CLASS_1, 1), $lessons->pluck('video_path')->all());
        $this->assertNotContains('demo-lesson.mp4', $lessons->pluck('video_path')->all());
        $this->assertSame([1], $lessons->pluck('week')->unique()->values()->all());     // one class: all open in week 1
        $this->assertSame([true], $lessons->take(1)->pluck('is_preview')->all());
        $this->assertSame(1, $lessons->where('is_preview', true)->count());
        $this->assertSame(12311, (int) $lessons->sum('duration_sec'));                   // 3 h 25 min 10 s, each part rounded up
    }

    public function test_running_it_again_keeps_team_edits_and_fixes_only_the_length(): void
    {
        $second = $this->lessons()[1];
        $second->update(['title' => 'Our own title', 'duration_sec' => 5]);

        $this->seed(KapLessonsSeeder::class);

        $this->assertCount(2, $this->lessons());
        $second->refresh();
        $this->assertSame('Our own title', $second->title);
        $this->assertSame(6680, $second->duration_sec);
    }

    public function test_the_old_single_placeholder_lesson_becomes_part_one_and_its_progress_is_cleared(): void
    {
        $first = $this->lessons()[0];
        $first->update(['video_path' => 'kap-lesson-1.mp4', 'title' => 'Designing a kitchen that runs itself', 'duration_sec' => 8735]);
        $this->lessons()->slice(1)->each->delete();
        $student = User::factory()->create();
        LessonProgress::create(['user_id' => $student->id, 'lesson_id' => $first->id, 'watched_sec' => 5000]);

        $this->seed(KapLessonsSeeder::class);

        $lessons = $this->lessons();
        $this->assertCount(2, $lessons);
        $this->assertSame($first->id, $lessons[0]->id);
        $this->assertSame('kap-class1-a.mp4', $lessons[0]->video_path);
        $this->assertSame(5631, $lessons[0]->duration_sec);
        $this->assertSame(0, LessonProgress::where('lesson_id', $first->id)->count());
    }

    public function test_the_twelve_earlier_lessons_are_retired_into_two(): void
    {
        $module = $this->lessons()[0]->module;
        $this->lessons()->each->delete();
        foreach (KapLessonsSeeder::LEGACY_12 as $i => $file) {
            Lesson::create(['program_module_id' => $module->id, 'title' => 'Old cut '.($i + 1), 'type' => 'video', 'duration_sec' => 900,
                'video_path' => $file, 'sort' => $i + 1, 'is_preview' => $i === 0, 'week' => 1]);
        }
        $firstOld = Lesson::where('video_path', KapLessonsSeeder::LEGACY_12[0])->firstOrFail();
        $student = User::factory()->create();
        LessonProgress::create(['user_id' => $student->id, 'lesson_id' => $firstOld->id, 'watched_sec' => 600]);
        $lastOld = Lesson::where('video_path', KapLessonsSeeder::LEGACY_12[11])->firstOrFail();
        LessonProgress::create(['user_id' => $student->id, 'lesson_id' => $lastOld->id, 'watched_sec' => 300]);

        $this->seed(KapLessonsSeeder::class);

        $lessons = $this->lessons();
        $this->assertCount(2, $lessons);
        $this->assertSame(array_column(KapLessonsSeeder::CLASS_1, 1), $lessons->pluck('video_path')->all());
        $this->assertSame($firstOld->id, $lessons[0]->id);                                    // the first cut's row became Part A
        $this->assertSame(0, LessonProgress::where('lesson_id', $firstOld->id)->count());     // another video now: watch point cleared
        $this->assertSame(0, LessonProgress::where('lesson_id', $lastOld->id)->count());      // retired lesson: progress gone with it
        $this->assertFalse(Lesson::whereIn('video_path', KapLessonsSeeder::LEGACY_12)->exists());
    }
}
