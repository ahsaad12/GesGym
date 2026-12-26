<?php

// Usage: php backend/tests/backup_test.php
// Set DB_HOST, DB_PORT, DB_USER or DB_PASSWORD to use another MySQL server.

declare(strict_types=1);

use GesGym\Backup;
use GesGym\Config;
use GesGym\Database;

require __DIR__ . '/harness.php';

testApi(static function (): void {
    $dir = getenv('BACKUP_DIR');
    $name = getenv('DB_NAME');
    $connect = static fn () => Database::connect(Config::load());
    $today = $connect()->query('SELECT CURRENT_DATE')->fetchColumn();
    $file = static fn (string $day) => "$dir/$name-$day.sql.gz";
    $before = static fn (string $change) => (new DateTimeImmutable($today))->modify($change)->format('Y-m-d');
    $names = static fn () => $connect()->query('SELECT name FROM members ORDER BY id')->fetchAll(PDO::FETCH_COLUMN);
    $add = static fn (string $member) => call('POST', '/api/members', ['name' => $member, 'phone' => '1']);
    $dashboard = static fn () => call('GET', '/api/dashboard')['body']['backup'];

    login('admin@example.com', 'correct horse');
    check('dashboard warns without a backup', $dashboard() === ['last_day' => null, 'is_old' => true]);

    $add("سارة 💪 O'Neil");
    check('backup works', run('backup.php') === 0 && is_file($file($today)));
    check('dashboard shows it', $dashboard() === ['last_day' => $today, 'is_old' => false]);
    $first = md5_file($file($today));
    $add('Omar');
    check('a second run updates the same file', run('backup.php') === 0 && count(glob("$dir/*")) === 1 && md5_file($file($today)) !== $first);

    $good = md5_file($file($today));
    $port = getenv('DB_PORT');
    putenv('DB_PORT=1');
    check('without MySQL it fails', run('backup.php') === 1);
    putenv($port === false ? 'DB_PORT' : "DB_PORT=$port");
    putenv('MYSQL_BIN=C:/nowhere');
    check('without mysqldump it fails', run('backup.php') === 1);
    putenv('MYSQL_BIN');
    check('and the earlier backup is untouched', md5_file($file($today)) === $good && count(glob("$dir/*")) === 1);

    $add('Added after the backup');
    check('restoring asks first', run('restore-backup.php', [$file($today)], "no\n") === 1 && count($names()) === 3);
    $cut = "$dir/cut.sql.gz";
    file_put_contents($cut, substr(file_get_contents($file($today)), 0, -200));
    check('a damaged file is refused', run('restore-backup.php', [$cut], "yes\n") === 1 && count($names()) === 3);
    unlink($cut);
    check('restore brings the data back', run('restore-backup.php', [$file($today)], "yes\n") === 0 && $names() === ["سارة 💪 O'Neil", 'Omar']);
    $saved = glob("$dir/$name-*-before-restore-*.sql.gz");
    check('and keeps what it replaced', count($saved) === 1 && run('restore-backup.php', $saved, "yes\n") === 0 && count($names()) === 3);
    $backup = new Backup(Config::load());
    check('safety copies never replace each other', count(array_unique([$backup->saveBeforeRestore(), $backup->saveBeforeRestore(), $backup->saveBeforeRestore()])) === 3);
    check('the app works after a restore', $add('After')['status'] === 200 && count(call('GET', '/api/members')['body']['items']) === 4);

    $connect()->exec("DROP DATABASE `$name`");
    check('a lost database can be restored', run('restore-backup.php', [$file($today)], "yes\n") === 0 && count($names()) === 2);

    array_map('unlink', glob("$dir/*"));
    for ($i = 4; $i < 100; $i++) {
        touch($file($before("-$i days")));
    }
    touch("$dir/{$name}_other-2020-01-01.sql.gz");
    touch("$dir/$name-2020-01-01-before-restore-120000.sql.gz");
    check('dashboard warns about an old backup', $dashboard() === ['last_day' => $before('-4 days'), 'is_old' => true]);
    run('backup.php');
    check('the newest 90 are kept', is_file($file($today)) && is_file($file($before('-92 days'))) && !is_file($file($before('-93 days'))));
    check('other files are never deleted', count(glob("$dir/*2020-01-01*")) === 2);
});
