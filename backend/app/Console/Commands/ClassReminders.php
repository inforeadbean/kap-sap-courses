<?php

namespace App\Console\Commands;

use App\Models\ClassSession;
use App\Services\Notices;
use Illuminate\Console\Command;

/** Every minute: "your class is coming up" one day before, and "starts soon" 15 minutes before. Each goes out once. */
class ClassReminders extends Command
{
    protected $signature = 'app:class-reminders';

    protected $description = 'Notify students about live classes one day and 15 minutes before';

    public function handle(Notices $notices): int
    {
        if (! config('features.live')) {
            return self::SUCCESS;
        }
        // [reminder, column, from minutes, to minutes before the start]; a class made later than that skips the reminder
        foreach ([['day', 'reminded_day_at', 23 * 60, 24 * 60], ['min15', 'reminded_min15_at', 0, 15]] as [$what, $column, $from, $to]) {
            $due = ClassSession::where('is_cancelled', false)->whereNull($column)
                ->where('starts_at', '>', now()->addMinutes($from))->where('starts_at', '<=', now()->addMinutes($to))->get();
            foreach ($due as $session) {
                if (ClassSession::whereKey($session->id)->whereNull($column)->update([$column => now()]) === 1) {
                    $notices->classNews($session, $what);
                }
            }
        }

        return self::SUCCESS;
    }
}
