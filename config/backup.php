<?php

use App\Notifications\Backups\BackupHasFailedNotification;
use App\Notifications\Backups\CleanupHasFailedNotification;
use App\Notifications\Backups\UnhealthyBackupWasFoundNotification;
use App\Support\Backups\NewestBackupIsNotMuchSmaller;
use Spatie\Backup\Notifications\Notifiable;
use Spatie\Backup\Notifications\Notifications\BackupWasSuccessfulNotification;
use Spatie\Backup\Notifications\Notifications\CleanupWasSuccessfulNotification;
use Spatie\Backup\Notifications\Notifications\HealthyBackupWasFoundNotification;
use Spatie\Backup\Tasks\Cleanup\Strategies\DefaultStrategy;
use Spatie\Backup\Tasks\Monitor\HealthChecks\MaximumAgeInDays;
use Spatie\Backup\Tasks\Monitor\HealthChecks\MaximumStorageInMegabytes;
use Spatie\DbDumper\Compressors\GzipCompressor;

/*
 * Nightly backups (spatie/laravel-backup), scheduled in routes/console.php: a dump of the database and
 * the uploaded images, zipped, encrypted with BACKUP_ARCHIVE_PASSWORD and written to the "backups"
 * disk (an S3-compatible bucket such as Cloudflare R2, see config/filesystems.php). Restoring is
 * described in docs/self-hosting.md.
 */

$name = env('BACKUP_NAME', 'bh-timetracker');
$disk = env('BACKUP_DISK', 'backups');
$notificationEmail = trim((string) env('BACKUP_NOTIFICATION_EMAIL', ''));
$senderEmail = trim((string) env('MAIL_FROM_ADDRESS', ''));
$alertChannels = $notificationEmail !== '' && $senderEmail !== '' ? ['mail'] : [];

/*
 * Backups are optional. BACKUP_ENABLED=true/false decides; when it is not set (or empty, as compose.yaml
 * passes it), they are on exactly when a backup bucket is configured.
 */
$enabled = env('BACKUP_ENABLED');
$enabled = $enabled === null || $enabled === ''
    ? null
    : filter_var($enabled, FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE);

return [

    /*
     * Whether the nightly backup, cleanup and monitoring run (routes/console.php). Running
     * php artisan backup:run by hand works either way.
     */
    'enabled' => $enabled ?? filled(env('BACKUP_AWS_BUCKET')),

    'backup' => [
        /*
         * Also the directory in the bucket the archives are written to.
         */
        'name' => $name,

        'source' => [
            'files' => [
                /*
                 * Only the uploaded images: everything else is in git or can be rebuilt. When the
                 * images live in a bucket themselves (IMAGES_DISK=s3), protect that bucket with
                 * versioning instead.
                 */
                'include' => env('IMAGES_DISK', 'public') === 'public' ? [storage_path('app/public/images')] : [],

                'exclude' => [],

                'follow_links' => false,

                'ignore_unreadable_directories' => false,

                /*
                 * Paths in the archive start at images/, matching the public disk.
                 */
                'relative_path' => storage_path('app/public'),
            ],

            /*
             * pg_dump must be installed on the server in the same major version as the database
             * server (set DB_DUMP_BINARY_PATH, see config/database.php, when it is not on the PATH).
             */
            'databases' => [
                env('DB_CONNECTION', 'sqlite'),
            ],
        ],

        'database_dump_compressor' => GzipCompressor::class,

        'database_dump_file_timestamp_format' => null,

        'database_dump_filename_base' => 'database',

        'database_dump_file_extension' => '',

        'destination' => [
            'compression_method' => ZipArchive::CM_DEFAULT,

            'compression_level' => 9,

            'filename_prefix' => '',

            'disks' => [
                $disk,
            ],

            'continue_on_failure' => false,
        ],

        'temporary_directory' => storage_path('app/backup-temp'),

        /*
         * Archives are encrypted with AES-256. Keep the password outside the server as well: without
         * it the backups cannot be opened.
         */
        'password' => env('BACKUP_ARCHIVE_PASSWORD'),

        'encryption' => 'aes256',

        'verify_backup' => true,

        /*
         * A second try covers a short network or bucket hiccup.
         */
        'tries' => 2,

        'retry_delay' => 300,
    ],

    /*
     * Failures go by mail only when the installation configures both addresses.
     */
    'notifications' => [
        'notifications' => [
            BackupHasFailedNotification::class => $alertChannels,
            UnhealthyBackupWasFoundNotification::class => $alertChannels,
            CleanupHasFailedNotification::class => $alertChannels,
            BackupWasSuccessfulNotification::class => [],
            HealthyBackupWasFoundNotification::class => [],
            CleanupWasSuccessfulNotification::class => [],
        ],

        'notifiable' => Notifiable::class,

        /*
         * Spatie accepts an empty recipient list and an unset (empty string) sender.
         */
        'mail' => [
            'to' => $notificationEmail !== '' ? $notificationEmail : [],

            'from' => [
                'address' => $senderEmail,
                'name' => env('MAIL_FROM_NAME', env('APP_NAME', 'BH Timetracker')),
            ],
        ],

        'slack' => [
            'webhook_url' => '',
            'channel' => null,
            'username' => null,
            'icon' => null,
        ],

        'discord' => [
            'webhook_url' => '',
            'username' => '',
            'avatar_url' => '',
        ],

        'webhook' => [
            'url' => '',
        ],
    ],

    'log_channel' => null,

    /*
     * Checked every morning by backup:monitor: the newest backup must be less than a day old, not much
     * smaller than the one before it, and all backups together must stay below the size limit.
     */
    'monitor_backups' => [
        [
            'name' => $name,
            'disks' => [$disk],
            'health_checks' => [
                MaximumAgeInDays::class => 1,
                NewestBackupIsNotMuchSmaller::class => 0.5,
                MaximumStorageInMegabytes::class => 5000,
            ],
        ],
    ],

    'cleanup' => [
        'strategy' => DefaultStrategy::class,

        /*
         * The periods follow each other: every backup for a week, one a day until 30 days, then one a
         * week for another 8 weeks and one a month for another 12 months. The newest backup is
         * never deleted.
         */
        'default_strategy' => [
            'keep_all_backups_for_days' => 7,

            'keep_daily_backups_for_days' => 23,

            'keep_weekly_backups_for_weeks' => 8,

            'keep_monthly_backups_for_months' => 12,

            'keep_yearly_backups_for_years' => 0,

            'delete_oldest_backups_when_using_more_megabytes_than' => 5000,
        ],

        'tries' => 2,

        'retry_delay' => 300,
    ],

];
