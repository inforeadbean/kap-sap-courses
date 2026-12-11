<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Removes the placeholder lessons that played the 45 second "coming soon" clip (demo-lesson.mp4): the 11 lessons of
 * Sales Auto Pilot. The parts stay, so the course shows "Lessons coming soon" until the real videos are added.
 */
return new class extends Migration
{
    public function up(): void
    {
        $ids = DB::table('lessons')->where('video_path', 'demo-lesson.mp4')->pluck('id');
        if ($ids->isEmpty()) {
            return;
        }
        DB::table('lesson_progress')->whereIn('lesson_id', $ids)->delete();
        DB::table('lessons')->whereIn('id', $ids)->delete();
    }

    public function down(): void
    {
        // The placeholder lessons are not brought back.
    }
};
