<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Who may forward the visitor IP and scheme: see App\Http\Middleware\TrustProxies (env TRUSTED_PROXIES).
        $middleware->replace(\Illuminate\Http\Middleware\TrustProxies::class, \App\Http\Middleware\TrustProxies::class);

        $middleware->alias([
            // role:admin,super_admin on admin routes; plain `role` means any team role.
            'role' => \App\Http\Middleware\EnsureRole::class,
            // A switched-off account is refused even with an old token.
            'active' => \App\Http\Middleware\EnsureActive::class,
            // feature:community answers 404 while that part is switched off (config/features.php).
            'feature' => \App\Http\Middleware\EnsureFeature::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
