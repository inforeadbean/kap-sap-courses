<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Courses open by request (Dec 26): a student asks for a locked course, the team approves it in the admin console.
 * This replaces buying online, so the Razorpay orders table goes too, unless it holds a real order.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('programs', function (Blueprint $table) {
            // request = locked until the team approves the student | open = every signed-in student
            $table->string('access', 10)->default('request')->after('is_published');
        });

        // One row per student and course: asking again after a "no" reopens the same row.
        Schema::create('course_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('program_id')->constrained()->cascadeOnDelete();
            $table->string('status', 10)->default('pending')->index(); // pending | approved | rejected | revoked
            $table->string('note', 500)->nullable();   // what the student wrote
            $table->string('reply', 500)->nullable();  // what the team answered, shown to the student
            $table->foreignId('batch_id')->nullable()->constrained()->nullOnDelete(); // the batch picked on approval, if any
            $table->timestamp('requested_at');
            $table->timestamp('decided_at')->nullable();
            $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['user_id', 'program_id']);
        });

        if (Schema::hasTable('razorpay_orders') && DB::table('razorpay_orders')->doesntExist()) {
            Schema::drop('razorpay_orders');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('course_requests');
        Schema::table('programs', fn (Blueprint $table) => $table->dropColumn('access'));
    }
};
