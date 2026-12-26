<?php

namespace App\Console\Commands;

use App\Services\BackupService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use RuntimeException;

#[Signature('gym:backup')]
#[Description("Save the database to today's file in BACKUP_DIR")]
class Backup extends Command
{
    public function handle(BackupService $backup): int
    {
        try {
            $file = $backup->save();
        } catch (RuntimeException $e) {
            $this->error("No backup was made. Is MySQL running? {$e->getMessage()}");

            return self::FAILURE;
        }
        $this->info(sprintf('Saved %s (%s KB).', $file, number_format(filesize($file) / 1024, 1)));

        return self::SUCCESS;
    }
}
