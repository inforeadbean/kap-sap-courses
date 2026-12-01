<?php

namespace App\Services;

use App\Models\Installment;
use App\Models\Payment;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Keeps payments and the fee plan in step. A captured payment gets an invoice number and pays the student's
 * oldest open instalment it covers; when it stops being captured (refunded, failed, deleted) that instalment
 * opens again. Used by the admin console now and the Razorpay webhook later.
 */
class PaymentLedger
{
    /** GST on the amount, in whole rupees. */
    public function gst(int $amount): int
    {
        return (int) round($amount * Payment::GST_RATE);
    }

    /** Next invoice number for the Indian financial year of the date, e.g. RBH/26-27/0042. */
    public function nextInvoiceNo(Carbon $date): string
    {
        $d = $date->copy()->timezone('Asia/Kolkata');
        $start = $d->month >= 4 ? $d->year : $d->year - 1;
        $prefix = sprintf('RBH/%02d-%02d/', $start % 100, ($start + 1) % 100);

        $last = Payment::where('invoice_no', 'like', $prefix.'%')->pluck('invoice_no')
            ->merge(Installment::where('invoice_no', 'like', $prefix.'%')->pluck('invoice_no'))
            ->map(fn (string $no) => (int) substr($no, strlen($prefix)))
            ->max() ?? 0;

        return $prefix.str_pad((string) ($last + 1), 4, '0', STR_PAD_LEFT);
    }

    /** Call after a payment is created or changed. */
    public function sync(Payment $payment): Payment
    {
        return DB::transaction(function () use ($payment) {
            if ($payment->status === 'captured') {
                if (! $payment->invoice_no) {
                    $payment->invoice_no = $this->nextInvoiceNo($payment->paid_at);
                }
                if (! $payment->installment_id && $payment->enrollment_id) {
                    $open = Installment::where('enrollment_id', $payment->enrollment_id)
                        ->whereNull('paid_at')
                        ->where('amount', '<=', $payment->amount)
                        ->orderBy('due_date')
                        ->lockForUpdate()
                        ->first();
                    if ($open) {
                        $open->update(['paid_at' => $payment->paid_at, 'invoice_no' => $open->invoice_no ?? $payment->invoice_no]);
                        $payment->installment_id = $open->id;
                    }
                }
            } elseif ($payment->installment_id) {
                $this->reopen($payment);
                $payment->installment_id = null;
            }
            $payment->save();

            return $payment;
        });
    }

    /** Call before deleting a payment. */
    public function release(Payment $payment): void
    {
        if ($payment->installment_id) {
            $this->reopen($payment);
        }
    }

    private function reopen(Payment $payment): void
    {
        $inst = Installment::find($payment->installment_id);
        if ($inst) {
            $inst->update(['paid_at' => null, 'invoice_no' => $inst->invoice_no === $payment->invoice_no ? null : $inst->invoice_no]);
        }
    }
}
