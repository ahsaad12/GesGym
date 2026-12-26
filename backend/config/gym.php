<?php

return [
    // Better on another disk: see "Backups" in the README.
    'backup_dir' => env('BACKUP_DIR') ?: storage_path('app/backups'),

    // The folder with mysqldump and mysql.
    'mysql_bin' => env('MYSQL_BIN', 'C:/xampp/mysql/bin'),
];
