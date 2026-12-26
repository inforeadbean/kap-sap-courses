<?php

namespace App\Console\Commands;

use App\Models\Lesson;
use App\Models\LessonProgress;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;

/**
 * Makes uploaded lesson videos smaller: 720p H.264, playable from the first second (faststart). A 13 GB class
 * recording becomes about 1 to 2 GB. Runs every minute from the scheduler, one video at a time, at the lowest
 * priority and on two CPU threads, because the server is shared with other live sites.
 * Students watch the uploaded file until the small one is ready and checked; then the big one is deleted.
 */
class ShrinkVideos extends Command
{
    protected $signature = 'app:shrink-videos';

    protected $description = 'Make uploaded lesson videos smaller in the background';

    public function handle(): int
    {
        // One run at a time. The system frees this lock even when the process is killed, so a stopped job starts again.
        $lock = fopen(storage_path('app/private/shrink-videos.lock'), 'c');
        if (! $lock || ! flock($lock, LOCK_EX | LOCK_NB)) {
            return self::SUCCESS;
        }
        try {
            if (Process::run([config('services.ffmpeg.ffprobe'), '-version'])->failed()) {
                $this->warn('ffmpeg is not installed; uploaded videos stay as they are.');

                return self::SUCCESS;
            }
            while ($lesson = Lesson::whereIn('shrink_status', ['pending', 'running'])->whereNotNull('video_path')->orderBy('id')->first()) {
                $this->shrink($lesson);
            }
        } finally {
            flock($lock, LOCK_UN);
            fclose($lock);
        }

        return self::SUCCESS;
    }

    private function shrink(Lesson $lesson): void
    {
        clearstatcache();
        $disk = Storage::disk('videos');
        $from = $lesson->video_path;
        $to = preg_replace('/\.mp4$/', '', $from).'-720p.mp4';
        if (! $disk->exists($from)) {
            $this->mark($lesson, $from, ['shrink_status' => 'failed']);

            return;
        }
        // Never fill the disk: other sites live on it.
        $before = $disk->size($from);
        if (disk_free_space(dirname($disk->path($from))) < min($before, 5 * 1024 ** 3) + 2 * 1024 ** 3) {
            $this->mark($lesson, $from, ['shrink_status' => 'failed']);

            return;
        }

        $this->mark($lesson, $from, ['shrink_status' => 'running']);
        $result = Process::forever()->run([
            ...(PHP_OS_FAMILY === 'Windows' ? [] : ['nice', '-n', '19']),
            config('services.ffmpeg.ffmpeg'), '-nostdin', '-v', 'error', '-y', '-i', $disk->path($from),
            '-map', '0:v:0', '-map', '0:a:0?', '-vf', "scale='trunc(min(1280,iw)/2)*2':-2", '-fpsmax', '30',
            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '25', '-maxrate', '1500k', '-bufsize', '3000k', '-pix_fmt', 'yuv420p', '-threads', '2',
            '-c:a', 'aac', '-b:a', '96k', '-ac', '2', '-movflags', '+faststart', $disk->path($to),
        ]);

        clearstatcache();
        // The small copy must be whole: same length as the original (a few seconds of slack), else the original stays.
        $a = $this->seconds($disk->path($from));
        $b = $result->successful() && $disk->exists($to) ? $this->seconds($disk->path($to)) : 0.0;
        if ($a <= 0 || $b <= 0 || abs($a - $b) > 3) {
            report(new \RuntimeException("Could not shrink lesson {$lesson->id}: ".mb_substr($result->errorOutput(), 0, 500)));
            $disk->delete($to);
            $this->mark($lesson, $from, ['shrink_status' => 'failed']);

            return;
        }
        if ($disk->size($to) >= $before * 0.9) {
            $disk->delete($to); // already small
            $this->mark($lesson, $from, ['shrink_status' => 'kept']);

            return;
        }

        $this->waitForViewers($lesson);
        // The admin may have replaced or deleted the lesson meanwhile: then this copy is not needed.
        if ($this->mark($lesson, $from, ['video_path' => $to, 'video_bytes' => $disk->size($to), 'shrink_status' => 'done'])) {
            if (! Lesson::where('video_path', $from)->exists()) {
                $disk->delete($from);
            }
        } else {
            $disk->delete($to);
        }
    }

    /** Changing the file under someone who is watching breaks their player, so wait for a quiet moment (six hours at most). */
    private function waitForViewers(Lesson $lesson): void
    {
        for ($i = 0; $i < 360; $i++) {
            if (! LessonProgress::where('lesson_id', $lesson->id)->where('updated_at', '>', now()->subMinutes(5))->exists()) {
                return;
            }
            sleep(60);
        }
    }

    /** Saves only while the lesson still plays the file we worked on. */
    private function mark(Lesson $lesson, string $path, array $values): bool
    {
        return Lesson::where('id', $lesson->id)->where('video_path', $path)->update($values) === 1;
    }

    private function seconds(string $file): float
    {
        return (float) trim(Process::run([config('services.ffmpeg.ffprobe'), '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', $file])->output());
    }
}
