<?php

// Usage: php backend/bin/setup-database.php
// Creates the database and any missing tables. Safe to run again: never drops data.

declare(strict_types=1);

use GesGym\Config;
use GesGym\Database;

require __DIR__ . '/../src/autoload.php';

$config = Config::load();
$name = '`' . str_replace('`', '``', $config['db_name']) . '`';

$db = Database::connect($config, selectDatabase: false);
$db->exec("CREATE DATABASE IF NOT EXISTS $name CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
$db->exec("USE $name");

foreach (explode(';', file_get_contents(__DIR__ . '/../database/schema.sql')) as $statement) {
    if (trim($statement) !== '') {
        $db->exec($statement);
    }
}

echo "Database {$config['db_name']} is ready.\n";
