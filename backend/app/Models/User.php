<?php

namespace App\Models;

use App\Enums\Role;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;
use Laravel\Sanctum\HasApiTokens;

#[Fillable(['name', 'email', 'phone', 'username', 'password', 'role', 'title', 'headline', 'city', 'bio', 'avatar', 'is_active', 'referred_by'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'phone_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => Role::class,
            'is_active' => 'boolean',
        ];
    }

    public function isTeam(): bool
    {
        return $this->role->isTeam();
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(Enrollment::class);
    }

    public function posts(): HasMany
    {
        return $this->hasMany(Post::class);
    }

    /** People this user follows. */
    public function following(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'follows', 'follower_id', 'following_id')->withTimestamps();
    }

    /** People who follow this user. */
    public function followers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'follows', 'following_id', 'follower_id')->withTimestamps();
    }

    /** The member's own code for "Refer and earn", made the first time it is asked for (e.g. RITU4K2P). */
    public function referralCode(): string
    {
        if ($this->referral_code) {
            return $this->referral_code;
        }
        $stem = Str::upper(Str::limit(preg_replace('/[^A-Za-z]/', '', Str::ascii($this->name)) ?: 'KAP', 4, ''));
        do {
            $code = $stem.Str::upper(Str::random(4));
        } while (self::where('referral_code', $code)->exists());
        $this->forceFill(['referral_code' => $code])->save();

        return $code;
    }
}
