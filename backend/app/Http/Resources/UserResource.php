<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\User */
class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'role' => $this->role->value,
            'avatar' => $this->avatarUrl(),
            'city' => $this->city,
            'state' => $this->state,
            'lang' => $this->lang,
            // A proven number / email is the student's sign-in, so "Complete your profile" shows it read-only.
            'phoneVerified' => $this->phone_verified_at !== null,
            'emailVerified' => $this->email_verified_at !== null,
            'needsProfile' => $this->needsProfile(),
        ];
    }
}
