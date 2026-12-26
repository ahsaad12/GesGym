<?php

// Usage: php backend/bin/backup.php
// Saves the database to today's file in the folder `backup_dir` of the config.

declare(strict_types=1);

use GesGym\Backup;
use GesGym\Config;
use GesGym\Database;

require __DIR__ . '/../src/autoload.php';

try {
    $config = Config::load();
    $file = (new Backup($config))->save(Database::connect($config));
    printf("Saved %s (%s KB).\n", $file, number_format(filesize($file) / 1024, 1));
} catch (PDOException $e) {
    fwrite(STDERR, "No backup was made: cannot open the database. Is MySQL running? ({$e->getMessage()})\n");
    exit(1);
} catch (RuntimeException $e) {
    fwrite(STDERR, "No backup was made. {$e->getMessage()}\n");
    exit(1);
}
