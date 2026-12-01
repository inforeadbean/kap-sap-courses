<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One money movement: a manual entry by the team, or (later) a Razorpay capture. */
#[Fillable(['user_id', 'enrollment_id', 'installment_id', 'amount', 'gst', 'method', 'status', 'invoice_no', 'razorpay_order_id', 'razorpay_payment_id', 'paid_at', 'recorded_by'])]
class Payment extends Model
{
    public const METHODS = ['UPI', 'Card', 'Netbanking', 'EMI'];

    public const STATUSES = ['captured', 'pending', 'failed', 'refunded'];

    /** GST on course fees (18%). */
    public const GST_RATE = 0.18;

    protected function casts(): array
    {
        return ['paid_at' => 'datetime', 'amount' => 'integer', 'gst' => 'integer'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function enrollment(): BelongsTo
    {
        return $this->belongsTo(Enrollment::class);
    }

    public function installment(): BelongsTo
    {
        return $this->belongsTo(Installment::class);
    }
}
