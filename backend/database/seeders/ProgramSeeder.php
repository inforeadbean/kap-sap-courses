<?php

namespace Database\Seeders;

use App\Models\Program;
use Illuminate\Database\Seeder;

/**
 * The two courses in the app: Kitchen Auto Pilot (KAP, the 52-week cohort program with batches and live
 * classes: 52 Sundays × 2 hours = 104 hours in 5 phases) and Sales Auto Pilot (SAP, self-paced). Safe to run again.
 */
class ProgramSeeder extends Seeder
{
    public const KAP = 'kitchen-auto-pilot';

    public const SAP = 'sales-auto-pilot';

    /** Sales Auto Pilot: self-paced, open to every signed-in student. Lessons (45 second demo clip) are made only when SEED_DEMO is on. */
    private function seedSalesAutoPilot(): void
    {
        $tagline = 'Find, pitch and close food contracts with a sales system that keeps running.';
        $course = Program::firstOrCreate(['slug' => self::SAP], [
            'title' => 'Sales Auto Pilot', 'tagline' => $tagline,
            'description' => 'A step-by-step sales system for contract food businesses: build a lead list, win meetings, send proposals that get signed and keep clients coming back.',
            'kind' => 'short', 'duration_weeks' => 6, 'level' => 'Intermediate', 'cover' => '/photos/sector-corporate.webp', 'is_published' => true,
        ]);
        if ($course->modules()->exists()) {
            return; // admin edits must not be overwritten
        }

        $modules = [
            'Finding clients' => ['Welcome to Sales Auto Pilot', 'Who buys contract food services', 'Building your lead list', 'The first call and the first meeting'],
            'Proposals and closing' => ['Reading a tender', 'Proposals that get signed', 'Pricing a cost-plus proposal', 'Negotiation and closing'],
            'Sales on auto pilot' => ['A follow-up system that runs itself', 'Using a CRM every day', 'Referrals and repeat business'],
        ];
        $m = 0;
        foreach ($modules as $moduleTitle => $lessons) {
            $module = $course->modules()->create(['title' => $moduleTitle, 'summary' => '', 'sort' => ++$m, 'week_from' => 1, 'week_to' => 6]);
            foreach ($lessons as $j => $lessonTitle) {
                if (! config('team.seed_demo')) {
                    break; // real lessons come from the team; no placeholder videos
                }
                $module->lessons()->create([
                    'title' => $lessonTitle, 'type' => 'video', 'duration_sec' => 45, 'video_path' => 'demo-lesson.mp4',
                    'sort' => $j + 1, 'is_preview' => $m === 1 && $j === 0, 'week' => null,
                ]);
            }
        }
    }

    /**
     * Price and sales copy for the app Home and the course details page. Fills only empty fields, so prices and
     * copy changed later by the team stay. Prices set by the client on Dec 8 2026: KAP 6,75,000 and SAP 7,50,000 (before GST). KAP sells
     * at its next batch's price when a batch is open, so a new batch must carry the same price.
     */
    private function seedSalesCopy(): void
    {
        $copy = [
            self::KAP => [
                'price' => 675000,
                'sales' => [
                    'learn' => [
                        'Set up a contract kitchen with a clean one-way flow and the right equipment',
                        'Write daily SOPs, a HACCP plan and hygiene audits that pass FSSAI and NABH checks',
                        'Cost every recipe, control vendors and wastage, and protect your margin',
                        'Build a team and rosters that run 24x7 without you on site',
                        'Handle clients, complaints and renewals so contracts keep coming back',
                        'Finish with a live project, an assessment and a certificate',
                    ],
                    'includes' => [
                        '52 Sundays × 2 hours = 104 hours of live classes on Zoom',
                        'Recordings of every class, watch any time',
                        'Templates: costing sheets, SOPs, proposals and checklists',
                        '1:1 mentorship with MD Sir (Bobby Singh)',
                        'Homework with feedback from the coaches',
                        'Certificate with QR verification',
                    ],
                    'audience' => [
                        'Owners of corporate cafeterias, hospital canteens and factory kitchens',
                        'Caterers moving from events into steady contract business',
                        'First-time founders who want to start contract food the right way',
                    ],
                ],
            ],
            self::SAP => [
                'price' => 750000,
                'sales' => [
                    'learn' => [
                        'Find hospitals, offices, colleges and factories that buy contract food',
                        'Get the first meeting and pitch value, not just the rate',
                        'Read tenders and write cost-plus proposals that get signed',
                        'Negotiate and close without giving away your margin',
                        'Run a follow-up system and a CRM so sales never stop',
                    ],
                    'includes' => [
                        'Short video lessons, learn at your own pace',
                        'Proposal and pitch templates',
                        'Watch on phone or computer, any time',
                        'Certificate when you finish every lesson',
                    ],
                    'audience' => [
                        'Contract food owners who want more clients',
                        'Sales and business development staff in catering companies',
                        'Anyone starting a food contract business',
                    ],
                ],
            ],
        ];
        foreach ($copy as $slug => $c) {
            $program = Program::where('slug', $slug)->first();
            if (! $program) {
                continue;
            }
            $program->price ??= $c['price'];
            $program->sales ??= $c['sales'];
            $program->save();
        }
    }

    public function run(): void
    {
        $program = Program::updateOrCreate(
            ['slug' => self::KAP],
            [
                'title' => 'Kitchen Auto Pilot',
                'tagline' => 'A 52-week practical program (52 Sundays × 2 hours = 104 hours) to set up a contract kitchen that runs itself, by Bobby Singh.',
                'description' => 'A full-year course in 5 phases: Foundation, Operations, Management, Autopilot and Practice. 52 Sundays of 2 hours each (104 hours) with weekly live classes and direct mentorship.',
                'duration_weeks' => 52,
                'level' => 'Advanced',
                'cover' => '/photos/sector-hospitals.webp',
                'is_published' => true,
            ],
        );

        $this->seedSalesAutoPilot();
        $this->seedSalesCopy();

        if (! $program->modules()->exists()) { // an existing outline is never overwritten: admin edits stay
            $this->seedKapModules($program);
        }

        // The real recorded lessons. Tests and SEED_DEMO use 45 s sample clips instead (see seedKapModules).
        if (! config('team.seed_demo')) {
            $this->call(KapLessonsSeeder::class);
        }
    }

    /** The 5 phases of Kitchen Auto Pilot. Their lessons exist only with SEED_DEMO=true (sample clips). */
    private function seedKapModules(Program $program): void
    {
        // [title, topics, weekFrom, weekTo, lessons]: the 5 phases of the 52-week plan
        $modules = [
            ['Foundation', 'Industry · Hospital · Corporate · CAP Model · Mega Kitchen ABCD', 1, 12,
                ['Designing a kitchen that runs itself', 'Hospital and institutional kitchens', 'The CAP model', 'Mega Kitchen ABCD']],
            ['Operations', 'Menu · Purchasing · Storage · Cooking · Service · Team Basics', 13, 24,
                ['Menu planning', 'Purchasing and storage', 'Cooking and service', 'Team basics checklist']],
            ['Management', 'Costing · Hygiene · SOP · MIS · Client Reporting', 25, 36,
                ['Recipe and menu costing', 'Hygiene and food safety', 'SOPs that run without you', 'MIS and client reporting']],
            ['Autopilot', 'Delegation · Monitoring · Dashboards · Multi-Kitchen Systems', 37, 48,
                ['Delegation that sticks', 'Monitoring without being on site', 'Dashboards for owners', 'Running more than one kitchen']],
            ['Practice', 'Kitchen Audit · Mock Opening · Case Study · Final Assessment', 49, 52,
                ['Kitchen audit', 'Mock opening', 'Case study: a 400-bed hospital kitchen', 'Final assessment']],
        ];

        foreach ($modules as $i => [$title, $summary, $from, $to, $lessons]) {
            $module = $program->modules()->create([
                'title' => $title,
                'summary' => $summary,
                'sort' => $i + 1,
                'week_from' => $from,
                'week_to' => $to,
            ]);

            foreach ($lessons as $j => $lessonTitle) {
                // Real content only: these titles are placeholders with a 45 s sample video, created only with
                // SEED_DEMO=true (the tests set it). The real lessons come from KapLessonsSeeder.
                if (! config('team.seed_demo')) {
                    continue;
                }
                $isPdf = $i === 1 && $j === 3;
                $module->lessons()->create([
                    'title' => $lessonTitle,
                    'type' => $isPdf ? 'pdf' : 'video',
                    // Demo content: every video lesson plays the same 45 second sample, so the whole
                    // watch, no-skip and mark-as-done flow can be tried in under a minute.
                    'duration_sec' => $isPdf ? 0 : ($i === 0 && $j === 0 ? 8735 : 45),
                    'video_path' => $isPdf ? null : ($i === 0 && $j === 0 ? 'kap-lesson-1.mp4' : 'demo-lesson.mp4'), // lesson 1 = real Zoom recording (720p, 2h25m)
                    'sort' => $j + 1,
                    'is_preview' => $i === 0 && $j === 0,
                    // Lessons unlock week by week: the 4 lessons of a phase are spread over its weeks.
                    'week' => $from + intdiv($j * ($to - $from + 1), 4),
                ]);
            }
        }
    }
}
