<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Routes of a switched-off part of the product (config/features.php) answer 404, so code that nothing
 * uses is not open to the internet. Usage: ->middleware('feature:community').
 */
class EnsureFeature
{
    public function handle(Request $request, Closure $next, string $feature): Response
    {
        if (! config("features.{$feature}")) {
            return response()->json(['message' => 'Not found.'], 404);
        }

        return $next($request);
    }
}
