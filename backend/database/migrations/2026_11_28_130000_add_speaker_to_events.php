<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Who leads an event, with a cut-out photo shown on the event card (like the client's posters). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->string('speaker_name', 80)->nullable()->after('poster');
            $table->string('speaker_title', 120)->nullable()->after('speaker_name');
            $table->string('speaker_photo')->nullable()->after('speaker_title'); // /photos/... or public disk; null = the MD photo
        });
    }

    public function down(): void
    {
        Schema::table('events', fn (Blueprint $table) => $table->dropColumn(['speaker_name', 'speaker_title', 'speaker_photo']));
    }
};
