<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

/**
 * Daily copy of the SQLite database (scheduled in routes/console.php).
 *
 * Uses SQLite's own `VACUUM INTO`, which makes a consistent copy while the site keeps running (a plain file copy
 * can catch a half-written page). Copies go to storage/app/private/backups/db-YYYY-MM-DD.sqlite and the newest
 * --keep are kept. These live on the same server: download one now and then for a copy off the server.
 */
class BackupDatabase extends Command
{
    protected $signature = 'app:backup-db {--keep=14 : How many daily copies to keep}';

    protected $description = 'Copy the SQLite database to storage/app/private/backups and remove old copies';

    public function handle(): int
    {
        if (DB::connection()->getDriverName() !== 'sqlite') {
            $this->warn('Not a SQLite database: use the database server\'s own backups.');

            return self::SUCCESS;
        }

        $dir = storage_path('app/private/backups');
        File::ensureDirectoryExists($dir, 0750);

        $target = $dir.'/db-'.now()->timezone('Asia/Kolkata')->format('Y-m-d').'.sqlite';
        if (File::exists($target)) {
            File::delete($target); // VACUUM INTO refuses an existing file; a second run the same day replaces it.
        }

        DB::statement('VACUUM INTO ?', [$target]);

        $keep = max(1, (int) $this->option('keep'));
        $copies = collect(File::glob($dir.'/db-*.sqlite'))->sort()->values();
        $copies->slice(0, max(0, $copies->count() - $keep))->each(fn (string $old) => File::delete($old));

        $this->info('Backup written: '.$target.' ('.round(File::size($target) / 1024).' KB)');

        return self::SUCCESS;
    }
}
