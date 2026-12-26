<?php

declare(strict_types=1);

use GesGym\AuthController;
use GesGym\Backup;
use GesGym\Config;
use GesGym\Database;
use GesGym\FollowUpController;
use GesGym\HttpException;
use GesGym\MemberController;
use GesGym\PaymentController;
use GesGym\PlanController;
use GesGym\ReportController;
use GesGym\Request;
use GesGym\Response;
use GesGym\Router;
use GesGym\Session;
use GesGym\SubscriptionController;

require __DIR__ . '/../src/autoload.php';

ini_set('display_errors', '0');

try {
    $config = Config::load();
    $request = Request::fromGlobals();
    $session = new Session($config['session_idle_seconds']);

    // Opened on first use, then shared by the whole request.
    $connect = static function () use ($config): PDO {
        static $db = null;
        return $db ??= Database::connect($config);
    };

    $auth = new AuthController($connect, $session);
    $members = new MemberController($connect);
    $plans = new PlanController($connect);
    $subscriptions = new SubscriptionController($connect);
    $payments = new PaymentController($connect, $session);
    $followUp = new FollowUpController($connect);
    $reports = new ReportController($connect, new Backup($config));

    $router = new Router($auth->requireUser(...));
    $router->add('GET', '/api/auth/session', $auth->session(...), public: true);
    $router->add('POST', '/api/auth/login', $auth->login(...), public: true);
    $router->add('POST', '/api/auth/logout', $auth->logout(...), public: true);
    $router->add('POST', '/api/auth/password', $auth->changePassword(...));

    $router->add('GET', '/api/members', $members->list(...));
    $router->add('POST', '/api/members', $members->create(...));
    $router->add('GET', '/api/members/{id}', $members->show(...));
    $router->add('PUT', '/api/members/{id}', $members->update(...));
    $router->add('DELETE', '/api/members/{id}', $members->delete(...));

    $router->add('GET', '/api/plans', $plans->list(...));
    $router->add('POST', '/api/plans', $plans->create(...));
    $router->add('PUT', '/api/plans/{id}', $plans->update(...));
    $router->add('DELETE', '/api/plans/{id}', $plans->delete(...));

    $router->add('POST', '/api/members/{id}/subscriptions', $subscriptions->create(...));
    $router->add('DELETE', '/api/subscriptions/{id}', $subscriptions->delete(...));

    $router->add('GET', '/api/payments', $payments->list(...));
    $router->add('POST', '/api/subscriptions/{id}/payments', $payments->create(...));
    $router->add('DELETE', '/api/payments/{id}', $payments->delete(...));

    $router->add('GET', '/api/follow-up', $followUp->show(...));
    $router->add('GET', '/api/dashboard', $reports->dashboard(...));
    $router->add('GET', '/api/reports/daily', $reports->daily(...));

    $response = $router->dispatch($request);
} catch (HttpException $e) {
    $response = Response::error($e);
} catch (Throwable $e) {
    error_log((string) $e);
    $response = Response::error(new HttpException(500, 'server_error', 'Unexpected server error.'));
}

$response->send();
