<?php

namespace Tests\Feature;

use App\Models\Program;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** The data migration that moves an existing 16-week KAP database to the 52-week, 5-phase course. */
class ReshapeKapMigrationTest extends TestCase
{
    use RefreshDatabase;

    private function run52(): void
    {
        (require base_path('database/migrations/2026_12_08_120000_reshape_kap_to_52_weeks.php'))->up();
    }

    private function oldKap(): Program
    {
        $kap = Program::create([
            'title' => 'Kitchen Auto Pilot', 'slug' => 'kitchen-auto-pilot', 'duration_weeks' => 16, 'kind' => 'program', 'price' => 150000,
            'tagline' => 'A 4-month practical program to set up a contract kitchen that runs itself, by Bobby Singh.',
        ]);
        foreach ([['Kitchen Setup', 1, 4], ['SOPs & Food Safety', 5, 8], ['Costing & Control', 9, 12], ['Team on Auto Pilot', 13, 16], ['Client Handling', 1, 16], ['Certification & Practice', 16, 16]] as $i => [$t, $a, $b]) {
            $kap->modules()->create(['title' => $t, 'sort' => $i + 1, 'week_from' => $a, 'week_to' => $b]);
        }
        $kap->modules()->where('title', 'Kitchen Setup')->first()->lessons()->create(['title' => 'Designing a kitchen that runs itself', 'type' => 'video', 'sort' => 1, 'week' => 1]);

        return $kap;
    }

    public function test_old_program_becomes_five_phases_and_keeps_its_lesson(): void
    {
        $kap = $this->oldKap();
        $lessonId = $kap->lessons()->first()->id;

        $this->run52();

        $kap->refresh();
        $this->assertSame(52, $kap->duration_weeks);
        $this->assertSame(675000, $kap->price);
        $this->assertStringContainsString('104 hours', $kap->tagline);
        $parts = $kap->modules()->orderBy('sort')->get();
        $this->assertSame(['Foundation', 'Operations', 'Management', 'Autopilot', 'Practice'], $parts->pluck('title')->all());
        $this->assertSame([[1, 12], [13, 24], [25, 36], [37, 48], [49, 52]], $parts->map(fn ($m) => [$m->week_from, $m->week_to])->all());
        $this->assertSame([1, 2, 3, 4, 5], $parts->pluck('sort')->all());
        $this->assertSame($lessonId, $parts[0]->lessons()->first()->id); // same lesson row, so progress stays
    }

    public function test_it_is_safe_to_run_twice_and_leaves_team_edits_alone(): void
    {
        $kap = $this->oldKap();
        $this->run52();
        $kap->refresh()->update(['price' => 700000, 'tagline' => 'Our own line']);

        $this->run52();

        $kap->refresh();
        $this->assertSame(700000, $kap->price);
        $this->assertSame('Our own line', $kap->tagline);
        $this->assertSame(5, $kap->modules()->count());
    }

    public function test_a_client_handling_part_with_lessons_is_kept(): void
    {
        $kap = $this->oldKap();
        $kap->modules()->where('title', 'Client Handling')->first()->lessons()->create(['title' => 'Monthly review', 'type' => 'video', 'sort' => 1]);

        $this->run52();

        $this->assertSame(6, $kap->modules()->count());
        $kept = $kap->modules()->where('title', 'Client Handling')->first();
        $this->assertSame([1, 52], [$kept->week_from, $kept->week_to]);
    }

    public function test_sales_auto_pilot_placeholder_price_is_replaced_and_a_real_price_is_not(): void
    {
        Program::create(['title' => 'Sales Auto Pilot', 'slug' => 'sales-auto-pilot', 'duration_weeks' => 6, 'kind' => 'short', 'price' => 9999]);
        $this->run52();
        $this->assertSame(750000, Program::where('slug', 'sales-auto-pilot')->value('price'));

        DB::table('programs')->where('slug', 'sales-auto-pilot')->update(['price' => 800000]);
        $this->run52();
        $this->assertSame(800000, Program::where('slug', 'sales-auto-pilot')->value('price'));
    }
}
