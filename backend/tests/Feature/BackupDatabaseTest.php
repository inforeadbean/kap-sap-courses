<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

class BackupDatabaseTest extends TestCase
{
    private string $dir;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDriverName() !== 'sqlite') {
            $this->markTestSkipped('SQLite only.');
        }
        // No RefreshDatabase: VACUUM cannot run inside its transaction. One plain table is enough to check the copy.
        DB::statement('create table if not exists users (id integer primary key, name text)');
        DB::table('users')->insert(['name' => 'Backup check']);
        $this->dir = storage_path('app/private/backups');
        File::deleteDirectory($this->dir);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->dir);
        parent::tearDown();
    }

    public function test_writes_a_readable_copy_and_keeps_only_the_newest(): void
    {
        File::ensureDirectoryExists($this->dir);
        foreach (['2026-01-01', '2026-01-02', '2026-01-03'] as $day) {
            File::put($this->dir."/db-$day.sqlite", 'old');
        }

        $this->artisan('app:backup-db', ['--keep' => 2])->assertSuccessful();

        $files = collect(File::glob($this->dir.'/db-*.sqlite'))->map(fn ($f) => basename($f))->sort()->values()->all();
        $today = 'db-'.now()->timezone('Asia/Kolkata')->format('Y-m-d').'.sqlite';
        $this->assertSame(['db-2026-01-03.sqlite', $today], $files);

        $copy = new \PDO('sqlite:'.$this->dir.'/'.$today);
        $this->assertSame('Backup check', $copy->query('select name from users')->fetchColumn());
    }
}
