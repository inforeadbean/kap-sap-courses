<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Notices for one person (a course opened, an answer, a class), the phones that get them as push, and class reminders. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('user_notices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title', 200);
            $table->text('body');
            $table->string('link', 160)->nullable(); // where a tap goes, e.g. course:kitchen-auto-pilot (App\Services\Notices)
            $table->timestamps();
            $table->index(['user_id', 'created_at']);
        });
        Schema::create('push_tokens', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('token', 512)->unique();
            $table->string('platform', 10);
            $table->timestamps();
        });
        Schema::table('users', fn (Blueprint $table) => $table->timestamp('notices_seen_at')->nullable());
        Schema::table('class_sessions', function (Blueprint $table) {
            $table->timestamp('reminded_day_at')->nullable();
            $table->timestamp('reminded_min15_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('class_sessions', fn (Blueprint $table) => $table->dropColumn(['reminded_day_at', 'reminded_min15_at']));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('notices_seen_at'));
        Schema::dropIfExists('push_tokens');
        Schema::dropIfExists('user_notices');
    }
};
