<?php

// Defaults for a stock XAMPP install. Do not put real credentials here:
// copy config.local.example.php to config.local.php (ignored by git) instead.
return [
    'db_host' => '127.0.0.1',
    'db_port' => 3306,
    'db_name' => 'gesgym',
    'db_user' => 'root',
    'db_password' => '',
    'session_idle_seconds' => 8 * 60 * 60,
    'mysql_bin' => 'C:/xampp/mysql/bin',
    // Better on another disk: see "Backups" in the README.
    'backup_dir' => dirname(__DIR__) . '/storage/backups',
];
