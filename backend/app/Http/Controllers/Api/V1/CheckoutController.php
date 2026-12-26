<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Models\Program;
use App\Models\RazorpayOrder;
use App\Services\CourseCheckout;
use App\Services\Razorpay;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * Buy a course on the website with Razorpay Checkout:
 *  1. POST /checkout/{slug}/order   → a Razorpay order for the price + 18% GST, and what Checkout needs
 *  2. the browser opens Razorpay Checkout and the student pays
 *  3. POST /checkout/verify         → signature checked, payment read back from Razorpay, course opened
 *  POST /webhooks/razorpay (public) does step 3 too, so a closed tab after paying still opens the course.
 * The Android app does not sell (Google Play rules for digital goods): it keeps sending an enquiry.
 */
class CheckoutController extends Controller
{
    public function __construct(private Razorpay $razorpay, private CourseCheckout $checkout) {}

    public function order(Request $request, string $slug): JsonResponse
    {
        if (! $this->razorpay->enabled()) {
            return response()->json(['message' => 'Online payment is not switched on yet. Our team will call you.'], Response::HTTP_SERVICE_UNAVAILABLE);
        }
        $user = $request->user();
        $program = Program::where('slug', $slug)->where('is_published', true)->firstOrFail();
        if ($user->isTeam()) {
            return $this->refuse('Team accounts already see every course.');
        }
        if ($this->checkout->owns($user, $program)) {
            return response()->json(['message' => 'You already have this course.'], Response::HTTP_CONFLICT);
        }
        $batch = $this->checkout->batchFor($program);
        if ($program->kind === 'program' && ! $batch) {
            return $this->refuse('No batch is open to join yet. Our team will call you when the next one opens.');
        }
        if ($batch && $batch->seats > 0 && $batch->enrollments()->whereIn('status', ['active', 'pending'])->count() >= $batch->seats) {
            return $this->refuse("{$batch->name} is full. Our team will call you about the next batch.");
        }
        $amount = $this->checkout->price($program, $batch);
        if ($amount <= 0) {
            return $this->refuse('This course has no price yet. Our team will call you.');
        }
        $gst = (int) round($amount * Payment::GST_RATE);
        $paise = ($amount + $gst) * 100;

        try {
            $rp = $this->razorpay->createOrder($paise, 'u'.$user->id.'-'.now()->format('YmdHis'), [
                'user_id' => (string) $user->id,
                'course' => $program->slug,
                'batch' => (string) ($batch?->name ?? ''),
            ]);
        } catch (RuntimeException $e) {
            Log::warning('Razorpay order failed', ['error' => $e->getMessage(), 'course' => $program->slug]);

            return response()->json(['message' => 'Payment could not start: '.$e->getMessage()], Response::HTTP_BAD_GATEWAY);
        }

        $order = RazorpayOrder::create([
            'user_id' => $user->id,
            'program_id' => $program->id,
            'batch_id' => $batch?->id,
            'order_id' => $rp['id'],
            'amount' => $amount,
            'gst' => $gst,
            'total_paise' => $paise,
        ]);

        return response()->json(['data' => [
            'orderId' => $order->order_id,
            'keyId' => $this->razorpay->keyId(),
            'amountPaise' => $paise,
            'currency' => 'INR',
            'course' => $program->title,
            'batch' => $batch?->name,
            'testMode' => $this->razorpay->testMode(),
            'prefill' => array_filter(['name' => $user->name, 'email' => $user->email, 'contact' => $user->phone]),
        ]], Response::HTTP_CREATED);
    }

    public function verify(Request $request): JsonResponse
    {
        $data = $request->validate([
            'orderId' => ['required', 'string', 'max:60'],
            'paymentId' => ['required', 'string', 'max:60'],
            'signature' => ['required', 'string', 'max:200'],
        ]);
        $order = RazorpayOrder::with('program')->where('order_id', $data['orderId'])->where('user_id', $request->user()->id)->firstOrFail();
        if ($order->status !== 'paid') {
            if (! $this->razorpay->validCheckoutSignature($order->order_id, $data['paymentId'], $data['signature'])) {
                return $this->refuse('This payment could not be confirmed. If money was taken, our team will sort it out.');
            }
            try {
                $payment = $this->confirmedPayment($order, $data['paymentId']);
            } catch (RuntimeException $e) {
                return response()->json(['message' => $e->getMessage()], Response::HTTP_BAD_GATEWAY);
            }
            $order = $this->checkout->fulfil($order, $data['paymentId'], $payment['method'] ?? null);
        }

        return response()->json(['data' => ['slug' => $order->program->slug, 'kind' => $order->program->kind]]);
    }

    /** POST /webhooks/razorpay: payment.captured / order.paid. Answers 200 to everything it can't use, so Razorpay stops retrying. */
    public function webhook(Request $request): JsonResponse
    {
        if (! $this->razorpay->validWebhookSignature($request->getContent(), (string) $request->header('X-Razorpay-Signature'))) {
            return response()->json(['message' => 'Bad signature.'], Response::HTTP_BAD_REQUEST);
        }
        $event = (string) $request->input('event');
        $payment = $request->input('payload.payment.entity');
        if (! in_array($event, ['payment.captured', 'order.paid'], true) || ! is_array($payment) || ($payment['status'] ?? '') !== 'captured') {
            return response()->json(['data' => ['ignored' => true]]);
        }
        $order = RazorpayOrder::where('order_id', (string) ($payment['order_id'] ?? ''))->first();
        if (! $order || (int) ($payment['amount'] ?? 0) !== (int) $order->total_paise) {
            return response()->json(['data' => ['ignored' => true]]);
        }
        $this->checkout->fulfil($order, (string) $payment['id'], $payment['method'] ?? null);

        return response()->json(['data' => ['ok' => true]]);
    }

    /** @return array<string, mixed> The payment as Razorpay has it: for this order, full amount, captured. */
    private function confirmedPayment(RazorpayOrder $order, string $paymentId): array
    {
        $payment = $this->razorpay->payment($paymentId);
        if (($payment['order_id'] ?? null) !== $order->order_id || (int) ($payment['amount'] ?? 0) !== (int) $order->total_paise) {
            throw new RuntimeException('This payment does not match the order.');
        }
        if (($payment['status'] ?? '') === 'authorized') {
            $payment = $this->razorpay->capture($paymentId, (int) $order->total_paise);
        }
        if (($payment['status'] ?? '') !== 'captured') {
            throw new RuntimeException('The payment has not gone through yet.');
        }

        return $payment;
    }

    private function refuse(string $message): JsonResponse
    {
        return response()->json(['message' => $message], Response::HTTP_UNPROCESSABLE_ENTITY);
    }
}
