<?php

namespace App\Services;

use App\Models\Batch;
use App\Models\Enrollment;
use App\Models\Payment;
use App\Models\Program;
use App\Models\RazorpayOrder;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Buying a course online. The price is the same one the course card shows: a cohort program sells at its next
 * upcoming batch's price (the program price when there is none), a self-paced course at its own price; 18% GST
 * on top. A paid cohort program puts the student in that batch (or the running one when none is upcoming).
 */
class CourseCheckout
{
    public function __construct(private PaymentLedger $ledger) {}

    /** The batch a buyer of this cohort program joins, or null (self-paced, or no batch to join). */
    public function batchFor(Program $program): ?Batch
    {
        if ($program->kind !== 'program') {
            return null;
        }

        return Batch::where('program_id', $program->id)->where('status', 'upcoming')->whereDate('start_date', '>=', today())->orderBy('start_date')->first()
            ?? Batch::where('program_id', $program->id)->where('status', 'running')->orderByDesc('start_date')->first();
    }

    /** Price before GST, in whole rupees (0 = not for sale online). */
    public function price(Program $program, ?Batch $batch): int
    {
        return (int) (($batch?->price ?: null) ?? $program->price ?? 0);
    }

    public function owns(User $user, Program $program): bool
    {
        if ($program->kind === 'program') {
            return Enrollment::where('user_id', $user->id)->whereIn('status', ['active', 'completed'])
                ->whereHas('batch', fn ($q) => $q->where('program_id', $program->id))->exists();
        }

        return RazorpayOrder::where('user_id', $user->id)->where('program_id', $program->id)->where('status', 'paid')->exists();
    }

    /**
     * Record a payment Razorpay has confirmed. Safe to call twice (the browser and the webhook both report it):
     * the second call finds the order paid and changes nothing.
     */
    public function fulfil(RazorpayOrder $order, string $paymentId, ?string $method): RazorpayOrder
    {
        return DB::transaction(function () use ($order, $paymentId, $method) {
            $order = RazorpayOrder::whereKey($order->id)->lockForUpdate()->firstOrFail();
            if ($order->status === 'paid') {
                return $order;
            }
            $program = Program::findOrFail($order->program_id);

            $enrollment = null;
            if ($program->kind === 'program' && $order->batch_id) {
                $enrollment = Enrollment::firstOrNew(['user_id' => $order->user_id, 'batch_id' => $order->batch_id]);
                $enrollment->fill([
                    'status' => 'active',
                    'fee_total' => $order->amount,
                    'enrolled_at' => $enrollment->enrolled_at ?? now(),
                ])->save();
            }

            $payment = $this->ledger->sync(new Payment([
                'user_id' => $order->user_id,
                'enrollment_id' => $enrollment?->id,
                'amount' => $order->amount,
                'gst' => $order->gst,
                'method' => $this->method($method),
                'status' => 'captured',
                'razorpay_order_id' => $order->order_id,
                'razorpay_payment_id' => $paymentId,
                'paid_at' => now(),
            ]));

            $order->update(['status' => 'paid', 'payment_id' => $paymentId, 'payment_record_id' => $payment->id, 'paid_at' => now()]);

            return $order;
        });
    }

    private function method(?string $razorpay): string
    {
        return match ($razorpay) {
            'upi' => 'UPI',
            'card' => 'Card',
            'netbanking' => 'Netbanking',
            'emi', 'cardless_emi' => 'EMI',
            'wallet' => 'Wallet',
            default => 'Razorpay',
        };
    }
}
