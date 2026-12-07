<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

/** Checks from the Dec 7 audit: disabled accounts, switched-off parts, trusted proxies, login limits. */
class AccessHardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_disabled_account_is_refused_even_with_an_old_token(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('web')->plainTextToken;
        $this->withToken($token)->getJson('/api/v1/me')->assertOk();

        $user->update(['is_active' => false]);
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/v1/me')->assertForbidden();
        $this->withToken($token)->getJson('/api/v1/my/certificates')->assertForbidden();
    }

    public function test_a_disabled_coach_cannot_mark_the_final_test(): void
    {
        $coach = User::factory()->team(Role::Coach)->create(['is_active' => false]);
        $this->actingAs($coach)->postJson('/api/v1/admin/enrollments/1/final-passed', ['passed' => true])->assertForbidden();
    }

    public function test_community_routes_answer_404_while_switched_off(): void
    {
        config(['features.community' => false]);
        $user = User::factory()->create();

        foreach (['/api/v1/community/feed', '/api/v1/network', '/api/v1/chat', '/api/v1/shorts', '/api/v1/coach', '/api/v1/my/referral'] as $path) {
            $this->actingAs($user)->getJson($path)->assertNotFound();
        }
        $this->actingAs($user)->postJson('/api/v1/community/posts', ['body' => 'hello'])->assertNotFound();
        // Events stay open: the app shows them on Home.
        $this->actingAs($user)->getJson('/api/v1/events')->assertOk();
    }

    public function test_a_forwarded_ip_is_only_believed_from_a_trusted_proxy(): void
    {
        config(['app.trusted_proxies' => '127.0.0.1']);
        Route::get('/__ip', fn (Request $r) => $r->ip());

        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.9'])->withHeader('X-Forwarded-For', '1.2.3.4')->get('/__ip')->assertSee('203.0.113.9');
        $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])->withHeader('X-Forwarded-For', '1.2.3.4')->get('/__ip')->assertSee('1.2.3.4');
    }

    public function test_otp_requests_for_one_number_are_capped_however_it_is_written_and_whatever_the_ip(): void
    {
        User::factory()->create(['phone' => '+919876543210']);
        $forms = ['9876543210', '+91 98765 43210', '09876543210', '+919876543210', '98765-43210'];

        // Ten an hour for one number, from any mix of addresses and spellings (the 30 s resend wait may answer 429 too).
        for ($i = 0; $i < 10; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => "198.51.100.{$i}"])
                ->postJson('/api/v1/auth/otp/request', ['identifier' => $forms[$i % 5]]);
        }
        $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.200'])
            ->postJson('/api/v1/auth/otp/request', ['identifier' => '9876543210'])
            ->assertStatus(429)->assertHeader('X-RateLimit-Limit', '10');
    }
}
