<?php

// Settings of the browser tests in frontend/e2e. What is set here wins over backend/.env, so the
// tests can never reach the real database. Only the MySQL host, port and login come from there.

const E2E_DATABASE = 'gesgym_e2e';

foreach ([
    'APP_ENV' => 'e2e',
    'APP_KEY' => 'base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
    'APP_DEBUG' => 'true',
    'APP_URL' => 'http://localhost:4202',
    'APP_TIMEZONE' => 'Asia/Beirut',
    'BCRYPT_ROUNDS' => '4',
    'CACHE_STORE' => 'database',
    'DB_CONNECTION' => 'mysql',
    'DB_DATABASE' => E2E_DATABASE,
    'DB_URL' => '',
    'SANCTUM_STATEFUL_DOMAINS' => 'localhost:4202',
    'SESSION_DRIVER' => 'database',
    'SESSION_SECURE_COOKIE' => 'false',
] as $name => $value) {
    $_ENV[$name] = $_SERVER[$name] = $value;
}
if ($port = getenv('DB_PORT')) {
    $_ENV['DB_PORT'] = $_SERVER['DB_PORT'] = $port;
}
