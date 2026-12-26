<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A student asking for a locked course. Approved = the whole course is open to them (see CourseAccess). */
#[Fillable(['user_id', 'program_id', 'status', 'note', 'reply', 'batch_id', 'requested_at', 'decided_at', 'decided_by'])]
class CourseRequest extends Model
{
    public const PENDING = 'pending';

    public const APPROVED = 'approved';

    public const REJECTED = 'rejected';

    public const REVOKED = 'revoked';

    protected function casts(): array
    {
        return ['requested_at' => 'datetime', 'decided_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function program(): BelongsTo
    {
        return $this->belongsTo(Program::class);
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class);
    }

    public function decider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decided_by');
    }

    /** What the student sees about their request. */
    public function toStudentArray(): array
    {
        return [
            'status' => $this->status,
            'requestedAt' => $this->requested_at->toIso8601String(),
            'reply' => $this->reply,
        ];
    }
}
