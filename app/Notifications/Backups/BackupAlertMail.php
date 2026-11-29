<?php

namespace App\Notifications\Backups;

use App\Support\Mail\TimeReportMail;
use Spatie\Backup\Config\Config;
use Spatie\Backup\Events\BackupHasFailed;
use Spatie\Backup\Events\CleanupHasFailed;
use Spatie\Backup\Events\UnhealthyBackupWasFound;

final class BackupAlertMail
{
    /** @param list<string> $details */
    public static function make(
        BackupHasFailed|CleanupHasFailed|UnhealthyBackupWasFound $event,
        string $subject,
        string $heading,
        string $body,
        string $detailLabel,
        array $details,
    ): TimeReportMail {
        $from = app(Config::class)->notifications->mail->from;

        // Use the event's destination. Looking up backups again could suppress the alert during an outage.
        if (filled($event->backupName)) {
            $details[] = 'Backup: '.$event->backupName;
        }

        if (filled($event->diskName)) {
            $details[] = 'Disk: '.$event->diskName;
        }

        $details[] = 'Environment: '.app()->environment();

        return (new TimeReportMail(
            $heading,
            'This alert was sent to the configured backup notification address.',
            $detailLabel,
            $details,
            locale: 'en',
        ))
            ->error()
            ->from($from->address, $from->name)
            ->subject($subject)
            ->line($body);
    }
}
