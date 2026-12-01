<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A short tip video posted by a coach. The file lives on the private videos disk and plays through a signed URL. */
#[Fillable(['user_id', 'title', 'description', 'topic', 'video_path', 'cover', 'duration_sec', 'is_published'])]
class Short extends Model
{
    protected function casts(): array
    {
        return ['is_published' => 'boolean', 'views_count' => 'integer', 'likes_count' => 'integer'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
