<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** A notice for one person. Notices for everyone or a whole batch are Announcement rows. */
#[Fillable(['user_id', 'title', 'body', 'link'])]
class UserNotice extends Model {}
