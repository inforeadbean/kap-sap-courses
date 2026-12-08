<?php

namespace App\Console\Commands;

use App\Enums\Role;
use App\Models\Attendance;
use App\Models\Batch;
use App\Models\ClassSession;
use App\Models\Enrollment;
use App\Models\Program;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Dummy live classes for trying the app and the website (Dec 8, user: "My classes me bhi dummy data add kr").
 * Puts every student who is not in a batch into the demo batch, then replaces that batch's classes with a fresh set
 * around today: one live right now, the coming days (one cancelled), and finished ones with recording links and
 * attended / missed marks. Times are Indian time. Run it again any day to move everything next to "now".
 * Never on the live server: production refuses. app:clear-demo-data removes it all.
 */
class DemoClasses extends Command
{
    protected $signature = 'app:demo-classes {--batch= : Batch name (default: the first running batch, else a new "Demo Batch")}';

    protected $description = 'Dummy live classes around today for local testing (never production)';

    /** Stand-in Zoom link; a real one comes from the team when they schedule a class. */
    private const ZOOM = 'https://zoom.us/j/1234567890?pwd=DemoClassOnly';

    public function handle(): int
    {
        if (app()->isProduction()) {
            $this->error('This is the live server. Dummy classes are for local testing only.');

            return self::FAILURE;
        }

        $batch = $this->batch();
        $coach = $batch->coach ?? User::whereIn('role', Role::team())->orderBy('id')->firstOrFail();
        $other = User::where('role', Role::Coach)->where('id', '!=', $coach->id)->first() ?? $coach;

        DB::transaction(function () use ($batch, $coach, $other) {
            // Every student without a batch joins the demo batch, so whoever signs in sees classes.
            $joined = User::where('role', Role::Student)->whereDoesntHave('enrollments')->get();
            foreach ($joined as $u) {
                Enrollment::create(['user_id' => $u->id, 'batch_id' => $batch->id, 'status' => 'active', 'enrolled_at' => now()]);
            }
            $this->line('Added to '.$batch->name.': '.($joined->pluck('name')->implode(', ') ?: 'nobody new'));

            ClassSession::where('batch_id', $batch->id)->delete();

            $ist = fn (int $days, int $hour, int $minute = 0) => Carbon::now('Asia/Kolkata')->startOfDay()->addDays($days)->setTime($hour, $minute)->utc();
            $yt = fn (string $id) => "https://www.youtube.com/watch?v={$id}";
            $make = function (string $title, string $type, Carbon $start, int $minutes, array $extra = []) use ($batch, $coach) {
                return ClassSession::create($extra + [
                    'batch_id' => $batch->id, 'title' => $title, 'type' => $type, 'coach_id' => $coach->id,
                    'starts_at' => $start, 'ends_at' => $start->copy()->addMinutes($minutes),
                    'platform' => 'zoom', 'recording_enabled' => $type !== 'mentorship', 'recording_status' => 'off', 'join_url' => self::ZOOM,
                ]);
            };

            // Live right now (started 15 minutes ago), and one later today when there is time left
            $make('Live Q&A: Your costing doubts with MD Sir', 'live', now()->subMinutes(15)->startOfMinute(), 90, ['module_title' => 'Costing & Control']);
            $later = now()->addHours(3)->startOfHour();
            if ($later->copy()->timezone('Asia/Kolkata')->isSameDay(Carbon::now('Asia/Kolkata'))) {
                $make('Hot seat: Cost-plus pricing clinic', 'webinar', $later, 60);
            }

            // The coming days
            $make('Discipline class: The owner\'s morning', 'live', $ist(1, 19), 120, ['coach_id' => $other->id]);
            $make('Audit practice: kitchen walkthrough', 'live', $ist(2, 19), 120, ['module_title' => 'SOPs & Food Safety']);
            $make('Guest session: Hospital procurement', 'live', $ist(3, 19), 120, ['is_cancelled' => true, 'coach_id' => $other->id]);
            $make('Webinar: Winning hospital contracts', 'webinar', $ist(4, 11), 90);
            $make('Mentorship: site expansion plan', 'mentorship', $ist(6, 16), 30);
            $make('Recipe cost cards that protect your margin', 'live', $ist(9, 19), 120, ['module_title' => 'Costing & Control']);

            // Finished: recordings to watch, with attended / missed marks for every student in the batch
            $past = [
                [$make('Week 6: Wastage and variance', 'live', $ist(-1, 19), 120, ['recording_status' => 'ready', 'recording_url' => $yt('_Y-FwLxOzIs')]), true],
                [$make('Week 5: Daily SOPs that run without you', 'live', $ist(-3, 19), 120, ['recording_status' => 'ready', 'recording_url' => $yt('0jtO60_l398')]), false],
                [$make('Webinar: Pricing cost-plus contracts', 'webinar', $ist(-5, 11), 90, ['recording_status' => 'ready', 'recording_url' => $yt('rHiT_QBzdcg')]), true],
                [$make('Week 4: Setting up stores and receiving', 'live', $ist(-8, 19), 120), true],
            ];
            $students = Enrollment::where('batch_id', $batch->id)->where('status', 'active')->pluck('user_id');
            foreach ($past as [$session, $attended]) {
                if (! $attended) {
                    continue;
                }
                foreach ($students as $uid) {
                    Attendance::create(['class_session_id' => $session->id, 'user_id' => $uid, 'joined_at' => $session->starts_at->copy()->addMinutes(2), 'left_at' => $session->ends_at, 'duration_sec' => $session->starts_at->diffInSeconds($session->ends_at) - 120]);
                }
            }
        });

        $this->info(ClassSession::where('batch_id', $batch->id)->count().' dummy classes in '.$batch->name.' (one is live now).');

        return self::SUCCESS;
    }

    private function batch(): Batch
    {
        if ($name = $this->option('batch')) {
            return Batch::where('name', $name)->firstOrFail();
        }

        return Batch::where('status', 'running')->orderBy('id')->first()
            ?? Batch::create([
                'program_id' => Program::where('slug', 'kitchen-auto-pilot')->value('id'),
                'name' => 'Demo Batch', 'start_date' => now()->subWeeks(6)->toDateString(), 'end_date' => now()->addWeeks(10)->toDateString(),
                'seats' => 40, 'coach_id' => User::whereIn('role', Role::team())->orderBy('id')->value('id'), 'price' => 150000, 'status' => 'running',
            ]);
    }
}
