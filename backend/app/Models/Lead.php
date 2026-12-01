<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['name', 'email', 'phone', 'city', 'business_goals', 'source', 'status', 'assigned_to', 'notes'])]
class Lead extends Model
{
    /** The statuses the admin console uses. */
    public const STATUSES = ['new', 'contacted', 'approved', 'rejected'];

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }
}
