<?php

namespace App\Services\Imports;

use App\Data\TimeEntryImportRow;
use App\Enums\ImportPlatform;
use App\Support\DurationParser;
use DateTimeImmutable;
use DateTimeZone;

/** Reads the timesheet rows of QuickBooks Time's Itemized Total Time report. */
final class QuickBooksTimeCsv
{
    private const array REQUIRED = ['username', 'first name', 'last name', 'date', 'in', 'out', 'hours'];

    private const array DATE_FORMATS = ['m/d/Y', 'n/j/Y', 'n/d/Y', 'm/j/Y', 'Y-m-d', 'd/m/Y', 'j/n/Y', 'd/n/Y', 'j/m/Y'];

    public static function fromString(string $contents): TimeEntryImportCsv
    {
        $records = TimeEntryCsvReader::read($contents, self::REQUIRED, 'QuickBooks Time');
        $dateFormat = TimeEntryCsvReader::detectDateFormat(array_column($records, 'date'), self::DATE_FORMATS);
        $durationParser = new DurationParser;
        $rows = [];
        $errors = [];

        foreach ($records as $line => $record) {
            $username = $record['username'];
            $name = trim($record['first name'].' '.$record['last name']);

            if ($name === '' && $username === '') {
                $errors[] = ['line' => $line, 'message' => __('The row has no user name.')];

                continue;
            }

            $timing = self::timing($record, $dateFormat, $durationParser);

            if (is_string($timing)) {
                $errors[] = ['line' => $line, 'message' => $timing];

                continue;
            }

            [$start, $end, $duration] = $timing;
            $email = filter_var($username, FILTER_VALIDATE_EMAIL) === false ? null : mb_strtolower($username);
            [$client, $project] = self::project($record['customer'] ?? '', $record['job'] ?? '');
            $note = $record['notes'] ?? '';
            $service = $record['service item'] ?? $record['service'] ?? '';

            $rows[] = new TimeEntryImportRow(
                line: $line,
                email: $email,
                userName: $name === '' ? $username : $name,
                client: $client,
                project: $project,
                task: $service === '' ? null : $service,
                description: $note === '' ? null : $note,
                tags: [],
                start: $start,
                end: $end,
                billable: TimeEntryCsvReader::billable($record['billable'] ?? ''),
                sourceUserId: $email === null && $username !== '' ? $username : null,
                durationSeconds: $duration,
            );
        }

        return new TimeEntryImportCsv($rows, $errors, $dateFormat, ImportPlatform::QuickBooksTime);
    }

    /**
     * @param  array<string, string>  $record
     * @return array{string, string, ?int}|string
     */
    private static function timing(array $record, string $dateFormat, DurationParser $durationParser): array|string
    {
        $dateOnly = $record['in'] === '' && $record['out'] === '';
        $start = TimeEntryCsvReader::dateTime($record['date'], $dateOnly ? '00:00' : $record['in'], $dateFormat);
        $end = $dateOnly ? $start : TimeEntryCsvReader::dateTime($record['date'], $record['out'], $dateFormat);

        if ($start === null || $end === null) {
            return __('The date or time could not be read.');
        }

        $duration = $durationParser->parse($record['hours']);

        if (($dateOnly || $record['hours'] !== '') && ($duration === null || $duration <= 0)) {
            return __('The duration could not be read.');
        }

        if ($dateOnly) {
            return [$start, $end, $duration];
        }

        if ($end <= $start && $duration === null) {
            return __('The date or time could not be read.');
        }

        $wallClock = new DateTimeZone('UTC');
        $startedAt = new DateTimeImmutable($start, $wallClock);
        $endedAt = new DateTimeImmutable($end, $wallClock);

        if ($endedAt <= $startedAt) {
            $endedAt = $endedAt->modify('+1 day');
        }

        // Decimal hours and the displayed minute clocks can differ slightly through rounding.
        if ($duration !== null && abs($endedAt->getTimestamp() - $startedAt->getTimestamp() - $duration) > 60) {
            return __('The clock times do not match the reported hours.');
        }

        return [$start, $endedAt->format('Y-m-d H:i:s'), null];
    }

    /** @return array{?string, ?string} */
    private static function project(string $customer, string $job): array
    {
        if ($customer !== '' && $job !== '') {
            return [$customer, $job];
        }

        $path = $job === '' ? $customer : $job;
        $parts = array_map('trim', explode('›', $path, 2));

        if (isset($parts[1]) && $parts[0] !== '' && $parts[1] !== '') {
            return [$parts[0], $parts[1]];
        }

        return [null, $path === '' ? null : $path];
    }
}
