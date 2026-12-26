<?php

// Usage: php backend/bin/create-user.php "Full Name" email@example.com
// Asks for the password, so it does not end up in the shell history.

declare(strict_types=1);

use GesGym\Config;
use GesGym\Database;

require __DIR__ . '/../src/autoload.php';

function fail(string $message): never
{
    fwrite(STDERR, $message . "\n");
    exit(1);
}

if ($argc !== 3) {
    fail('Usage: php backend/bin/create-user.php "Full Name" email@example.com');
}

$name = trim($argv[1]);
$email = strtolower(trim($argv[2]));
if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    fail('Give a name and a valid email address.');
}

echo 'Password (at least 8 characters, visible while typing): ';
$password = rtrim((string) fgets(STDIN), "\r\n");
// bcrypt ignores everything after 72 bytes.
if (strlen($password) < 8 || strlen($password) > 72) {
    fail("\nThe password must be 8 to 72 characters long.");
}

try {
    Database::connect(Config::load())
        ->prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
        ->execute([$name, $email, password_hash($password, PASSWORD_DEFAULT)]);
} catch (PDOException $e) {
    if (($e->errorInfo[1] ?? null) === 1062) {
        fail("\nA user with that email already exists.");
    }
    throw $e;
}

echo "\nCreated $email.\n";
