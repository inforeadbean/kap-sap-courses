<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\AdminLoginRequest;
use App\Http\Requests\Auth\GoogleLoginRequest;
use App\Http\Requests\Auth\OtpRequestRequest;
use App\Http\Requests\Auth\PasswordLoginRequest;
use App\Http\Requests\Auth\RegisterOtpRequest;
use App\Http\Requests\Auth\RegisterVerifyRequest;
use App\Http\Requests\Auth\VerifyOtpRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\GoogleIdentity;
use App\Services\Otp\Identifier;
use App\Services\Otp\OtpException;
use App\Services\Otp\OtpService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(private readonly OtpService $otp) {}

    /** POST /auth/otp/request: log in. The account must already exist. */
    public function requestOtp(OtpRequestRequest $request): JsonResponse
    {
        $id = $this->identifier($request->validated('identifier'));

        $user = User::where($id->column(), $id->value)->first();
        if (! $user) {
            return response()->json(['message' => 'No account found. Register first.'], 404);
        }
        $this->assertActive($user);

        return $this->issueOtp($id, allowFixedCode: ! $user->isTeam());
    }

    /** POST /auth/otp/verify */
    public function verifyOtp(VerifyOtpRequest $request): JsonResponse
    {
        $id = $this->identifier($request->validated('identifier'));
        $user = User::where($id->column(), $id->value)->first();
        if (! $user) {
            return response()->json(['message' => 'That code is not right or has expired.'], 422);
        }
        $this->assertActive($user);

        $this->consumeOtp($id, $request->validated('code'));

        $verifiedColumn = $id->isEmail() ? 'email_verified_at' : 'phone_verified_at';
        if (! $user->{$verifiedColumn}) {
            $user->forceFill([$verifiedColumn => now()])->save();
        }

        return $this->tokenResponse($user, $request->validated('device_name'));
    }

    /** POST /auth/register/otp: send a code to the WhatsApp number of a new student. */
    public function registerOtp(RegisterOtpRequest $request): JsonResponse
    {
        $id = $this->phoneIdentifier($request->validated('identifier'));

        if ($this->accountExists($id->value, $request->validated('email'))) {
            return response()->json(['message' => 'An account already exists. Please log in.'], 409);
        }

        return $this->issueOtp($id);
    }

    /** POST /auth/register/verify: check the code and create the student. */
    public function registerVerify(RegisterVerifyRequest $request): JsonResponse
    {
        $id = $this->phoneIdentifier($request->validated('identifier'));
        $email = mb_strtolower($request->validated('email'));

        if ($this->accountExists($id->value, $email)) {
            return response()->json(['message' => 'An account already exists. Please log in.'], 409);
        }

        $this->consumeOtp($id, $request->validated('code'));

        try {
            $user = User::create([
                'name' => trim($request->validated('name')),
                'email' => $email,
                'phone' => $id->value,
                'role' => Role::Student,
            ]);
        } catch (UniqueConstraintViolationException) {
            return response()->json(['message' => 'An account already exists. Please log in.'], 409);
        }
        $user->forceFill(['phone_verified_at' => now()])->save();

        // Refer and earn: a valid code links the new member to whoever shared it. An unknown code is ignored.
        $ref = strtoupper(trim((string) $request->validated('ref')));
        if ($ref !== '' && ($referrer = User::where('referral_code', $ref)->where('id', '!=', $user->id)->first())) {
            $user->forceFill(['referred_by' => $referrer->id])->save();
            \App\Models\Referral::create(['referrer_id' => $referrer->id, 'referred_id' => $user->id]);
        }

        return $this->tokenResponse($user, $request->validated('device_name'), 201);
    }

    /** POST /auth/admin/login: email + password for the team (coach, admin, super admin). */
    public function adminLogin(AdminLoginRequest $request): JsonResponse
    {
        // The login field takes the email or the username (e.g. "redbean").
        $login = mb_strtolower(trim($request->validated('email')));
        $user = User::where(str_contains($login, '@') ? 'email' : 'username', $login)->first();

        // Always run a hash check so a wrong email and a wrong password take the same time.
        $passwordOk = Hash::check($request->validated('password'), $user?->password ?? Hash::make(str()->random(16)));

        if (! $user || ! $user->password || ! $passwordOk || ! $user->isTeam() || ! $user->is_active) {
            return response()->json(['message' => 'Incorrect email/username or password.'], 422);
        }

        return $this->tokenResponse($user, $request->validated('device_name') ?? 'web-admin');
    }

    /**
     * POST /auth/password/login: a student signs in with the username (or email / number) and password the team gave them.
     * A team member may sign in here too (the app has only this door): they then see the student side as a preview,
     * every course open (see MyController::enrollments). The admin console still needs the admin login.
     */
    public function passwordLogin(PasswordLoginRequest $request): JsonResponse
    {
        $login = trim($request->validated('username'));
        $id = Identifier::parse($login);
        $user = User::where('username', mb_strtolower($login))
            ->when($id, fn ($q) => $q->orWhere($id->column(), $id->value))
            ->first();

        // Always run a hash check so an unknown username and a wrong password take the same time.
        $passwordOk = Hash::check($request->validated('password'), $user?->password ?? Hash::make(str()->random(16)));

        if (! $user || ! $user->password || ! $passwordOk) {
            return response()->json(['message' => 'Incorrect username or password.'], 422);
        }
        $this->assertActive($user);

        return $this->tokenResponse($user, $request->validated('device_name') ?? 'web');
    }

    /**
     * POST /auth/google { credential }: "Continue with Google" for students, both to sign in and to create an account.
     * Google confirms the email; an existing student with that email signs in, otherwise a new student is made
     * (no phone yet, the team or the student can add it later). Team accounts use the admin login.
     */
    public function google(GoogleLoginRequest $request, GoogleIdentity $google): JsonResponse
    {
        if (! $google->configured()) {
            return response()->json(['message' => 'Google sign-in is not set up yet. Please use your WhatsApp number.'], 503);
        }
        $profile = $google->verify($request->validated('credential'));
        if (! $profile) {
            return response()->json(['message' => 'Google sign-in could not be verified. Please try again.'], 422);
        }

        $user = User::where('email', $profile['email'])->first();
        if ($user) {
            if ($user->isTeam()) {
                return response()->json(['message' => 'Team members sign in from the admin login.'], 422);
            }
            $this->assertActive($user);
            // Registering with a WhatsApp number asks for an email but never proves it. Joining Google to such an
            // account would let whoever made it (with any email typed in) see everything the email's real owner
            // does there. So only an account whose email was proven (email code, Google, or entered by our team)
            // or that nobody has claimed by phone yet can be opened with Google.
            if (! $user->email_verified_at && $user->phone_verified_at) {
                return response()->json(['message' => 'This email belongs to an account made with a WhatsApp number. Please sign in with that number.'], 409);
            }
        } else {
            try {
                $user = User::create(['name' => $profile['name'], 'email' => $profile['email'], 'role' => Role::Student]);
            } catch (UniqueConstraintViolationException) {
                $user = User::where('email', $profile['email'])->firstOrFail();
            }
        }
        if (! $user->email_verified_at) {
            $user->forceFill(['email_verified_at' => now()])->save();
        }

        return $this->tokenResponse($user, $request->validated('device_name') ?? 'web', $user->wasRecentlyCreated ? 201 : 200);
    }

    /** POST /auth/logout: revoke the token used for this request. */
    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(null, 204);
    }

    /** GET /me */
    public function me(Request $request): UserResource
    {
        return new UserResource($request->user());
    }

    private function identifier(string $raw): Identifier
    {
        return Identifier::parse($raw)
            ?? throw ValidationException::withMessages(['identifier' => 'Enter a valid email or 10-digit WhatsApp number.']);
    }

    private function phoneIdentifier(string $raw): Identifier
    {
        $id = $this->identifier($raw);
        if (! $id->isPhone()) {
            throw ValidationException::withMessages(['identifier' => 'Enter your 10-digit WhatsApp number.']);
        }

        return $id;
    }

    private function assertActive(User $user): void
    {
        if (! $user->is_active) {
            abort(403, 'This account is disabled. Please contact support.');
        }
    }

    private function accountExists(string $phone, string $email): bool
    {
        return User::where('phone', $phone)->orWhere('email', mb_strtolower($email))->exists();
    }

    private function issueOtp(Identifier $id, bool $allowFixedCode = true): JsonResponse
    {
        try {
            $this->otp->issue($id, $allowFixedCode);
        } catch (OtpException $e) {
            return response()->json(['message' => $e->getMessage()], $e->status);
        }

        return response()->json(['data' => ['sent' => true]]);
    }

    private function consumeOtp(Identifier $id, string $code): void
    {
        try {
            $this->otp->verify($id, $code);
        } catch (OtpException $e) {
            abort($e->status, $e->getMessage());
        }
    }

    private function tokenResponse(User $user, ?string $device, int $status = 200): JsonResponse
    {
        $token = $user->createToken($device ?: 'device')->plainTextToken;

        return response()->json([
            'data' => ['token' => $token, 'user' => new UserResource($user)],
        ], $status);
    }
}
