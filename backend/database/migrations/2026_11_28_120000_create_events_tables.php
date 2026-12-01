<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** In-person and online events (e.g. the Mega Contract Kitchen Event), shown at the top of Home. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('events', function (Blueprint $table) {
            $table->id();
            $table->string('title', 140);
            $table->string('subtitle', 200)->nullable();
            $table->text('description')->nullable();
            $table->timestamp('starts_at')->index();
            $table->timestamp('ends_at')->nullable();
            $table->boolean('is_online')->default(false);
            $table->string('venue', 140)->nullable();   // Lemon Tree Hotel
            $table->string('address', 250)->nullable();
            $table->string('city', 60)->nullable();
            $table->string('map_url', 500)->nullable();
            $table->string('poster')->nullable();       // /photos/... or a path on the public disk
            $table->json('phones')->nullable();         // contact numbers shown on the event
            $table->string('register_url', 500)->nullable();
            $table->boolean('is_published')->default(true);
            $table->unsignedInteger('interested_count')->default(0);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('event_interests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['event_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_interests');
        Schema::dropIfExists('events');
    }
};
