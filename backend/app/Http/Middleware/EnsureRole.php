<?php

namespace App\Http\Middleware;

use App\Enums\Role;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Lets the request through only for an active user with one of the given roles.
 * Usage: ->middleware('role:admin,super_admin'). With no roles, any team role (coach, admin, super admin) passes.
 */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();
        $allowed = $roles ? array_map(fn (string $r) => Role::from($r), $roles) : Role::team();

        if (! $user || ! $user->is_active || ! in_array($user->role, $allowed, true)) {
            return response()->json(['message' => 'You do not have access to this.'], 403);
        }

        return $next($request);
    }
}
