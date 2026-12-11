<?php

namespace Database\Seeders;

use App\Models\Lesson;
use App\Models\Program;
use Illuminate\Database\Seeder;

/**
 * The real recorded lessons of Kitchen Auto Pilot: Class 1 (Sunday 29 Nov 2026, 3 h 25 min Zoom class) as 2 lessons,
 * each a 720p MP4 in `storage/app/private/videos` (`kap-class1-a.mp4`, `kap-class1-b.mp4`). They were made by joining,
 * without re-encoding, the 12 earlier cuts (`kap-class1-part01.mp4` ... `part12.mp4`): A = parts 1 to 5, B = parts 6 to
 * 12. The split is at the topic change closest to the middle of the class. Both belong to week 1 of the Foundation
 * phase, so they open together when the batch starts.
 *
 * The 12 earlier lessons (`LEGACY_12`) are retired: the first one becomes Part A and the others are deleted together
 * with their watch progress (they only ever existed on a dev machine). The 12 files stay on disk as the source for a
 * different cut.
 *
 * Safe to run again, on a live server too: `php artisan db:seed --class=KapLessonsSeeder --force` AFTER the 2 MP4s are
 * uploaded to that server's videos folder. A lesson that already exists (found by its file name) only gets its length
 * corrected, so titles or order edited in Admin → Course content are kept. The very old single placeholder lesson
 * (`kap-lesson-1.mp4`) also becomes Part A and its watch progress is cleared, because it was another video.
 *
 * `duration_sec` must match the real file (ffprobe), or the "90% watched" rule can never be met.
 */
class KapLessonsSeeder extends Seeder
{
    /** @var list<array{0: string, 1: string, 2: int}> title, file, length in seconds (ffprobe 5630.62 and 6679.51, rounded up) */
    public const CLASS_1 = [
        ['Class 1, Part 1: Welcome, the kitchen business map and your questions', 'kap-class1-a.mp4', 5631],
        ['Class 1, Part 2: Your support team, running the kitchen and growing to 20 clients', 'kap-class1-b.mp4', 6680],
    ];

    /** The 12 earlier lessons of the same class, now joined into the 2 above. */
    public const LEGACY_12 = [
        'kap-class1-part01.mp4', 'kap-class1-part02.mp4', 'kap-class1-part03.mp4', 'kap-class1-part04.mp4',
        'kap-class1-part05.mp4', 'kap-class1-part06.mp4', 'kap-class1-part07.mp4', 'kap-class1-part08.mp4',
        'kap-class1-part09.mp4', 'kap-class1-part10.mp4', 'kap-class1-part11.mp4', 'kap-class1-part12.mp4',
    ];

    public function run(): void
    {
        $program = Program::where('slug', ProgramSeeder::KAP)->first();
        $moduleIds = $program?->modules()->pluck('id');
        $module = $program?->modules()->orderBy('week_from')->orderBy('sort')->first();
        if (! $module) {
            return;
        }

        // What Part A takes over: the first of the 12 earlier lessons, or the very old single placeholder.
        $old = Lesson::whereIn('program_module_id', $moduleIds)
            ->whereIn('video_path', [self::LEGACY_12[0], 'kap-lesson-1.mp4'])
            ->orderBy('sort')
            ->first();

        foreach (self::CLASS_1 as $i => [$title, $file, $seconds]) {
            $lesson = Lesson::whereIn('program_module_id', $moduleIds)->where('video_path', $file)->first();

            if (! $lesson && $i === 0 && $old) {
                $old->progress()->delete(); // it was a different video (or a different cut): old watch positions mean nothing now
                $old->fill(['video_path' => $file, 'title' => $title, 'duration_sec' => $seconds, 'sort' => 1, 'is_preview' => true, 'week' => 1])->save();

                continue;
            }

            if ($lesson) {
                $lesson->update(['duration_sec' => $seconds]);

                continue;
            }

            Lesson::create([
                'program_module_id' => $module->id,
                'title' => $title,
                'type' => 'video',
                'duration_sec' => $seconds,
                'video_path' => $file,
                'sort' => $i + 1,
                'is_preview' => $i === 0,
                'week' => 1,
            ]);
        }

        // The other earlier cuts are now inside Part A or Part B.
        Lesson::whereIn('program_module_id', $moduleIds)->whereIn('video_path', self::LEGACY_12)->get()->each(function (Lesson $lesson) {
            $lesson->progress()->delete();
            $lesson->delete();
        });
    }
}
