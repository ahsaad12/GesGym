<?php

declare(strict_types=1);

namespace GesGym;

use Closure;

final class Router
{
    /** @var array<string, array<string, array{handler: Closure, public: bool}>> path => method => route */
    private array $routes = [];

    /** @param Closure(): mixed $requireUser throws unless someone is signed in */
    public function __construct(private readonly Closure $requireUser)
    {
    }

    /**
     * Routes require a signed-in user unless marked public. `{id}` in a path
     * matches a number, passed to the handler after the request.
     */
    public function add(string $method, string $path, Closure $handler, bool $public = false): void
    {
        $this->routes[$path][$method] = ['handler' => $handler, 'public' => $public];
    }

    public function dispatch(Request $request): Response
    {
        foreach ($this->routes as $path => $methods) {
            $pattern = '#^' . str_replace('{id}', '(\d{1,9})', $path) . '$#D';
            if (!preg_match($pattern, $request->path, $match)) {
                continue;
            }

            $route = $methods[$request->method] ?? throw new HttpException(405, 'method_not_allowed', 'Method not allowed.');

            // CSRF protection: another site cannot send JSON here without a CORS
            // preflight, and this API never approves one.
            if ($request->method !== 'GET' && !$request->isJson()) {
                throw new HttpException(415, 'json_required', 'Content-Type must be application/json.');
            }
            if (!$route['public']) {
                ($this->requireUser)();
            }

            return $route['handler']($request, ...array_map('intval', array_slice($match, 1)));
        }

        throw new HttpException(404, 'not_found', 'Not found.');
    }
}
