<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['post_id', 'label', 'sort', 'votes_count'])]
class PollOption extends Model
{
    protected function casts(): array
    {
        return ['votes_count' => 'integer'];
    }
}
