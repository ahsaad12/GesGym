<?php

namespace App\Services;

use RuntimeException;

/** Copies of the whole database: one compressed SQL file per day, the newest 90 are kept. */
class BackupService
{
    private const KEEP = 90;

    /** The last line mysqldump writes. A file without it was cut short. */
    private const END_MARK = '-- Dump completed';

    /** @var array<string, mixed> the database connection */
    private readonly array $db;

    private readonly string $dir;

    public function __construct()
    {
        $this->db = config('database.connections.mysql');
        $this->dir = config('gym.backup_dir');
    }

    /** Saves today's file, replacing an earlier one from today, and returns its path. */
    public function save(): string
    {
        $file = $this->write(today()->toDateString());

        foreach (array_slice($this->days(), self::KEEP) as $day) {
            unlink($this->path($day));
        }

        return $file;
    }

    /** An extra file that daily backups neither replace nor delete. */
    public function saveBeforeRestore(): string
    {
        $label = now()->format('Y-m-d').'-before-restore-'.now()->format('His');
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
        [$process, $pipes, $errors] = $this->start('mysql', [$this->db['database']]);
        while (! gzeof($input) && @fwrite($pipes[0], gzread($input, 65536))) {
            // Copies one block at a time. A failed write means mysql has stopped.
        }
        fclose($pipes[0]);
        stream_get_contents($pipes[1]);
        $complete = gzeof($input);
        gzclose($input);

        if (proc_close($process) !== 0 || ! $complete) {
            throw new RuntimeException('mysql failed: '.trim(stream_get_contents($errors, offset: 0)));
        }
    }

    /** Reads the whole file to be sure that it can be restored. */
    public static function isComplete(string $file): bool
    {
        $input = gzopen($file, 'rb');
        $end = '';
        while (! gzeof($input)) {
            $block = @gzread($input, 65536);
            if ($block === false || $block === '') {
                return false;
            }
            $end = substr($end.$block, -100);
        }
        gzclose($input);

        return str_contains($end, self::END_MARK);
    }

    private function write(string $label): string
    {
        if (! is_dir($this->dir) && ! @mkdir($this->dir, 0700, true)) {
            throw new RuntimeException("Cannot create the folder {$this->dir}.");
        }

        // Only a complete file may replace an earlier one.
        $file = $this->path($label);
        $partial = "$file.partial";
        try {
            $this->dump($partial);
            if (! rename($partial, $file)) {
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
        if (! $output) {
            throw new RuntimeException("Cannot write $file.");
        }
        try {
            [$process, $pipes, $errors] = $this->start('mysqldump', ['--single-transaction', '--no-tablespaces', '--hex-blob', $this->db['database']]);
            fclose($pipes[0]);
            while (! feof($pipes[1])) {
                gzwrite($output, (string) fread($pipes[1], 65536));
            }
        } finally {
            gzclose($output);
        }

        if (proc_close($process) !== 0 || ! self::isComplete($file)) {
            throw new RuntimeException('The file is incomplete. '.trim(stream_get_contents($errors, offset: 0)));
        }
    }

    /** @return list<string> days that have a backup, newest first */
    private function days(): array
    {
        $pattern = '/^'.preg_quote($this->db['database'], '/').'-(\d{4}-\d\d-\d\d)\.sql\.gz$/D';
        $days = [];
        foreach (is_dir($this->dir) ? scandir($this->dir) : [] as $name) {
            if (preg_match($pattern, $name, $match)) {
                $days[] = $match[1];
            }
        }
        rsort($days);

        return $days;
    }

    private function path(string $label): string
    {
        return "{$this->dir}/{$this->db['database']}-$label.sql.gz";
    }

    /** @return array{resource, array<int, resource>, resource} process, pipes, and a file with its error messages */
    private function start(string $program, array $arguments): array
    {
        $errors = tmpfile();
        $command = [
            config('gym.mysql_bin')."/$program",
            "--host={$this->db['host']}",
            "--port={$this->db['port']}",
            "--user={$this->db['username']}",
            '--default-character-set=utf8mb4',
            ...$arguments,
        ];
        // Other users can read a command line, but not the environment.
        $environment = ['MYSQL_PWD' => (string) $this->db['password']] + getenv();
        $process = @proc_open($command, [['pipe', 'r'], ['pipe', 'w'], $errors], $pipes, null, $environment);
        if (! $process) {
            throw new RuntimeException("Cannot run $command[0]. Set MYSQL_BIN in backend/.env.");
        }

        return [$process, $pipes, $errors];
    }
}
