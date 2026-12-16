<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Batch;
use App\Models\Doubt;
use App\Models\Enrollment;
use App\Models\Lead;
use App\Models\Payment;
use App\Models\Program;
use App\Models\User;
use Database\Seeders\ProgramSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** "Delete my account" from the app and the website, and how long a sign-in lasts. */
class DeleteAccountTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_needs_a_confirmation(): void
    {
        $me = User::factory()->create();
        $this->actingAs($me)->deleteJson('/api/v1/my/account')->assertUnprocessable()->assertJsonValidationErrors('confirm');
        $this->assertModelExists($me);
    }

    public function test_a_student_without_payments_is_removed_completely(): void
    {
        $me = User::factory()->create(['phone' => '+919811100001', 'email' => 'gone@example.com']);
        $token = $me->createToken('app')->plainTextToken;
        Doubt::create(['user_id' => $me->id, 'category' => 'Other', 'subject' => 'Hi', 'body' => 'Question']);
        Lead::create(['name' => 'Gone', 'email' => 'old@example.com', 'phone' => '+919811100001', 'source' => 'App']);
        Lead::create(['name' => 'Someone else', 'email' => 'other@example.com', 'phone' => '+919811100002', 'source' => 'App']);

        $this->withToken($token)->deleteJson('/api/v1/my/account', ['confirm' => true])->assertNoContent();

        $this->assertModelMissing($me);
        $this->assertSame(0, Doubt::count());
        $this->assertSame(['Someone else'], Lead::pluck('name')->all());
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/v1/me')->assertUnauthorized();
    }

    public function test_a_student_who_paid_keeps_only_an_anonymous_invoice_record(): void
    {
        $this->seed(ProgramSeeder::class);
        $program = Program::where('slug', 'kitchen-auto-pilot')->firstOrFail();
        $batch = Batch::create(['program_id' => $program->id, 'name' => 'Batch 01', 'start_date' => now()->toDateString(), 'end_date' => now()->addWeeks(52)->toDateString(), 'seats' => 40, 'price' => 675000, 'status' => 'running']);
        $me = User::factory()->create(['name' => 'Ritu Sharma', 'phone' => '+919811100003', 'email' => 'ritu@example.com', 'username' => 'ritu', 'password' => 'secret-pass', 'city' => 'Lucknow']);
        $e = Enrollment::create(['user_id' => $me->id, 'batch_id' => $batch->id, 'status' => 'active', 'enrolled_at' => now()]);
        Payment::create(['user_id' => $me->id, 'enrollment_id' => $e->id, 'amount' => 25000, 'gst' => 4500, 'method' => 'UPI', 'status' => 'captured', 'paid_at' => now()]);

        $this->actingAs($me)->deleteJson('/api/v1/my/account', ['confirm' => true])->assertNoContent();

        $shell = $me->fresh();
        $this->assertNotNull($shell);
        $this->assertSame('Deleted account', $shell->name);
        $this->assertNull($shell->phone);
        $this->assertNull($shell->email);
        $this->assertNull($shell->username);
        $this->assertNull($shell->password);
        $this->assertNull($shell->city);
        $this->assertFalse($shell->is_active);
        $this->assertSame(1, Payment::where('user_id', $me->id)->count());

        // The old details are free again and can't sign in to the shell.
        $this->postJson('/api/v1/auth/password/login', ['username' => 'ritu', 'password' => 'secret-pass'])->assertStatus(422);
    }

    public function test_team_accounts_cannot_delete_themselves(): void
    {
        $admin = User::factory()->team(Role::Admin)->create();
        $this->actingAs($admin)->deleteJson('/api/v1/my/account', ['confirm' => true])->assertForbidden();
        $this->assertModelExists($admin);
    }

    public function test_a_sign_in_expires_after_90_days(): void
    {
        $me = User::factory()->create();
        $token = $me->createToken('app')->plainTextToken;
        $this->withToken($token)->getJson('/api/v1/me')->assertOk();

        $this->travel(91)->days();
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/v1/me')->assertUnauthorized();
    }
}
