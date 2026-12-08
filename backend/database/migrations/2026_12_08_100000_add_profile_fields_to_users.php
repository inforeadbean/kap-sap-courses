<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** "Complete your profile" after the first sign-in: state and language (city and avatar already exist). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('state', 60)->nullable()->after('city');
            $table->string('lang', 2)->nullable()->after('state'); // en | hi
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['state', 'lang']);
        });
    }
};
