<?php

namespace App\Notifications\Backups;

use App\Support\Mail\TimeReportMail;
use Illuminate\Notifications\Messages\MailMessage;
use Spatie\Backup\Notifications\Notifications\UnhealthyBackupWasFoundNotification as SpatieNotification;

final class UnhealthyBackupWasFoundNotification extends SpatieNotification
{
    public function toMail(): MailMessage
    {
        $brand = TimeReportMail::brand();

        return BackupAlertMail::make(
            $this->event,
            "{$brand} backups are unhealthy",
            "{$brand} backup check failed",
            "{$brand}’s backups did not pass the latest health check.",
            'Backup status',
            array_values($this->event->failureMessages
                ->map(fn (array $failure): string => "[{$failure['check']}] {$failure['message']}")
                ->all()),
        );
    }
}
