<?php

// Shared by the test files. Each file gets its own temporary database, port and
// server, so the files can run at the same time.

declare(strict_types=1);

use GesGym\Config;
use GesGym\Database;

require __DIR__ . '/../src/autoload.php';

putenv('DB_NAME=gesgym_test_' . bin2hex(random_bytes(4)));
putenv('BACKUP_DIR=' . sys_get_temp_dir() . '/' . getenv('DB_NAME'));

// Port 0 asks the system for any free port.
$probe = stream_socket_server('tcp://127.0.0.1:0');
define('PORT', (int) substr(strrchr(stream_socket_get_name($probe, false), ':'), 1));
fclose($probe);

$cookie = null;
$failures = 0;

function call(string $method, string $path, ?array $body = null, string $type = 'application/json'): array
{
    global $cookie;
    $context = stream_context_create(['http' => [
        'method' => $method,
        'header' => "Content-Type: $type" . ($cookie ? "\r\nCookie: gesgym_session=$cookie" : ''),
        'content' => $body === null ? '' : json_encode($body),
        'ignore_errors' => true,
    ]]);
    $raw = file_get_contents('http://127.0.0.1:' . PORT . $path, false, $context);
    preg_match('/ (\d{3})/', $http_response_header[0], $status);
    $setCookie = implode("\n", preg_grep('/^Set-Cookie:/i', $http_response_header));
    if (preg_match_all('/gesgym_session=([^;\s]*)/', $setCookie, $m)) {
        $last = end($m[1]);
        $cookie = in_array($last, ['', 'deleted'], true) ? null : $last;
    }

    return ['status' => (int) $status[1], 'body' => json_decode($raw, true), 'cookie' => $setCookie];
}

function check(string $what, bool $passed): void
{
    global $failures;
    echo ($passed ? 'ok    ' : 'FAIL  ') . $what . "\n";
    $failures += $passed ? 0 : 1;
}

function login(string $email, string $password): array
{
    return call('POST', '/api/auth/login', ['email' => $email, 'password' => $password]);
}

function run(string $script, array $args = [], string $input = ''): int
{
    $process = proc_open(
        [PHP_BINARY, __DIR__ . "/../bin/$script", ...$args],
        [['pipe', 'r'], ['pipe', 'w'], ['pipe', 'w']],
        $pipes,
    );
    fwrite($pipes[0], $input);
    fclose($pipes[0]);
    stream_get_contents($pipes[1]);
    stream_get_contents($pipes[2]);

    return proc_close($process);
}

/** Runs $tests against a fresh database and server, cleans up and exits. */
function testApi(Closure $tests): never
{
    global $failures;
    $public = __DIR__ . '/../public';
    $null = PHP_OS_FAMILY === 'Windows' ? 'NUL' : '/dev/null';
    $server = null;

    try {
        check('setup creates the database', run('setup-database.php') === 0);
        check('setup can run twice', run('setup-database.php') === 0);
        check('create-user works', run('create-user.php', ['Test Admin', 'admin@example.com'], "correct horse\n") === 0);

        $server = proc_open(
            [PHP_BINARY, '-S', '127.0.0.1:' . PORT, '-t', $public, "$public/index.php"],
            [['file', $null, 'r'], ['file', $null, 'w'], ['file', $null, 'w']],
            $pipes,
        );
        for ($i = 0; $i < 50 && !@fsockopen('127.0.0.1', PORT); $i++) {
            usleep(100_000);
        }

        $tests();
    } finally {
        if ($server) {
            proc_terminate($server);
        }
        Database::connect(Config::load(), selectDatabase: false)
            ->exec('DROP DATABASE IF EXISTS `' . getenv('DB_NAME') . '`');
        array_map('unlink', glob(getenv('BACKUP_DIR') . '/*'));
        @rmdir(getenv('BACKUP_DIR'));
    }

    echo $failures === 0 ? "\nAll passed.\n" : "\n$failures failed.\n";
    exit($failures === 0 ? 0 : 1);
}
