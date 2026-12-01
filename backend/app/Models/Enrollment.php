<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['user_id', 'batch_id', 'status', 'fee_total', 'enrolled_at', 'final_passed_at'])]
class Enrollment extends Model
{
    protected function casts(): array
    {
        return ['enrolled_at' => 'datetime', 'final_passed_at' => 'datetime'];
    }

    /** A referred member joining a batch moves their referral from joined to enrolled. */
    protected static function booted(): void
    {
        static::saved(function (Enrollment $e) {
            if ($e->status === 'active') {
                Referral::where('referred_id', $e->user_id)->where('status', 'joined')->update(['status' => 'enrolled', 'enrolled_at' => now()]);
            }
        });
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class);
    }

    public function installments(): HasMany
    {
        return $this->hasMany(Installment::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    /** The agreed fee (whole rupees, before GST): the per-student figure if set, else the batch price. */
    public function feeTotal(): int
    {
        return $this->fee_total ?? (int) $this->batch->price;
    }
}
