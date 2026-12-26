<?php

namespace Tests\Feature;

use App\Models\Batch;
use App\Models\Enrollment;
use App\Models\Payment;
use App\Models\Program;
use App\Models\RazorpayOrder;
use App\Models\User;
use Database\Seeders\ProgramSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Buying a course on the website with Razorpay (test keys); the course opens after a confirmed payment. */
class CheckoutTest extends TestCase
{
    use RefreshDatabase;

    private const SECRET = 'test_secret_123';

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.razorpay' => ['key_id' => 'rzp_test_abc', 'key_secret' => self::SECRET, 'webhook_secret' => 'whsec_1']]);
        $this->seed(ProgramSeeder::class);
    }

    private function kapBatch(): Batch
    {
        $kap = Program::where('slug', ProgramSeeder::KAP)->first();

        return Batch::create(['program_id' => $kap->id, 'name' => 'Batch 01', 'start_date' => today()->addWeek(), 'end_date' => today()->addWeeks(53), 'seats' => 30, 'price' => 675000, 'status' => 'upcoming']);
    }

    private function fakeRazorpay(string $status = 'captured', int $paise = 79650000): void
    {
        Http::fake([
            'api.razorpay.com/v1/orders' => Http::response(['id' => 'order_T1', 'amount' => $paise, 'status' => 'created']),
            'api.razorpay.com/v1/payments/pay_T1' => Http::response(['id' => 'pay_T1', 'order_id' => 'order_T1', 'amount' => $paise, 'status' => $status, 'method' => 'upi']),
            'api.razorpay.com/v1/payments/pay_T1/capture' => Http::response(['id' => 'pay_T1', 'order_id' => 'order_T1', 'amount' => $paise, 'status' => 'captured', 'method' => 'upi']),
            'www.youtube.com/*' => Http::response('<feed xmlns="http://www.w3.org/2005/Atom"></feed>'),
        ]);
    }

    public function test_student_buys_kap_and_joins_the_next_batch(): void
    {
        $batch = $this->kapBatch();
        $this->fakeRazorpay();
        $student = User::factory()->create();
        Sanctum::actingAs($student);

        $order = $this->postJson('/api/v1/checkout/kitchen-auto-pilot/order')->assertCreated()->json('data');
        $this->assertSame('order_T1', $order['orderId']);
        $this->assertSame(79650000, $order['amountPaise']); // 6,75,000 + 18% GST
        $this->assertSame('rzp_test_abc', $order['keyId']);
        $this->assertTrue($order['testMode']);
        Http::assertSent(fn ($r) => $r->url() === 'https://api.razorpay.com/v1/orders' && $r['amount'] === 79650000);

        // A forged signature is refused.
        $this->postJson('/api/v1/checkout/verify', ['orderId' => 'order_T1', 'paymentId' => 'pay_T1', 'signature' => 'nope'])->assertStatus(422);
        $this->assertSame(0, Enrollment::count());

        $sig = hash_hmac('sha256', 'order_T1|pay_T1', self::SECRET);
        $this->postJson('/api/v1/checkout/verify', ['orderId' => 'order_T1', 'paymentId' => 'pay_T1', 'signature' => $sig])
            ->assertOk()->assertJsonPath('data.slug', 'kitchen-auto-pilot');

        $enrollment = Enrollment::where('user_id', $student->id)->firstOrFail();
        $this->assertSame($batch->id, $enrollment->batch_id);
        $this->assertSame('active', $enrollment->status);
        $payment = Payment::where('razorpay_payment_id', 'pay_T1')->firstOrFail();
        $this->assertSame(675000, $payment->amount);
        $this->assertSame(121500, $payment->gst);
        $this->assertSame('UPI', $payment->method);
        $this->assertSame('captured', $payment->status);
        $this->assertNotNull($payment->invoice_no);

        // Reported again (another tab, or the webhook): nothing doubles.
        $this->postJson('/api/v1/checkout/verify', ['orderId' => 'order_T1', 'paymentId' => 'pay_T1', 'signature' => $sig])->assertOk();
        $this->assertSame(1, Payment::count());
        // Now it is owned: no second order, and Home shows it open.
        $this->postJson('/api/v1/checkout/kitchen-auto-pilot/order')->assertStatus(409);
        $row = collect($this->getJson('/api/v1/home')->assertOk()->json('data.featured'))->firstWhere('slug', 'kitchen-auto-pilot');
        $this->assertTrue($row['owned']);
        $this->assertFalse($row['payOnline']);
    }

    public function test_an_authorised_payment_is_captured_and_the_webhook_also_opens_the_course(): void
    {
        $this->kapBatch();
        $this->fakeRazorpay('authorized');
        $student = User::factory()->create();
        Sanctum::actingAs($student);
        $this->postJson('/api/v1/checkout/kitchen-auto-pilot/order')->assertCreated();
        $sig = hash_hmac('sha256', 'order_T1|pay_T1', self::SECRET);
        $this->postJson('/api/v1/checkout/verify', ['orderId' => 'order_T1', 'paymentId' => 'pay_T1', 'signature' => $sig])->assertOk();
        Http::assertSent(fn ($r) => str_ends_with($r->url(), '/payments/pay_T1/capture'));
        $this->assertSame('paid', RazorpayOrder::first()->status);

        // Webhook for a second student who closed the tab right after paying.
        $other = User::factory()->create();
        RazorpayOrder::create(['user_id' => $other->id, 'program_id' => RazorpayOrder::first()->program_id, 'batch_id' => RazorpayOrder::first()->batch_id, 'order_id' => 'order_T2', 'amount' => 675000, 'gst' => 121500, 'total_paise' => 79650000]);
        $body = json_encode(['event' => 'payment.captured', 'payload' => ['payment' => ['entity' => ['id' => 'pay_T2', 'order_id' => 'order_T2', 'amount' => 79650000, 'status' => 'captured', 'method' => 'card']]]]);

        $this->call('POST', '/api/v1/webhooks/razorpay', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_X_RAZORPAY_SIGNATURE' => 'bad'], $body)->assertStatus(400);
        $this->call('POST', '/api/v1/webhooks/razorpay', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_X_RAZORPAY_SIGNATURE' => hash_hmac('sha256', $body, 'whsec_1')], $body)->assertOk();
        $this->assertTrue(Enrollment::where('user_id', $other->id)->where('status', 'active')->exists());
        $this->assertSame('Card', Payment::where('razorpay_payment_id', 'pay_T2')->value('method'));
    }

    public function test_refused_without_keys_without_a_batch_and_for_the_team(): void
    {
        $this->fakeRazorpay();
        Sanctum::actingAs(User::factory()->create());

        // No batch to join yet.
        $this->postJson('/api/v1/checkout/kitchen-auto-pilot/order')->assertStatus(422);

        config(['services.razorpay.key_id' => null]);
        $this->kapBatch();
        $this->postJson('/api/v1/checkout/kitchen-auto-pilot/order')->assertStatus(503);
        $row = collect($this->getJson('/api/v1/home')->assertOk()->json('data.featured'))->firstWhere('slug', 'kitchen-auto-pilot');
        $this->assertFalse($row['payOnline']);

        config(['services.razorpay.key_id' => 'rzp_test_abc']);
        Sanctum::actingAs(User::factory()->team(\App\Enums\Role::Admin)->create());
        $this->postJson('/api/v1/checkout/kitchen-auto-pilot/order')->assertStatus(422);
        Http::assertNotSent(fn ($r) => str_contains($r->url(), 'razorpay'));
    }
}
