<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * A disabled account loses access at once, not only at its next login: tokens issued before it was
 * switched off are refused on every signed-in route.
 */
class EnsureActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if ($user && ! $user->is_active) {
            return response()->json(['message' => 'This account is disabled. Please contact support.'], 403);
        }

        return $next($request);
    }
}
