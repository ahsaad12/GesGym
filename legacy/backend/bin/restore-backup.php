<?php

// Usage: php backend/bin/restore-backup.php path/to/gesgym-2026-12-31.sql.gz
// Replaces the database with a backup, after saving the current data to another file.

declare(strict_types=1);

use GesGym\Backup;
use GesGym\Config;
use GesGym\Database;

require __DIR__ . '/../src/autoload.php';

function fail(string $message): never
{
    fwrite(STDERR, $message . "\n");
    exit(1);
}

if ($argc !== 2) {
    fail('Usage: php backend/bin/restore-backup.php path/to/backup.sql.gz');
}
$file = $argv[1];
if (!is_file($file)) {
    fail("There is no file $file.");
}
if (!Backup::isComplete($file)) {
    fail("$file is damaged or is not a backup. Nothing was changed.");
}

$config = Config::load();
$backup = new Backup($config);
$name = '`' . str_replace('`', '``', $config['db_name']) . '`';

echo "All data in {$config['db_name']} will be replaced with $file.\nType yes to continue: ";
if (trim((string) fgets(STDIN)) !== 'yes') {
    fail("\nNothing was changed.");
}

$saved = null;
try {
    $db = Database::connect($config, selectDatabase: false);
    $query = $db->prepare('SELECT 1 FROM information_schema.schemata WHERE schema_name = ?');
    $query->execute([$config['db_name']]);
    if ($query->fetchColumn()) {
        $saved = $backup->saveBeforeRestore();
        echo "\nThe current data was saved to $saved.\n";
    }

    $db->exec("DROP DATABASE IF EXISTS $name");
    $db->exec("CREATE DATABASE $name CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $backup->load($file);
} catch (PDOException | RuntimeException $e) {
    fail("\nThe backup was not restored. {$e->getMessage()}" . ($saved ? "\nYour data is in $saved." : ''));
}
echo "Restored $file.\n";

// The backup may be older than the newest migrations.
require __DIR__ . '/setup-database.php';
