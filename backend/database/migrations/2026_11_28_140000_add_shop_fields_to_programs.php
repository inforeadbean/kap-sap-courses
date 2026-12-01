<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * What the app Home shows when it sells a course: the price (whole rupees, before GST), an optional crossed-out
 * price, and the sales copy for the course details page (what you will learn, what is included, who it is for).
 * A cohort program sells at its next batch's price when it has one; `price` is the fallback.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('programs', function (Blueprint $table) {
            $table->unsignedInteger('price')->nullable()->after('cover');
            $table->unsignedInteger('mrp')->nullable()->after('price');
            $table->json('sales')->nullable()->after('mrp');
            $table->boolean('is_featured')->default(true)->after('sales');
        });
    }

    public function down(): void
    {
        Schema::table('programs', function (Blueprint $table) {
            $table->dropColumn(['price', 'mrp', 'sales', 'is_featured']);
        });
    }
};
