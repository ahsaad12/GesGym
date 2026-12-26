<?php

// Usage: php backend/bin/setup-database.php
// Creates the database and applies new migrations. Safe to run again: never drops data.

declare(strict_types=1);

use GesGym\Config;
use GesGym\Database;

require __DIR__ . '/../src/autoload.php';

$config = Config::load();
$name = '`' . str_replace('`', '``', $config['db_name']) . '`';

$db = Database::connect($config, selectDatabase: false);
$db->exec("CREATE DATABASE IF NOT EXISTS $name CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
$db->exec("USE $name");

$db->exec('CREATE TABLE IF NOT EXISTS migrations (name VARCHAR(100) NOT NULL PRIMARY KEY) ENGINE=InnoDB');
$done = $db->query('SELECT name FROM migrations')->fetchAll(PDO::FETCH_COLUMN);

foreach (glob(__DIR__ . '/../database/migrations/*.sql') as $file) {
    $migration = basename($file);
    if (in_array($migration, $done, true)) {
        continue;
    }
    // Statements are split on semicolons, so comments must not contain any.
    foreach (explode(';', file_get_contents($file)) as $statement) {
        if (trim($statement) !== '') {
            $db->exec($statement);
        }
    }
    $db->prepare('INSERT INTO migrations (name) VALUES (?)')->execute([$migration]);
    echo "Applied $migration.\n";
}

echo "Database {$config['db_name']} is ready.\n";
