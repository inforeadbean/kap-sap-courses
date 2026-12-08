<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\Otp\Identifier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * "Complete your profile" (asked once after the first sign-in, editable later from My profile):
 * name, WhatsApp number, email, city, state, language, and an optional photo.
 */
class ProfileController extends Controller
{
    /** PUT /my/details */
    public function update(Request $request): UserResource
    {
        /** @var User $me */
        $me = $request->user();
        $d = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:80'],
            'phone' => ['required', 'string', 'max:20'],
            'email' => ['required', 'email', 'max:120'],
            'city' => ['required', 'string', 'min:2', 'max:60'],
            'state' => ['required', 'string', Rule::in(config('profile.states'))],
            'lang' => ['required', Rule::in(['en', 'hi'])],
        ], [
            'state.in' => 'Pick your state from the list.',
        ]);

        $phone = Identifier::parse($d['phone']);
        if (! $phone?->isPhone()) {
            throw ValidationException::withMessages(['phone' => 'Enter your 10-digit WhatsApp number.']);
        }
        $email = mb_strtolower(trim($d['email']));

        // A proven number or email is how the student signs in, and the team's own details are managed by the
        // team, so those can't be swapped here (an unproven new value would let someone take over the sign-in).
        $this->guardChange($me, 'phone', $phone->value, 'Your WhatsApp number is your sign-in. Ask our team to change it.');
        $this->guardChange($me, 'email', $email, 'Your email is your sign-in. Ask our team to change it.');

        if (User::where('phone', $phone->value)->where('id', '!=', $me->id)->exists()) {
            throw ValidationException::withMessages(['phone' => 'Another account already uses this number. Sign in with it, or ask our team.']);
        }
        if (User::where('email', $email)->where('id', '!=', $me->id)->exists()) {
            throw ValidationException::withMessages(['email' => 'Another account already uses this email. Sign in with it, or ask our team.']);
        }

        $me->update([
            'name' => trim(preg_replace('/\s+/', ' ', $d['name'])),
            'phone' => $phone->value,
            'email' => $email,
            'city' => trim($d['city']),
            'state' => $d['state'],
            'lang' => $d['lang'],
        ]);

        return new UserResource($me->fresh());
    }

    /** POST /my/photo (multipart, field "photo") */
    public function photo(Request $request): UserResource
    {
        /** @var User $me */
        $me = $request->user();
        $request->validate([
            'photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120', 'dimensions:max_width=8000,max_height=8000'],
        ], [
            'photo.image' => 'Choose a photo (JPG, PNG or WebP).',
            'photo.mimes' => 'Choose a photo (JPG, PNG or WebP).',
            'photo.max' => 'This photo is too big. Pick one under 5 MB.',
        ]);

        $old = $me->avatar;
        $me->update(['avatar' => $request->file('photo')->store('avatars', 'public')]);
        $this->forget($old);

        return new UserResource($me->fresh());
    }

    /** DELETE /my/photo */
    public function removePhoto(Request $request): UserResource
    {
        /** @var User $me */
        $me = $request->user();
        $old = $me->avatar;
        $me->update(['avatar' => null]);
        $this->forget($old);

        return new UserResource($me->fresh());
    }

    /**
     * GET /avatars/{file}: the photo bytes. Public like any profile picture on an <img>; the name is a random
     * 40-character hash, so photos can't be listed or guessed.
     */
    public function show(string $file): BinaryFileResponse
    {
        $path = 'avatars/'.$file;
        abort_unless(Storage::disk('public')->exists($path), 404);

        return response()->file(Storage::disk('public')->path($path), [
            'Cache-Control' => 'public, max-age=31536000, immutable',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    private function guardChange(User $me, string $field, string $new, string $message): void
    {
        $locked = $me->isTeam() || $me->{$field.'_verified_at'} !== null;
        if ($locked && filled($me->{$field}) && $me->{$field} !== $new) {
            throw ValidationException::withMessages([$field => $message]);
        }
    }

    /** Deletes an earlier upload (never a bundled /photos/... file or an outside link). */
    private function forget(?string $path): void
    {
        if ($path && str_starts_with($path, 'avatars/')) {
            Storage::disk('public')->delete($path);
        }
    }
}
