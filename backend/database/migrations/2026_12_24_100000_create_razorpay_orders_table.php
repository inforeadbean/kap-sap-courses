<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** One Razorpay checkout for a course. Paid = the student owns the course (and, for a cohort program, joined the batch). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('razorpay_orders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('program_id')->constrained()->cascadeOnDelete();
            $table->foreignId('batch_id')->nullable()->constrained()->nullOnDelete();
            $table->string('order_id', 60)->unique();      // order_… from Razorpay
            $table->unsignedInteger('amount');             // whole rupees, before GST
            $table->unsignedInteger('gst');                // whole rupees
            $table->unsignedBigInteger('total_paise');     // what Razorpay charges
            $table->string('status', 12)->default('created')->index(); // created | paid
            $table->string('payment_id', 60)->nullable()->unique(); // pay_…
            $table->foreignId('payment_record_id')->nullable()->constrained('payments')->nullOnDelete();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('razorpay_orders');
    }
};
