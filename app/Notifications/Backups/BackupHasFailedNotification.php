<?php

namespace App\Notifications\Backups;

use App\Support\Mail\TimeReportMail;
use Illuminate\Notifications\Messages\MailMessage;
use Spatie\Backup\Notifications\Notifications\BackupHasFailedNotification as SpatieNotification;

final class BackupHasFailedNotification extends SpatieNotification
{
    public function toMail(): MailMessage
    {
        $brand = TimeReportMail::brand();

        return BackupAlertMail::make(
            $this->event,
            "Failed backup of {$brand}",
            "{$brand} backup failed",
            "An error occurred while backing up {$brand}.",
            'Exception message',
            [$this->event->exception->getMessage()],
        );
    }
}
