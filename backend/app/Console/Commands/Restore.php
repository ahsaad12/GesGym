<?php

namespace App\Console\Commands;

use App\Services\BackupService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use RuntimeException;

#[Signature('gym:restore {file : A .sql.gz file made by gym:backup}')]
#[Description('Replace the database with a backup, after saving the current data to another file')]
class Restore extends Command
{
    public function handle(BackupService $backup): int
    {
        $file = $this->argument('file');
        if (! is_file($file)) {
            return $this->refuse("There is no file $file.");
        }
        if (! BackupService::isComplete($file)) {
            return $this->refuse("$file is damaged or is not a backup. Nothing was changed.");
        }

        $name = config('database.connections.mysql.database');
        if ($this->ask("All data in $name will be replaced with $file. Type yes to continue") !== 'yes') {
            return $this->refuse('Nothing was changed.');
        }

        $saved = null;
        try {
            // Without a database name, so a lost database can be restored too.
            config(['database.connections.server' => ['database' => ''] + config('database.connections.mysql')]);
            $server = DB::connection('server');
            if ($server->selectOne('SELECT 1 FROM information_schema.schemata WHERE schema_name = ?', [$name])) {
                $saved = $backup->saveBeforeRestore();
                $this->info("The current data was saved to $saved.");
            }

            $quoted = '`'.str_replace('`', '``', $name).'`';
            $server->statement("DROP DATABASE IF EXISTS $quoted");
            $server->statement("CREATE DATABASE $quoted CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
            $backup->load($file);

            // The backup may be older than the newest migrations.
            DB::purge('mysql');
            $this->call('migrate', ['--force' => true]);
            // Nobody should stay signed in through a session from the past.
            DB::table('sessions')->delete();
            DB::table('cache')->delete();
        } catch (QueryException|RuntimeException $e) {
            return $this->refuse("The backup was not restored. {$e->getMessage()}".($saved ? " Your data is in $saved." : ''));
        }
        $this->info("Restored $file.");

        return self::SUCCESS;
    }

    private function refuse(string $message): int
    {
        $this->error($message);

        return self::FAILURE;
    }
}
