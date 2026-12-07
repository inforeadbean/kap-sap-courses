<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class GoogleLoginTest extends TestCase
{
    use RefreshDatabase;

    private function google(array $over = [], int $status = 200): void
    {
        Http::fake(['oauth2.googleapis.com/*' => Http::response(array_merge([
            'iss' => 'https://accounts.google.com', 'aud' => 'test-client', 'exp' => (string) (time() + 600),
            'email' => 'Rohit@Example.com', 'email_verified' => 'true', 'name' => 'Rohit Sharma',
        ], $over), $status)]);
    }

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.google.client_id' => 'test-client']);
    }

    public function test_new_student_is_created_from_google(): void
    {
        $this->google();
        $this->postJson('/api/v1/auth/google', ['credential' => 'tok'])
            ->assertCreated()->assertJsonPath('data.user.name', 'Rohit Sharma')->assertJsonStructure(['data' => ['token']]);

        $u = User::where('email', 'rohit@example.com')->first();
        $this->assertSame(Role::Student, $u->role);
        $this->assertNull($u->phone);
        $this->assertNotNull($u->email_verified_at);
    }

    public function test_existing_student_signs_in_without_a_duplicate(): void
    {
        $this->google();
        User::create(['name' => 'Rohit', 'email' => 'rohit@example.com', 'phone' => '+919876543210', 'role' => Role::Student]);

        $this->postJson('/api/v1/auth/google', ['credential' => 'tok'])->assertOk();
        $this->assertSame(1, User::where('email', 'rohit@example.com')->count());
    }

    /** Someone registered with their own WhatsApp number and this email typed in: Google must not open that account. */
    public function test_an_account_with_an_unproven_email_and_a_proven_phone_is_not_opened_with_google(): void
    {
        $this->google();
        $u = User::create(['name' => 'Someone', 'email' => 'rohit@example.com', 'phone' => '+919876543210', 'role' => Role::Student]);
        $u->forceFill(['phone_verified_at' => now()])->save();

        $this->postJson('/api/v1/auth/google', ['credential' => 'tok'])->assertStatus(409);
        $this->assertSame(0, $u->tokens()->count());

        // Once the email is proven (email code, or entered by our team) Google works.
        $u->forceFill(['email_verified_at' => now()])->save();
        $this->postJson('/api/v1/auth/google', ['credential' => 'tok'])->assertOk();
    }

    public function test_team_and_disabled_accounts_are_refused(): void
    {
        $this->google();
        $u = User::create(['name' => 'Coach', 'email' => 'rohit@example.com', 'role' => Role::Coach]);
        $this->postJson('/api/v1/auth/google', ['credential' => 'tok'])->assertStatus(422);

        $u->update(['role' => Role::Student, 'is_active' => false]);
        $this->postJson('/api/v1/auth/google', ['credential' => 'tok'])->assertStatus(403);
    }

    public function test_wrong_app_unverified_email_or_bad_token_is_refused(): void
    {
        $this->google(['aud' => 'someone-else']);
        $this->postJson('/api/v1/auth/google', ['credential' => 'tok'])->assertStatus(422);

        $this->google(['email_verified' => 'false']);
        $this->postJson('/api/v1/auth/google', ['credential' => 'tok'])->assertStatus(422);

        $this->google([], 400);
        $this->postJson('/api/v1/auth/google', ['credential' => 'tok'])->assertStatus(422);
        $this->assertSame(0, User::count());
    }

    public function test_it_says_so_when_google_is_not_set_up(): void
    {
        config(['services.google.client_id' => null]);
        $this->postJson('/api/v1/auth/google', ['credential' => 'tok'])->assertStatus(503);
    }
}
