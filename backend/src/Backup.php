<?php

declare(strict_types=1);

namespace GesGym;

use PDO;
use RuntimeException;

/** Copies of the whole database: one compressed SQL file per day, the newest 90 are kept. */
final class Backup
{
    private const KEEP = 90;
    /** The last line mysqldump writes. A file without it was cut short. */
    private const END_MARK = '-- Dump completed';

    public function __construct(private readonly array $config)
    {
    }

    /** Saves today's file, replacing an earlier one from today, and returns its path. */
    public function save(PDO $db): string
    {
        $file = $this->write($db->query('SELECT CURRENT_DATE')->fetchColumn());

        foreach (array_slice($this->days(), self::KEEP) as $day) {
            unlink($this->path($day));
        }

        return $file;
    }

    /** An extra file that daily backups neither replace nor delete. */
    public function saveBeforeRestore(): string
    {
        $label = date('Y-m-d') . '-before-restore-' . date('His');
        // The name may be taken by the very file that is about to be restored.
        for ($name = $label, $i = 2; is_file($this->path($name)); $i++) {
            $name = "$label-$i";
        }

        return $this->write($name);
    }

    /** The day of the newest backup, or null when there is none. */
    public function lastDay(): ?string
    {
        return $this->days()[0] ?? null;
    }

    /** Loads a file into the database, which must exist. */
    public function load(string $file): void
    {
        $input = gzopen($file, 'rb');
        [$process, $pipes, $errors] = $this->start('mysql', [$this->config['db_name']]);
        while (!gzeof($input) && @fwrite($pipes[0], gzread($input, 65536))) {
            // Copies one block at a time. A failed write means mysql has stopped.
        }
        fclose($pipes[0]);
        stream_get_contents($pipes[1]);
        $complete = gzeof($input);
        gzclose($input);

        if (proc_close($process) !== 0 || !$complete) {
            throw new RuntimeException('mysql failed: ' . trim(stream_get_contents($errors, offset: 0)));
        }
    }

    /** Reads the whole file to be sure that it can be restored. */
    public static function isComplete(string $file): bool
    {
        $input = gzopen($file, 'rb');
        $end = '';
        while (!gzeof($input)) {
            $block = @gzread($input, 65536);
            if ($block === false || $block === '') {
                return false;
            }
            $end = substr($end . $block, -100);
        }
        gzclose($input);

        return str_contains($end, self::END_MARK);
    }

    private function write(string $label): string
    {
        $dir = $this->config['backup_dir'];
        if (!is_dir($dir) && !@mkdir($dir, 0700, true)) {
            throw new RuntimeException("Cannot create the folder $dir.");
        }

        // Only a complete file may replace an earlier one.
        $file = $this->path($label);
        $partial = "$file.partial";
        try {
            $this->dump($partial);
            if (!rename($partial, $file)) {
                throw new RuntimeException("Cannot replace $file.");
            }
        } finally {
            if (is_file($partial)) {
                unlink($partial);
            }
        }

        return $file;
    }

    private function dump(string $file): void
    {
        $output = @gzopen($file, 'wb');
        if (!$output) {
            throw new RuntimeException("Cannot write $file.");
        }
        try {
            [$process, $pipes, $errors] = $this->start('mysqldump', ['--single-transaction', '--hex-blob', $this->config['db_name']]);
            fclose($pipes[0]);
            while (!feof($pipes[1])) {
                gzwrite($output, (string) fread($pipes[1], 65536));
            }
        } finally {
            gzclose($output);
        }

        if (proc_close($process) !== 0 || !self::isComplete($file)) {
            throw new RuntimeException('The file is incomplete. ' . trim(stream_get_contents($errors, offset: 0)));
        }
    }

    /** @return list<string> days that have a backup, newest first */
    private function days(): array
    {
        $dir = $this->config['backup_dir'];
        $pattern = '/^' . preg_quote($this->config['db_name'], '/') . '-(\d{4}-\d\d-\d\d)\.sql\.gz$/D';
        $days = [];
        foreach (is_dir($dir) ? scandir($dir) : [] as $name) {
            if (preg_match($pattern, $name, $match)) {
                $days[] = $match[1];
            }
        }
        rsort($days);

        return $days;
    }

    private function path(string $label): string
    {
        return "{$this->config['backup_dir']}/{$this->config['db_name']}-$label.sql.gz";
    }

    /** @return array{resource, array<int, resource>, resource} process, pipes, and a file with its error messages */
    private function start(string $program, array $arguments): array
    {
        $errors = tmpfile();
        $command = [
            "{$this->config['mysql_bin']}/$program",
            "--host={$this->config['db_host']}",
            "--port={$this->config['db_port']}",
            "--user={$this->config['db_user']}",
            '--default-character-set=utf8mb4',
            ...$arguments,
        ];
        // Other users can read a command line, but not the environment.
        $environment = ['MYSQL_PWD' => $this->config['db_password']] + getenv();
        $process = @proc_open($command, [['pipe', 'r'], ['pipe', 'w'], $errors], $pipes, null, $environment);
        if (!$process) {
            throw new RuntimeException("Cannot run $command[0]. Set mysql_bin in backend/config/config.local.php.");
        }

        return [$process, $pipes, $errors];
    }
}
