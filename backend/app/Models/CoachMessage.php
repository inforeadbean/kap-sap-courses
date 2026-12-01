<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** One turn of a member's chat with the AI coach (role user or assistant). */
#[Fillable(['user_id', 'role', 'content', 'input_tokens', 'output_tokens'])]
class CoachMessage extends Model
{
}
