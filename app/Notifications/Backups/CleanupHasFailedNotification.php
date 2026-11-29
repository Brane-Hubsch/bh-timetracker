<?php

namespace App\Notifications\Backups;

use App\Support\Mail\TimeReportMail;
use Illuminate\Notifications\Messages\MailMessage;
use Spatie\Backup\Notifications\Notifications\CleanupHasFailedNotification as SpatieNotification;

final class CleanupHasFailedNotification extends SpatieNotification
{
    public function toMail(): MailMessage
    {
        // Spatie's cleanup command logs the message, so report the exception before sending the alert.
        report($this->event->exception);

        $brand = TimeReportMail::brand();

        return BackupAlertMail::make(
            $this->event,
            "Cleaning up {$brand} backups failed",
            "{$brand} backup cleanup failed",
            "An error occurred while cleaning up old {$brand} backups.",
            'Exception message',
            [$this->event->exception->getMessage()],
        );
    }
}
