<?php

// Usage: php backend/tests/auth_test.php
// Set DB_HOST, DB_PORT, DB_USER or DB_PASSWORD to use another MySQL server.

declare(strict_types=1);

require __DIR__ . '/harness.php';

testApi(static function (): void {
    global $cookie;

    check('create-user rejects a duplicate', run('create-user.php', ['Again', 'admin@example.com'], "correct horse\n") === 1);
    check('create-user rejects a short password', run('create-user.php', ['B', 'b@example.com'], "short\n") === 1);

    $r = call('GET', '/api/auth/session');
    check('visitor has no user and gets no cookie', $r['status'] === 200 && $r['body'] === ['user' => null] && $r['cookie'] === '');
    check('unknown path is 404', call('GET', '/api/nope')['status'] === 404);
    check('wrong method is 405', call('GET', '/api/auth/login')['status'] === 405);
    check('non-JSON post is 415', call('POST', '/api/auth/login', [], 'text/plain')['status'] === 415);
    check('missing body is 400', call('POST', '/api/auth/login')['status'] === 400);

    $r = login('nope', '');
    check('invalid input is 422 per field', $r['status'] === 422 && array_keys($r['body']['error']['fields']) === ['email', 'password']);
    check('wrong types are 422', call('POST', '/api/auth/login', ['email' => ['x'], 'password' => 1])['status'] === 422);

    $wrong = login('admin@example.com', 'wrong');
    $unknown = login('nobody@example.com', 'wrong');
    check('wrong password is 401', $wrong['status'] === 401);
    check('unknown email looks the same', $unknown['status'] === 401 && $unknown['body'] === $wrong['body']);

    $r = login(' Admin@Example.com ', 'correct horse');
    check('login succeeds', $r['status'] === 200 && $r['body']['user']['name'] === 'Test Admin');
    check('login never returns the hash', array_keys($r['body']['user']) === ['id', 'name', 'email']);
    check('cookie is HttpOnly and SameSite', stripos($r['cookie'], 'httponly') !== false && stripos($r['cookie'], 'samesite=strict') !== false);
    $old = $cookie;
    check('session returns the user', (call('GET', '/api/auth/session')['body']['user']['email'] ?? null) === 'admin@example.com');

    check('logout succeeds', call('POST', '/api/auth/logout')['status'] === 200);
    $cookie = $old;
    check('old cookie is dead after logout', call('GET', '/api/auth/session')['body']['user'] === null);
    $cookie = null;

    for ($i = 0; $i < 5; $i++) {
        login('admin@example.com', 'wrong');
    }
    check('sixth attempt is locked out, even if correct', login('admin@example.com', 'correct horse')['status'] === 429);
});
