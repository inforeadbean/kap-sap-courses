<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Schema;

/**
 * Removes everything the demo seeders put in: demo team and students, batches, classes, attendance, payments,
 * leads, community posts, shorts, chats and the sample events. Keeps the real things: the super admin,
 * the courses with their parts and lessons, and the Mega Contract Kitchen Event.
 */
class ClearDemoData extends Command
{
    protected $signature = 'app:clear-demo-data {--force : Allow it in production}';

    protected $description = 'Delete demo data and keep the super admin, courses and the real event';

    /** Whole tables that only hold activity made by demo users. */
    private const WIPE = [
        'attendances', 'lesson_progress', 'certificates', 'payments', 'installments', 'assignment_submissions',
        'assignments', 'doubts', 'announcements', 'user_notices', 'push_tokens', 'billing_profiles', 'reminder_prefs', 'class_sessions',
        'enrollments', 'batches', 'referrals', 'follows', 'post_reports', 'post_likes', 'post_comments',
        'poll_votes', 'poll_options', 'posts', 'short_likes', 'shorts', 'chat_messages', 'conversations',
        'coach_messages', 'event_interests', 'cache', 'cache_locks', 'sessions',
    ];

    /** Sample events from EventSeeder::samples(); the real one stays. */
    private const SAMPLE_EVENTS = [
        'Online webinar: Pricing cost-plus contracts', 'Hospital Kitchen Masterclass',
        'Corporate Canteen Business Meet', 'Factory Canteen Meetup',
    ];

    public function handle(): int
    {
        if (app()->isProduction() && ! $this->option('force')) {
            $this->error('This is production. Pass --force if you really mean it.');

            return self::FAILURE;
        }

        $this->backup();

        $demoUsers = DB::table('users')
            ->where(fn ($q) => $q->where('email', 'like', '%@redbean.test')->orWhere('phone', 'like', '+91999990%'))
            ->where('role', '!=', 'super_admin')
            ->pluck('id');

        Schema::disableForeignKeyConstraints();
        DB::transaction(function () use ($demoUsers) {
            foreach (self::WIPE as $table) {
                if (Schema::hasTable($table)) {
                    DB::table($table)->delete();
                }
            }
            DB::table('personal_access_tokens')->where('tokenable_type', 'like', '%User')->whereIn('tokenable_id', $demoUsers)->delete();
            DB::table('leads')->where(fn ($q) => $q->where('phone', 'like', '+919999900%')->orWhere('phone', 'like', '+919811000%'))->delete();
            DB::table('events')->whereIn('title', self::SAMPLE_EVENTS)->delete();
            DB::table('programs')->whereIn('coach_id', $demoUsers)->update(['coach_id' => null]);
            DB::table('users')->whereIn('id', $demoUsers)->delete();
        });
        Schema::enableForeignKeyConstraints();

        if (DB::getDriverName() === 'sqlite' && ($bad = DB::select('PRAGMA foreign_key_check'))) {
            $this->error(count($bad).' rows point at something that no longer exists. Restore the backup and report this.');

            return self::FAILURE;
        }

        $this->info('Demo data removed: '.$demoUsers->count().' demo users and everything they made.');

        return self::SUCCESS;
    }

    /** SQLite only: copy the file first so this can be undone. */
    private function backup(): void
    {
        if (DB::getDriverName() !== 'sqlite') {
            $this->warn('Not SQLite, so no automatic backup. Take your own dump first.');

            return;
        }
        $db = config('database.connections.sqlite.database');
        if ($db && $db !== ':memory:' && File::exists($db)) {
            $copy = dirname($db).'/database.before-real-data-'.now()->format('Ymd-Hi').'.sqlite';
            File::copy($db, $copy);
            $this->line('Backup: '.$copy);
        }
    }
}
