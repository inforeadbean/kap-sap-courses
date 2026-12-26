<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** One phone that gets push notifications (its Firebase token), for the person signed in on it. */
#[Fillable(['user_id', 'token', 'platform'])]
class PushToken extends Model {}
