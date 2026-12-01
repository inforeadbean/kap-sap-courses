<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A community post: a normal post, a poll, or news from the team. */
#[Fillable(['user_id', 'kind', 'topic', 'body', 'image_path', 'is_pinned', 'is_hidden'])]
class Post extends Model
{
    public const KINDS = ['post', 'poll', 'news'];

    /** Topics members can file a post under. */
    public const TOPICS = [
        'Sales',
        'Kitchen & operations',
        'Hospital contracts',
        'Corporate canteens',
        'Compliance & FSSAI',
        'Hiring & staff',
        'Finance & costing',
        'Wins',
    ];

    protected function casts(): array
    {
        return ['is_pinned' => 'boolean', 'is_hidden' => 'boolean', 'likes_count' => 'integer', 'comments_count' => 'integer'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function likes(): HasMany
    {
        return $this->hasMany(PostLike::class);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(PostComment::class);
    }

    public function options(): HasMany
    {
        return $this->hasMany(PollOption::class)->orderBy('sort');
    }

    public function votes(): HasMany
    {
        return $this->hasMany(PollVote::class);
    }

    public function reports(): HasMany
    {
        return $this->hasMany(PostReport::class);
    }
}
