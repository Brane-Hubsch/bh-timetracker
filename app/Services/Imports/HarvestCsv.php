<?php

namespace App\Services\Imports;

use App\Data\TimeEntryImportRow;
use App\Enums\ImportPlatform;
use DateTimeImmutable;
use DateTimeZone;

/** Reads Harvest's Detailed time report and account-wide Export all time CSV. */
final class HarvestCsv
{
    private const array REQUIRED = ['date', 'project', 'hours', 'first name', 'last name'];

    private const array DATE_FORMATS = ['Y-m-d', 'n/j/Y', 'm/d/Y', 'n/d/Y', 'm/j/Y'];

    public static function fromString(string $contents): TimeEntryImportCsv
    {
        $records = TimeEntryCsvReader::read($contents, self::REQUIRED, 'Harvest');
        $dateFormat = TimeEntryCsvReader::detectDateFormat(array_column($records, 'date'), self::DATE_FORMATS);
        $rows = [];
        $errors = [];

        foreach ($records as $line => $record) {
            $name = trim($record['first name'].' '.$record['last name']);

            if ($name === '') {
                $errors[] = ['line' => $line, 'message' => __('The row has no user name.')];

                continue;
            }

            $duration = self::durationInSeconds($record['hours']);
            $startClock = $record['started at'] ?? '';
            $endClock = $record['ended at'] ?? '';
            $dateOnly = $startClock === '' && $endClock === '';
            $start = TimeEntryCsvReader::dateTime($record['date'], $dateOnly ? '00:00' : $startClock, $dateFormat);
            $end = $dateOnly ? $start : TimeEntryCsvReader::dateTime($record['date'], $endClock, $dateFormat);

            if ($start !== null && $end !== null && ! $dateOnly && $end <= $start) {
                $end = self::overnightEnd($start, $end, $duration);
            }

            if ($start === null || $end === null) {
                $errors[] = ['line' => $line, 'message' => __('The date or time could not be read.')];

                continue;
            }

            if ($dateOnly && $duration === null) {
                $errors[] = ['line' => $line, 'message' => __('The duration could not be read.')];

                continue;
            }

            $rows[] = new TimeEntryImportRow(
                line: $line,
                email: null,
                userName: $name,
                client: self::optional($record['client'] ?? ''),
                project: self::optional($record['project']),
                task: self::optional($record['task'] ?? ''),
                description: self::optional($record['notes'] ?? ''),
                tags: [],
                start: $start,
                end: $end,
                billable: TimeEntryCsvReader::billable($record['billable?'] ?? $record['billable'] ?? ''),
                sourceUserId: self::optional($record['employee id'] ?? ''),
                durationSeconds: $dateOnly ? $duration : null,
            );
        }

        return new TimeEntryImportCsv($rows, $errors, $dateFormat, ImportPlatform::Harvest);
    }

    private static function optional(string $value): ?string
    {
        return $value === '' ? null : $value;
    }

    private static function durationInSeconds(string $hours): ?int
    {
        if (! preg_match('/^\d+(?:[.,]\d+)?$/D', $hours)) {
            return null;
        }

        $seconds = round((float) str_replace(',', '.', $hours) * 3600);

        return $seconds > 0 && $seconds < PHP_INT_MAX ? (int) $seconds : null;
    }

    /** Harvest uses the start date for both clocks. Check Hours before assuming the end is next day. */
    private static function overnightEnd(string $start, string $end, ?int $duration): ?string
    {
        if ($duration === null) {
            return null;
        }

        $wallClock = new DateTimeZone('UTC');
        $startedAt = new DateTimeImmutable($start, $wallClock);
        $endedAt = (new DateTimeImmutable($end, $wallClock))->modify('+1 day');
        $seconds = $endedAt->getTimestamp() - $startedAt->getTimestamp();

        // The clocks can have minute precision while Hours is exported to two decimal places.
        return abs($seconds - $duration) <= 60 ? $endedAt->format('Y-m-d H:i:s') : null;
    }
}
