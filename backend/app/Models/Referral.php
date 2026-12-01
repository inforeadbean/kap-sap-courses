<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** referrer_id brought referred_id in. Status moves from joined to enrolled when they join a batch. */
#[Fillable(['referrer_id', 'referred_id', 'status', 'enrolled_at'])]
class Referral extends Model
{
    protected function casts(): array
    {
        return ['enrolled_at' => 'datetime'];
    }

    public function referred(): BelongsTo
    {
        return $this->belongsTo(User::class, 'referred_id');
    }
}
