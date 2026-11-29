<?php

namespace App\Services\Imports;

use App\Data\TimeEntryImportRow;
use App\Enums\ImportPlatform;

/** Reads individual time entries from Toggl Track's Detailed report or yearly Time Entries CSV. */
final class TogglTrackCsv
{
    private const array REQUIRED = ['user', 'email', 'start date', 'start time', 'duration'];

    private const array DATE_FORMATS = ['Y-m-d', 'm/d/Y', 'd/m/Y', 'm-d-Y', 'd-m-Y', 'd.m.Y'];

    public static function fromString(string $contents): TimeEntryImportCsv
    {
        $columns = TimeEntryCsvReader::columns($contents);
        $endDateColumn = isset($columns['stop date']) ? 'stop date' : 'end date';
        $endTimeColumn = isset($columns['stop time']) ? 'stop time' : 'end time';
        $records = TimeEntryCsvReader::read($contents, [...self::REQUIRED, $endDateColumn, $endTimeColumn], 'Toggl Track');
        $dateFormat = TimeEntryCsvReader::detectDateFormat(array_merge(
            array_column($records, 'start date'),
            array_column($records, $endDateColumn),
        ), self::DATE_FORMATS);

        $rows = [];
        $errors = [];

        foreach ($records as $line => $record) {
            $email = mb_strtolower($record['email']);
            $start = TimeEntryCsvReader::dateTime($record['start date'], $record['start time'], $dateFormat);
            $end = TimeEntryCsvReader::dateTime($record[$endDateColumn], $record[$endTimeColumn], $dateFormat);

            if ($email === '') {
                $errors[] = ['line' => $line, 'message' => __('The row has no email address.')];

                continue;
            }

            if ($start === null || $end === null) {
                $errors[] = ['line' => $line, 'message' => __('The date or time could not be read.')];

                continue;
            }

            $tags = array_map('trim', explode(',', $record['tags'] ?? ''));
            $rows[] = new TimeEntryImportRow(
                line: $line,
                email: $email,
                userName: self::optional($record, 'user') ?? $email,
                client: self::optional($record, 'client'),
                project: self::optional($record, 'project'),
                task: self::optional($record, 'task'),
                description: self::optional($record, 'description'),
                tags: array_values(array_filter($tags, fn (string $tag) => $tag !== '')),
                start: $start,
                end: $end,
                billable: TimeEntryCsvReader::billable($record['billable'] ?? ''),
            );
        }

        return new TimeEntryImportCsv($rows, $errors, $dateFormat, ImportPlatform::TogglTrack);
    }

    /** @param array<string, string> $record */
    private static function optional(array $record, string $column): ?string
    {
        $value = $record[$column] ?? '';

        return $value === '' ? null : $value;
    }
}
