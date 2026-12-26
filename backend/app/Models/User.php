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

#[Fillable(['name', 'email', 'phone', 'username', 'password', 'role', 'title', 'headline', 'city', 'state', 'lang', 'bio', 'avatar', 'is_active', 'referred_by'])]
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

    /** Fields a student fills on "Complete your profile" after signing in. The photo is optional. */
    public const PROFILE_FIELDS = ['name', 'phone', 'email', 'city', 'state', 'lang'];

    /** A student who still has to fill "Complete your profile". The team never has to. */
    public function needsProfile(): bool
    {
        if ($this->isTeam()) {
            return false;
        }
        foreach (self::PROFILE_FIELDS as $f) {
            if (blank($this->{$f})) {
                return true;
            }
        }

        return false;
    }

    /**
     * Full URL of the profile photo. Uploads live on the public disk under avatars/ and are served by the API
     * (GET /api/v1/avatars/{file}), so they work behind nginx without a storage link; /photos/... are bundled.
     */
    public function avatarUrl(): ?string
    {
        $a = $this->avatar;
        if (! $a) {
            return null;
        }
        if (preg_match('#^https?://#', $a)) {
            return $a;
        }
        if (str_starts_with($a, '/')) {
            return url($a);
        }

        return route('avatars.show', ['file' => basename($a)]);
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(Enrollment::class);
    }

    /** Courses this student asked our team to open. */
    public function courseRequests(): HasMany
    {
        return $this->hasMany(CourseRequest::class);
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
