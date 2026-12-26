<?php

use App\Http\Middleware\SetLocale;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Support\Env;

// Apache on Windows answers requests in threads, which share what putenv() sets. Without this,
// two requests at once can lose their settings.
Env::disablePutenv();

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->statefulApi();
        $middleware->api(prepend: [SetLocale::class]);
        // Spaces are part of a password. Laravel already leaves `password` and `current_password` alone.
        $middleware->trimStrings(except: ['new_password']);
        $middleware->redirectGuestsTo(fn () => null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(fn (Request $request) => $request->is('api/*'));
        // MySQL refuses to delete a row that other rows refer to.
        $isInUse = fn (Throwable $e) => $e instanceof QueryException && ($e->errorInfo[1] ?? null) === 1451;
        $exceptions->dontReportWhen($isInUse);
        $exceptions->render(function (QueryException $e) use ($isInUse) {
            if ($isInUse($e)) {
                return response()->json([
                    'message' => 'This record has history that must be kept.',
                    'code' => 'in_use',
                ], 409);
            }
        });
    })->create();
