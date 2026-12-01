<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** One-to-one chat between two members. user_a_id is always the smaller id. */
#[Fillable(['user_a_id', 'user_b_id', 'last_message_at'])]
class Conversation extends Model
{
    protected function casts(): array
    {
        return ['last_message_at' => 'datetime'];
    }

    /** The conversation between two members, made on first use. */
    public static function between(int $a, int $b): self
    {
        [$lo, $hi] = $a < $b ? [$a, $b] : [$b, $a];

        return self::firstOrCreate(['user_a_id' => $lo, 'user_b_id' => $hi]);
    }

    public function otherId(int $me): int
    {
        return $this->user_a_id === $me ? $this->user_b_id : $this->user_a_id;
    }

    public function userA(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_a_id');
    }

    public function userB(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_b_id');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(ChatMessage::class);
    }
}
