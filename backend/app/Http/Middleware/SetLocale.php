<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Writes validation messages and exports in the language the app is showing. */
class SetLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        // Download links cannot set a header, so they use `lang`.
        $lang = $request->query('lang');
        app()->setLocale(in_array($lang, ['en', 'ar'], true) ? $lang : $request->getPreferredLanguage(['en', 'ar']));

        return $next($request);
    }
}
