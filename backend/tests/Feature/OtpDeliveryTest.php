<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** OTP_DRIVER=auto: email codes through Brevo, WhatsApp codes through the Cloud API, the log for anything not set up. */
class OtpDeliveryTest extends TestCase
{
    use RefreshDatabase;

    private function configure(bool $brevo = true, bool $whatsapp = true): void
    {
        config([
            'otp.driver' => 'auto',
            'otp.fixed_code' => null,
            'otp.brevo' => ['key' => $brevo ? 'brevo-test-key' : null, 'from' => 'codes@example.com', 'from_name' => 'Kitchen Auto Pilot'],
            'otp.whatsapp' => ['token' => $whatsapp ? 'wa-test-token' : null, 'phone_number_id' => '1234567890', 'template' => 'kap_login_code', 'language' => 'en'],
        ]);
    }

    public function test_an_email_code_goes_through_brevo(): void
    {
        $this->configure();
        Http::fake(['api.brevo.com/*' => Http::response(['messageId' => 'x'], 201)]);
        User::factory()->create(['email' => 'ravi@example.com']);

        $this->postJson('/api/v1/auth/otp/request', ['identifier' => 'ravi@example.com'])->assertOk();

        Http::assertSent(fn (Request $r) => $r->url() === 'https://api.brevo.com/v3/smtp/email'
            && $r->hasHeader('api-key', 'brevo-test-key')
            && $r['to'][0]['email'] === 'ravi@example.com'
            && preg_match('/^\d{6} is your Kitchen Auto Pilot code$/', $r['subject']));
    }

    public function test_a_phone_code_goes_through_whatsapp(): void
    {
        $this->configure();
        Http::fake(['graph.facebook.com/*' => Http::response(['messages' => [['id' => 'wamid']]], 200)]);
        User::factory()->create(['phone' => '+919876543210']);

        $this->postJson('/api/v1/auth/otp/request', ['identifier' => '9876543210'])->assertOk();

        Http::assertSent(fn (Request $r) => $r->url() === 'https://graph.facebook.com/v21.0/1234567890/messages'
            && $r->hasHeader('Authorization', 'Bearer wa-test-token')
            && $r['to'] === '919876543210'
            && $r['template']['name'] === 'kap_login_code'
            && preg_match('/^\d{6}$/', $r['template']['components'][0]['parameters'][0]['text']));
    }

    public function test_a_channel_without_keys_still_uses_the_log(): void
    {
        $this->configure(brevo: true, whatsapp: false);
        Http::fake();
        User::factory()->create(['phone' => '+919876543210']);

        $this->postJson('/api/v1/auth/otp/request', ['identifier' => '9876543210'])->assertOk();
        Http::assertNothingSent();
    }

    public function test_a_failed_send_says_so_and_can_be_retried_at_once(): void
    {
        $this->configure();
        // Brevo fails once, then works
        Http::fake(['api.brevo.com/*' => Http::sequence()->push(['message' => 'down'], 500)->push(['messageId' => 'x'], 201)]);
        User::factory()->create(['email' => 'ravi@example.com']);

        $this->postJson('/api/v1/auth/otp/request', ['identifier' => 'ravi@example.com'])
            ->assertStatus(503)->assertJsonPath('message', fn ($m) => str_contains($m, 'could not send'));

        // No 30 s cool-down after a failure
        $this->postJson('/api/v1/auth/otp/request', ['identifier' => 'ravi@example.com'])->assertOk();
    }
}
