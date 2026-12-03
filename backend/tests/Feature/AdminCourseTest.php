<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Lesson;
use App\Models\Program;
use App\Models\User;
use Database\Seeders\ProgramSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminCourseTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $coach;

    private User $student;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(ProgramSeeder::class);
        $this->admin = User::factory()->team(Role::Admin)->create();
        $this->coach = User::factory()->team(Role::Coach)->create();
        $this->student = User::factory()->create();
    }

    private function draft(array $overrides = []): array
    {
        return array_merge([
            'title' => 'Menu Engineering Basics',
            'tagline' => 'Price every dish so the kitchen makes money.',
            'description' => 'A short course.',
            'level' => 'Beginner',
            'coachId' => $this->admin->id,
            'publish' => true,
            'cover' => '/photos/sector-corporate.webp',
            'startsAt' => now()->toIso8601String(),
            'endsAt' => now()->addWeeks(4)->toIso8601String(),
            'modules' => [[
                'title' => 'Start here',
                'lessons' => [
                    ['title' => 'Why menus leak money', 'releaseAt' => now()->toIso8601String(), 'isPreview' => true, 'fileName' => null],
                    ['title' => 'Cost every plate', 'releaseAt' => now()->addWeek()->toIso8601String(), 'isPreview' => false, 'fileName' => null],
                ],
            ]],
        ], $overrides);
    }

    public function test_team_lists_and_opens_courses_but_students_cannot(): void
    {
        $this->getJson('/api/v1/admin/courses')->assertUnauthorized();
        $this->actingAs($this->student)->getJson('/api/v1/admin/courses')->assertForbidden();

        $res = $this->actingAs($this->coach)->getJson('/api/v1/admin/courses')->assertOk();
        $slugs = collect($res->json('data'))->pluck('slug');
        $this->assertTrue($slugs->contains(ProgramSeeder::KAP));
        $this->assertTrue($slugs->contains(ProgramSeeder::SAP));
        $kap = collect($res->json('data'))->firstWhere('slug', ProgramSeeder::KAP);
        $this->assertTrue($kap['builtIn']);
        $this->assertSame('published', $kap['status']);
        $this->assertNotEmpty($kap['modules']);

        $this->actingAs($this->coach)->getJson('/api/v1/admin/courses/'.ProgramSeeder::SAP)->assertOk()->assertJsonPath('data.slug', ProgramSeeder::SAP);
        $this->actingAs($this->coach)->getJson('/api/v1/admin/programs/'.ProgramSeeder::KAP.'/modules')->assertOk();
        $this->actingAs($this->coach)->getJson('/api/v1/admin/courses/nope')->assertNotFound();
    }

    public function test_publish_rules_for_built_in_courses(): void
    {
        $this->actingAs($this->coach)->patchJson('/api/v1/admin/courses/'.ProgramSeeder::SAP, ['publish' => false])->assertForbidden();
        $this->actingAs($this->admin)->patchJson('/api/v1/admin/courses/'.ProgramSeeder::KAP, ['publish' => false])->assertUnprocessable();
        $this->actingAs($this->admin)->patchJson('/api/v1/admin/courses/'.ProgramSeeder::SAP, ['publish' => false])->assertOk();
        $this->assertFalse(Program::where('slug', ProgramSeeder::SAP)->first()->is_published);
        $this->actingAs($this->admin)->deleteJson('/api/v1/admin/courses/'.ProgramSeeder::SAP)->assertUnprocessable();
    }

    public function test_built_in_course_details_change_but_lessons_stay(): void
    {
        $lessons = Lesson::count();
        $this->actingAs($this->admin)->patchJson('/api/v1/admin/courses/'.ProgramSeeder::KAP, [
            'title' => 'Kitchen Auto Pilot',
            'tagline' => 'The 16-week program that sets up a kitchen that runs itself.',
            'description' => 'Updated.',
            'level' => 'Advanced',
            'coachId' => $this->admin->id,
            'publish' => true,
            'cover' => '/photos/course-kap.webp',
        ])->assertOk();
        $kap = Program::where('slug', ProgramSeeder::KAP)->first();
        $this->assertSame('/photos/course-kap.webp', $kap->cover);
        $this->assertSame($lessons, Lesson::count());

        $this->actingAs($this->admin)->patchJson('/api/v1/admin/courses/'.ProgramSeeder::KAP, [
            'title' => 'Kitchen Auto Pilot', 'tagline' => 'A tagline long enough.', 'level' => 'Advanced',
            'coachId' => $this->admin->id, 'publish' => true, 'cover' => 'https://evil.example/x.png',
        ])->assertUnprocessable();
    }

    public function test_admin_creates_edits_and_deletes_a_course(): void
    {
        $res = $this->actingAs($this->admin)->postJson('/api/v1/admin/courses', $this->draft())->assertCreated();
        $slug = $res->json('data.slug');
        $this->assertSame('menu-engineering-basics', $slug);

        $course = $this->actingAs($this->admin)->getJson("/api/v1/admin/courses/{$slug}")->assertOk()->json('data');
        $this->assertFalse($course['builtIn']);
        $this->assertSame('short', $course['kind']);
        $this->assertCount(2, $course['modules'][0]['lessons']);

        // Edit: rename the first lesson (kept by id), drop the second, add a new module.
        $first = $course['modules'][0];
        $edit = $this->draft([
            'title' => 'Menu Engineering',
            'modules' => [
                ['id' => $first['id'], 'title' => 'Start here', 'lessons' => [
                    ['id' => $first['lessons'][0]['id'], 'title' => 'Why menus leak cash', 'releaseAt' => now()->toIso8601String(), 'isPreview' => true, 'fileName' => null],
                ]],
                ['title' => 'Next steps', 'lessons' => [
                    ['title' => 'Plan the new menu', 'releaseAt' => now()->addWeeks(2)->toIso8601String(), 'isPreview' => false, 'fileName' => null],
                ]],
            ],
        ]);
        $this->actingAs($this->admin)->patchJson("/api/v1/admin/courses/{$slug}", $edit)->assertOk();
        $program = Program::where('slug', $slug)->first();
        $this->assertSame('Menu Engineering', $program->title);
        $this->assertSame(2, $program->modules()->count());
        $this->assertSame('Why menus leak cash', Lesson::find($first['lessons'][0]['id'])->title);
        $this->assertNull(Lesson::find($first['lessons'][1]['id']));

        $this->actingAs($this->coach)->deleteJson("/api/v1/admin/courses/{$slug}")->assertForbidden();
        $this->actingAs($this->admin)->deleteJson("/api/v1/admin/courses/{$slug}")->assertNoContent();
        $this->assertNull(Program::where('slug', $slug)->first());
    }

    public function test_a_fresh_live_seed_gives_every_course_the_owner_as_coach(): void
    {
        config(['team.super_admin' => ['name' => 'Bobby Singh', 'email' => 'owner@example.com', 'password' => 'secret-pass', 'phone' => null]]);
        $this->seed(\Database\Seeders\DatabaseSeeder::class);
        $owner = User::where('email', 'owner@example.com')->firstOrFail();
        $this->assertSame(0, Program::whereNull('coach_id')->count());
        $this->assertSame($owner->id, Program::where('slug', ProgramSeeder::KAP)->first()->coach_id);
    }
}
