<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Admin console: the payments ledger (every rupee received, refunded or failed; Razorpay fills it later),
 * the lead's city, and an agreed fee per enrollment (when it differs from the batch price).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('enrollment_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('installment_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedInteger('amount');            // whole rupees, before GST
            $table->unsignedInteger('gst')->default(0);   // whole rupees
            $table->string('method', 12)->default('UPI'); // UPI | Card | Netbanking | EMI
            $table->string('status', 12)->default('captured')->index(); // captured | pending | failed | refunded
            $table->string('invoice_no', 40)->nullable()->unique();
            $table->string('razorpay_order_id', 60)->nullable()->index();
            $table->string('razorpay_payment_id', 60)->nullable()->unique();
            $table->timestamp('paid_at')->index();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete(); // team member for manual entries
            $table->timestamps();
        });

        Schema::table('leads', function (Blueprint $table) {
            $table->string('city', 60)->nullable()->after('phone');
        });

        Schema::table('enrollments', function (Blueprint $table) {
            $table->unsignedInteger('fee_total')->nullable()->after('status'); // whole rupees before GST; null = batch price
        });
    }

    public function down(): void
    {
        Schema::table('enrollments', fn (Blueprint $table) => $table->dropColumn('fee_total'));
        Schema::table('leads', fn (Blueprint $table) => $table->dropColumn('city'));
        Schema::dropIfExists('payments');
    }
};
