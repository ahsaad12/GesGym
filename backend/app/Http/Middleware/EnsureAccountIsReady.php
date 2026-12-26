<?php

namespace App\Http\Middleware;

use App\Exceptions\ApiException;
use Closure;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Stops blocked users at once, and users who still have the password an admin gave them. */
class EnsureAccountIsReady
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->user()->is_active) {
            throw new AuthenticationException;
        }
        if ($request->user()->must_change_password && ! $request->is('api/user', 'api/user/password')) {
            throw new ApiException(403, 'password_change_required', 'Choose your own password first.');
        }

        return $next($request);
    }
}
