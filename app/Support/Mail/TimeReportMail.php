<?php

namespace App\Support\Mail;

use Illuminate\Notifications\Messages\MailMessage;

final class TimeReportMail extends MailMessage
{
    /** @param list<string> $details */
    public function __construct(
        string $heading,
        string $reason,
        ?string $detailLabel = null,
        array $details = [],
        ?string $locale = null,
    ) {
        $locale ??= app()->getLocale();
        $brand = self::brand();

        $this->view(['html' => 'emails.message', 'text' => 'emails.message-text'], [
            'brand' => $brand,
            'language' => str_replace('_', '-', $locale),
            'heading' => $heading,
            'reason' => $reason,
            'automaticNotice' => __('Automated message from :app.', ['app' => $brand], $locale),
            'linkHint' => __('Button not working? Copy the link into your browser.', [], $locale),
            'detailLabel' => $detailLabel,
            'details' => $details,
        ]);
    }

    public static function brand(): string
    {
        $senderName = config('mail.from.name');

        return is_string($senderName) && $senderName !== '' ? $senderName : config()->string('app.name');
    }
}
