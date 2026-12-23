<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Expired sign-ins (config/sanctum.php `expiration`) stop working on their own; this only clears the rows.
// Needs the server cron: * * * * * php artisan schedule:run
Schedule::command('sanctum:prune-expired --hours=24')->daily();

// A consistent copy of the SQLite database every night at 03:00 India time (21:30 UTC); the last 14 are kept.
Schedule::command('app:backup-db')->dailyAt('21:30');
