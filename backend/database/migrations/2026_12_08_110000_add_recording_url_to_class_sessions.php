<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Live classes on Zoom (Dec 8): the team pastes the class recording link (Zoom cloud, YouTube, Drive) after the class. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('class_sessions', function (Blueprint $table) {
            $table->string('recording_url', 500)->nullable()->after('recording_path');
        });
    }

    public function down(): void
    {
        Schema::table('class_sessions', function (Blueprint $table) {
            $table->dropColumn('recording_url');
        });
    }
};
