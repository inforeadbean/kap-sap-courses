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

// Live classes: a notice one day and 15 minutes before the start.
Schedule::command('app:class-reminders')->everyMinute();

// Makes newly uploaded lesson videos smaller, one at a time (the command holds its own lock, so extra runs just end).
Schedule::command('app:shrink-videos')->everyMinute()->runInBackground();

// Video uploads from Admin → Course content that were never finished (the tab was closed): pieces older than 2 days go.
Schedule::call(function () {
    foreach (glob(storage_path('app/private/uploads/*.part')) ?: [] as $file) {
        if (filemtime($file) < now()->subDays(2)->getTimestamp()) {
            @unlink($file);
        }
    }
})->name('clear-stale-uploads')->dailyAt('21:45');
