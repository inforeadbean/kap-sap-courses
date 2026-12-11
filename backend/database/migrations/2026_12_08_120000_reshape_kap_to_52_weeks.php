<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Kitchen Auto Pilot became a 52-week course (52 Sundays x 2 hours = 104 hours) in 5 phases, and the client set the
 * prices (KAP 6,75,000, SAP 7,50,000). This brings an existing database (local or live) to that shape without
 * touching lessons, progress or batches. It only changes things that still hold the old seeded values, so edits
 * made by the team in the admin console are left alone. A fresh database is seeded straight into the new shape
 * by ProgramSeeder, so there this migration finds nothing to do.
 */
return new class extends Migration
{
    private const OLD_TAGLINE = 'A 4-month practical program to set up a contract kitchen that runs itself, by Bobby Singh.';

    private const OLD_DESCRIPTION = 'Kitchen setup, SOPs and food safety, costing and control, and a team that runs without you, with weekly live classes and direct mentorship.';

    public function up(): void
    {
        $kap = DB::table('programs')->where('slug', 'kitchen-auto-pilot')->first();
        if ($kap) {
            $this->reshapeKap($kap);
        }

        // Prices: only the old placeholders are replaced.
        DB::table('programs')->where('slug', 'kitchen-auto-pilot')->where(fn ($q) => $q->whereNull('price')->orWhere('price', 150000))->update(['price' => 675000]);
        DB::table('programs')->where('slug', 'sales-auto-pilot')->where(fn ($q) => $q->whereNull('price')->orWhere('price', 9999))->update(['price' => 750000]);
    }

    private function reshapeKap(object $kap): void
    {
        $update = [];
        if ((int) $kap->duration_weeks === 16) {
            $update['duration_weeks'] = 52;
        }
        if ($kap->tagline === self::OLD_TAGLINE) {
            $update['tagline'] = 'A 52-week practical program (52 Sundays × 2 hours = 104 hours) to set up a contract kitchen that runs itself, by Bobby Singh.';
        }
        if ($kap->description === self::OLD_DESCRIPTION) {
            $update['description'] = 'A full-year course in 5 phases: Foundation, Operations, Management, Autopilot and Practice. 52 Sundays of 2 hours each (104 hours) with weekly live classes and direct mentorship.';
        }
        if ($kap->sales) {
            $sales = json_decode($kap->sales, true);
            if (($sales['includes'][0] ?? null) === 'Weekly live classes on Zoom for 16 weeks') {
                $sales['includes'][0] = '52 Sundays × 2 hours = 104 hours of live classes on Zoom';
                $update['sales'] = json_encode($sales, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            }
        }
        if ($update) {
            DB::table('programs')->where('id', $kap->id)->update($update + ['updated_at' => now()]);
        }

        // The six old parts become the five phases in place, so the lesson already uploaded and every student's
        // progress stay where they are. Only done while the old part titles are still there.
        $rename = [
            'Kitchen Setup' => ['Foundation', 'Industry · Hospital · Corporate · CAP Model · Mega Kitchen ABCD', 1, 12],
            'SOPs & Food Safety' => ['Operations', 'Menu · Purchasing · Storage · Cooking · Service · Team Basics', 13, 24],
            'Costing & Control' => ['Management', 'Costing · Hygiene · SOP · MIS · Client Reporting', 25, 36],
            'Team on Auto Pilot' => ['Autopilot', 'Delegation · Monitoring · Dashboards · Multi-Kitchen Systems', 37, 48],
            'Certification & Practice' => ['Practice', 'Kitchen Audit · Mock Opening · Case Study · Final Assessment', 49, 52],
        ];
        $modules = DB::table('program_modules')->where('program_id', $kap->id)->get()->keyBy('title');
        if (! $modules->has('Kitchen Setup')) {
            return; // already reshaped, or the team built its own parts
        }
        foreach ($rename as $old => [$title, $summary, $from, $to]) {
            if ($modules->has($old)) {
                DB::table('program_modules')->where('id', $modules[$old]->id)->update([
                    'title' => $title, 'summary' => $summary, 'week_from' => $from, 'week_to' => $to, 'updated_at' => now(),
                ]);
            }
        }
        // "Client Handling" ran across the whole program and is not a phase. Removed when empty, else kept over all 52 weeks.
        if ($handling = $modules->get('Client Handling')) {
            if (DB::table('lessons')->where('program_module_id', $handling->id)->exists()) {
                DB::table('program_modules')->where('id', $handling->id)->update(['week_from' => 1, 'week_to' => 52, 'updated_at' => now()]);
            } else {
                DB::table('program_modules')->where('id', $handling->id)->delete();
            }
        }
        // Put the parts back in a clean 1, 2, 3 order.
        foreach (DB::table('program_modules')->where('program_id', $kap->id)->orderBy('week_from')->orderBy('sort')->orderBy('id')->get() as $i => $m) {
            DB::table('program_modules')->where('id', $m->id)->update(['sort' => $i + 1]);
        }
    }

    public function down(): void
    {
        // Not reversible: the old 16-week shape is gone.
    }
};
