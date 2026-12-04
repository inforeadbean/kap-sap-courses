<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Doubt;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminDoubtTest extends TestCase
{
    use RefreshDatabase;

    public function test_team_answers_and_deletes_questions_students_cannot(): void
    {
        $student = User::factory()->create();
        $coach = User::factory()->team(Role::Coach)->create();
        $doubt = Doubt::create(['user_id' => $student->id, 'category' => 'Business', 'subject' => 'Cost-plus?', 'body' => 'How do I price it?']);

        $this->actingAs($student)->postJson("/api/v1/admin/doubts/{$doubt->id}/answer", ['body' => 'Hi'])->assertForbidden();
        $this->actingAs($coach)->postJson("/api/v1/admin/doubts/{$doubt->id}/answer", ['body' => ''])->assertUnprocessable();

        $this->actingAs($coach)->postJson("/api/v1/admin/doubts/{$doubt->id}/answer", ['body' => 'Use a management fee plus actual food cost.'])
            ->assertOk()->assertJsonPath('data.status', 'answered');
        $this->assertSame($coach->id, $doubt->fresh()->answered_by);

        // The student sees the answer in "My questions".
        $mine = $this->actingAs($student)->getJson('/api/v1/my/doubts')->assertOk()->json('data');
        $this->assertSame('answered', $mine[0]['status']);

        $this->actingAs($student)->deleteJson("/api/v1/admin/doubts/{$doubt->id}")->assertForbidden();
        $this->actingAs($coach)->deleteJson("/api/v1/admin/doubts/{$doubt->id}")->assertNoContent();
        $this->assertNull(Doubt::find($doubt->id));
    }
}
