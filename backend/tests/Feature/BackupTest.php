<?php

namespace Tests\Feature;

use App\Models\Member;
use App\Services\BackupService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

/** Uses its own database, because restoring replaces the whole database. */
class BackupTest extends TestCase
{
    private const NAME = 'gesgym_test_backup';

    private string $dir;

    protected function setUp(): void
    {
        parent::setUp();
        $this->dir = storage_path('framework/testing/backups');
        File::deleteDirectory($this->dir);
        config(['gym.backup_dir' => $this->dir, 'database.connections.mysql.database' => '']);
        DB::purge();
        DB::statement('DROP DATABASE IF EXISTS '.self::NAME);
        DB::statement('CREATE DATABASE '.self::NAME.' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
        config(['database.connections.mysql.database' => self::NAME]);
        DB::purge();
        $this->artisan('migrate')->assertSuccessful();
    }

    protected function tearDown(): void
    {
        DB::statement('DROP DATABASE IF EXISTS '.self::NAME);
        File::deleteDirectory($this->dir);
        // The other tests connect to their own database again.
        DB::purge();
        parent::tearDown();
    }

    private function path(string $label): string
    {
        return "$this->dir/".self::NAME."-$label.sql.gz";
    }

    private function add(string $name): void
    {
        Member::factory()->create(['name' => $name]);
    }

    private function restore(string $file, string $answer = 'yes'): int
    {
        return $this->artisan('gym:restore', ['file' => $file])
            ->expectsQuestion('All data in '.self::NAME." will be replaced with $file. Type yes to continue", $answer)
            ->run();
    }

    public function test_saves_one_complete_file_per_day(): void
    {
        $today = $this->path($this->day());
        $this->add('Sara');
        $this->artisan('gym:backup')->assertSuccessful();
        $this->assertSame($this->day(), app(BackupService::class)->lastDay());
        $first = md5_file($today);
        $this->add('Omar');
        $this->artisan('gym:backup')->assertSuccessful();
        $this->assertCount(1, glob("$this->dir/*"));
        $good = md5_file($today);
        $this->assertNotSame($first, $good);

        config(['database.connections.mysql.port' => 1]);
        $this->artisan('gym:backup')->assertFailed();
        config(['database.connections.mysql.port' => env('DB_PORT', 3306), 'gym.mysql_bin' => 'C:/nowhere']);
        $this->artisan('gym:backup')->assertFailed();
        $this->assertSame([$today], glob("$this->dir/*"));
        $this->assertSame($good, md5_file($today));
    }

    public function test_restores_a_backup_and_keeps_what_it_replaced(): void
    {
        $today = $this->path($this->day());
        $names = fn () => Member::orderBy('id')->pluck('name')->all();
        $this->add("سارة 💪 O'Neil");
        $this->artisan('gym:backup')->assertSuccessful();
        $this->add('Added later');

        $this->assertSame(1, $this->restore($today, 'no'));
        $cut = "$this->dir/cut.sql.gz";
        file_put_contents($cut, substr(file_get_contents($today), 0, -200));
        $this->artisan('gym:restore', ['file' => $cut])->assertFailed();
        unlink($cut);
        $this->artisan('gym:restore', ['file' => $cut])->assertFailed();
        $this->assertCount(2, $names());

        DB::table('sessions')->insert(['id' => 'x', 'payload' => '', 'last_activity' => time()]);
        $this->artisan('gym:backup')->assertSuccessful();
        $this->assertSame(0, $this->restore($today));
        $this->assertCount(2, $names());
        $this->assertSame(0, DB::table('sessions')->count());

        Member::query()->delete();
        $this->assertSame(0, $this->restore($today));
        $this->assertSame(["سارة 💪 O'Neil", 'Added later'], $names());
        $saved = glob("$this->dir/*-before-restore-*");
        $this->assertCount(2, $saved);

        DB::statement('DROP DATABASE '.self::NAME);
        DB::purge();
        $this->assertSame(0, $this->restore($today));
        $this->assertCount(2, $names());
    }

    public function test_keeps_the_newest_ninety(): void
    {
        File::makeDirectory($this->dir);
        for ($i = 4; $i < 100; $i++) {
            touch($this->path($this->day("-$i days")));
        }
        touch("$this->dir/".self::NAME.'_other-2020-01-01.sql.gz');
        touch($this->path('2020-01-01-before-restore-120000'));
        $this->assertSame($this->day('-4 days'), app(BackupService::class)->lastDay());

        $this->artisan('gym:backup')->assertSuccessful();
        $this->assertFileExists($this->path($this->day('-92 days')));
        $this->assertFileDoesNotExist($this->path($this->day('-93 days')));
        $this->assertCount(2, glob("$this->dir/*2020-01-01*"));
    }
}
