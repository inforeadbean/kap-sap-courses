<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Batch;
use App\Models\Enrollment;
use App\Models\Program;
use App\Models\User;
use Database\Seeders\ProgramSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** The team can open the student side (website portal and app) and see every course, without being in a batch. */
class TeamPreviewTest extends TestCase
{
    use RefreshDatabase;

    public function test_team_member_signs_in_with_password_and_sees_every_program_open(): void
    {
        $this->seed(ProgramSeeder::class);
        Http::fake(['www.youtube.com/*' => Http::response('<feed xmlns="http://www.w3.org/2005/Atom"></feed>')]);
        $kap = Program::where('slug', ProgramSeeder::KAP)->first();
        User::factory()->team(Role::SuperAdmin)->create(['username' => 'redbean', 'password' => 'secret123']);

        $token = $this->postJson('/api/v1/auth/password/login', ['username' => 'RedBean', 'password' => 'secret123'])
            ->assertOk()->json('data.token');

        $list = $this->withToken($token)->getJson('/api/v1/my/enrollments')->assertOk()->json('data');
        $this->assertCount(1, $list);
        $this->assertSame(ProgramSeeder::KAP, $list[0]['program']['slug']);
        $this->assertSame('Team preview', $list[0]['batch']['name']);
        $this->assertSame('active', $list[0]['status']);
        $this->assertSame($kap->duration_weeks, $list[0]['currentWeek']);
        $this->assertSame(0, $list[0]['batch']['seatsTaken']);

        // Every lesson of the program is open to the team.
        $modules = $this->withToken($token)->getJson("/api/v1/programs/{$kap->slug}/modules")->assertOk()->json('data');
        $lessons = collect($modules)->flatMap(fn ($m) => $m['lessons']);
        $this->assertNotEmpty($lessons);
        $this->assertTrue($lessons->every(fn ($l) => ! ($l['locked'] ?? false)));

        // Home shows both courses as open, not for sale.
        $home = $this->withToken($token)->getJson('/api/v1/home')->assertOk()->json('data.featured');
        $this->assertSame([true, true], array_column($home, 'owned'));

        // Nothing was written: no enrollment, no batch.
        $this->assertSame(0, Enrollment::count());
        $this->assertSame(0, Batch::count());
    }

    public function test_team_member_in_a_real_batch_sees_that_batch_and_students_get_no_preview(): void
    {
        $this->seed(ProgramSeeder::class);
        $kap = Program::where('slug', ProgramSeeder::KAP)->first();
        $batch = Batch::create(['program_id' => $kap->id, 'name' => 'Batch 01', 'start_date' => today()->subWeek(), 'end_date' => today()->addWeeks(51), 'seats' => 30, 'price' => 675000, 'status' => 'running']);
        $coach = User::factory()->team(Role::Coach)->create();
        Enrollment::create(['user_id' => $coach->id, 'batch_id' => $batch->id, 'status' => 'active', 'enrolled_at' => now()]);

        $this->actingAs($coach)->getJson('/api/v1/my/enrollments')->assertOk()->assertJsonPath('data.0.batch.name', 'Batch 01');
        $this->actingAs(User::factory()->create())->getJson('/api/v1/my/enrollments')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_disabled_team_member_cannot_sign_in_with_password(): void
    {
        User::factory()->team(Role::Admin)->create(['username' => 'old.admin', 'password' => 'secret123', 'is_active' => false]);

        $this->postJson('/api/v1/auth/password/login', ['username' => 'old.admin', 'password' => 'secret123'])->assertForbidden();
    }
}
