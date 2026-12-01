<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** An event members can come to (in a city or online). Shown at the top of Home while it is upcoming. */
#[Fillable(['title', 'subtitle', 'description', 'starts_at', 'ends_at', 'is_online', 'venue', 'address', 'city', 'map_url', 'poster', 'speaker_name', 'speaker_title', 'speaker_photo', 'phones', 'register_url', 'is_published', 'created_by'])]
class Event extends Model
{
    protected function casts(): array
    {
        return ['starts_at' => 'datetime', 'ends_at' => 'datetime', 'is_online' => 'boolean', 'is_published' => 'boolean', 'phones' => 'array', 'interested_count' => 'integer'];
    }
}
