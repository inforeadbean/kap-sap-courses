<?php

namespace Database\Seeders;

use App\Models\Program;
use Illuminate\Database\Seeder;

/**
 * The two courses in the app: Kitchen Auto Pilot (KAP, the 4-month cohort program with batches and live
 * classes) and Sales Auto Pilot (SAP, self-paced). Safe to run again.
 */
class ProgramSeeder extends Seeder
{
    public const KAP = 'kitchen-auto-pilot';

    public const SAP = 'sales-auto-pilot';

    /** Sales Auto Pilot: self-paced, open to every signed-in student. Each video lesson plays the 45 second demo clip. */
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
                $module->lessons()->create([
                    'title' => $lessonTitle, 'type' => 'video', 'duration_sec' => 45, 'video_path' => 'demo-lesson.mp4',
                    'sort' => $j + 1, 'is_preview' => $m === 1 && $j === 0, 'week' => null,
                ]);
            }
        }
    }

    /**
     * Price and sales copy for the app Home and the course details page. Fills only empty fields, so prices and
     * copy changed later by the team stay. PRICES ARE PLACEHOLDERS until the client confirms them: KAP sells at
     * its next batch's price when a batch is open.
     */
    private function seedSalesCopy(): void
    {
        $copy = [
            self::KAP => [
                'price' => 150000,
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
                        'Weekly live classes on Zoom for 16 weeks',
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
                'price' => 9999,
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
                'tagline' => 'A 4-month practical program to set up a contract kitchen that runs itself, by Bobby Singh.',
                'description' => 'Kitchen setup, SOPs and food safety, costing and control, and a team that runs without you, with weekly live classes and direct mentorship.',
                'duration_weeks' => 16,
                'level' => 'Advanced',
                'cover' => '/photos/sector-hospitals.webp',
                'is_published' => true,
            ],
        );

        $this->seedSalesAutoPilot();
        $this->seedSalesCopy();

        if ($program->modules()->exists()) {
            return; // already seeded; admin edits must not be overwritten
        }

        // [title, topics, weekFrom, weekTo, lessons]
        $modules = [
            ['Kitchen Setup', 'Layout and zoning · Equipment planning · Stores and receiving · Workflow', 1, 4,
                ['Designing a kitchen that runs itself', 'Equipment: buy, lease or client-supplied', 'Setting up stores and receiving', 'Workflow for 3 meal services']],
            ['SOPs & Food Safety', 'Daily SOPs · HACCP · Hygiene audits · Licences', 5, 8,
                ['Daily SOPs that run without you', 'HACCP plan, step by step', 'Hygiene audits made simple', 'FSSAI licences and renewals']],
            ['Costing & Control', 'Recipe costing · Inventory and vendors · Wastage · Food-cost dashboard', 9, 12,
                ['Recipe cost cards', 'Inventory and vendor management', 'Wastage and variance', 'Your food-cost dashboard']],
            ['Team on Auto Pilot', 'Rostering · Hiring and training · Supervisor checklists · KPIs', 13, 16,
                ['Rostering for 24x7 sites', 'Hiring and training cooks', 'Supervisor checklists', 'KPIs and monthly reviews']],
            ['Client Handling', 'Client reviews · Complaints · Menu planning · Renewals', 1, 16,
                ['Monthly client reviews', 'Handling complaints calmly', 'Menu planning with the client', 'Getting the contract renewed']],
            ['Certification & Practice', 'Live project · Case studies · Certification assessment · 1:1 mentorship', 16, 16,
                ['Live project brief', 'Case study: a 400-bed hospital kitchen', 'Assessment prep', 'Final mentorship']],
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
                // Real content only: the first lesson is the real recording. The other titles are
                // placeholders with a 45 s sample video, created only with SEED_DEMO=true (the tests set it);
                // otherwise the team adds the real lessons.
                if (! ($i === 0 && $j === 0) && ! config('team.seed_demo')) {
                    continue;
                }
                $module->lessons()->create([
                    'title' => $lessonTitle,
                    'type' => $i === 1 && $j === 3 ? 'pdf' : 'video',
                    // Demo content: every video lesson plays the same 45 second sample, so the whole
                    // watch, no-skip and mark-as-done flow can be tried in under a minute.
                    'duration_sec' => ($i === 1 && $j === 3) ? 0 : ($i === 0 && $j === 0 ? 8735 : 45),
                    'video_path' => ($i === 1 && $j === 3) ? null : ($i === 0 && $j === 0 ? 'kap-lesson-1.mp4' : 'demo-lesson.mp4'), // lesson 1 = real Zoom recording (720p, 2h25m)
                    'sort' => $j + 1,
                    'is_preview' => $i === 0 && $j === 0,
                    // Weekly modules unlock week by week; client handling spreads over the program.
                    'week' => $i < 4 ? $from + $j : ($i === 4 ? 2 + $j * 4 : 16),
                ]);
            }
        }
    }
}
