<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\DemoSeeder;
use Database\Seeders\EventSeeder;
use Database\Seeders\ProgramSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ClearDemoDataTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_removes_demo_data_and_keeps_the_super_admin_courses_and_real_event(): void
    {
        config(['team.seed_demo' => true]);
        $owner = User::factory()->create(['role' => 'super_admin', 'email' => 'owner@example.com']);
        $this->seed(ProgramSeeder::class);
        $this->seed(DemoSeeder::class);
        $this->seed(EventSeeder::class);
        $this->assertGreaterThan(0, DB::table('batches')->count());

        $this->artisan('app:clear-demo-data')->assertSuccessful();

        $this->assertSame(1, User::count());
        $this->assertTrue(User::whereKey($owner->id)->exists());
        $this->assertSame(0, DB::table('batches')->count());
        $this->assertSame(0, DB::table('payments')->count());
        $this->assertSame(0, DB::table('enrollments')->count());
        $this->assertSame(2, DB::table('programs')->count());
        $this->assertGreaterThan(0, DB::table('lessons')->count());
        $this->assertSame(['Mega Contract Kitchen Event 2026'], DB::table('events')->pluck('title')->all());
        $this->assertSame([], DB::select('PRAGMA foreign_key_check'));
    }

    public function test_seeding_adds_no_demo_data_unless_asked(): void
    {
        config(['team.seed_demo' => false]);
        $this->seed();

        $this->assertSame(0, DB::table('batches')->count());
        $this->assertSame(0, User::where('email', 'like', '%@redbean.test')->count());
        $this->assertSame(1, DB::table('events')->count());
    }
}
