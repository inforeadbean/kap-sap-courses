<?php

namespace App\Http\Middleware;

use Illuminate\Http\Middleware\TrustProxies as Middleware;

/**
 * Only the addresses in config('app.trusted_proxies') (env TRUSTED_PROXIES) may tell us the visitor's IP
 * (X-Forwarded-For) and the scheme. Read per request from config, so it also works with `config:cache`.
 *
 * On the live server nginx talks to PHP over FastCGI, so REMOTE_ADDR is already the real visitor. The one hop
 * that forwards an IP is the website (Next.js) calling the API from the server itself, so the server's own
 * address goes in the list there. Trusting every address ('*') would let anyone fake their IP and get past
 * the per-IP login limits; use '*' only for a local tunnel.
 */
class TrustProxies extends Middleware
{
    protected function proxies()
    {
        $list = array_values(array_filter(array_map('trim', explode(',', (string) config('app.trusted_proxies')))));

        return $list === ['*'] ? '*' : $list;
    }
}
