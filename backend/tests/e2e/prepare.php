<?php

// Creates the database of the browser tests, or empties it, and fills it with the sample data.

use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

require __DIR__.'/settings.php';
require __DIR__.'/../../vendor/autoload.php';

$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

// Cached settings (php artisan config:cache) would win over those of the tests.
if (config('database.default') !== 'mysql' || config('database.connections.mysql.database') !== E2E_DATABASE) {
    fwrite(STDERR, 'This is not the database of the tests. Run: php artisan config:clear'.PHP_EOL);
    exit(1);
}

config(['database.connections.server' => ['database' => null] + config('database.connections.mysql')]);
DB::connection('server')->statement(
    'CREATE DATABASE IF NOT EXISTS '.E2E_DATABASE.' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci',
);

exit(Artisan::call('migrate:fresh', ['--seed' => true, '--force' => true]));
