<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** follower_id follows following_id. */
#[Fillable(['follower_id', 'following_id'])]
class Follow extends Model
{
}
