<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Uploaded videos are made smaller in the background (App\Console\Commands\ShrinkVideos); this remembers how far it is. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('lessons', function (Blueprint $table) {
            $table->string('shrink_status', 12)->nullable()->index(); // pending, running, done, kept, failed; null = never uploaded here
            $table->unsignedBigInteger('video_bytes')->nullable();     // size of the file students play now
            $table->unsignedBigInteger('uploaded_bytes')->nullable();  // size of the file the admin sent
        });
    }

    public function down(): void
    {
        Schema::table('lessons', function (Blueprint $table) {
            $table->dropIndex(['shrink_status']);
            $table->dropColumn(['shrink_status', 'video_bytes', 'uploaded_bytes']);
        });
    }
};
