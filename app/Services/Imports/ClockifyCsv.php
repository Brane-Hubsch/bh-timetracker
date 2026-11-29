<?php

namespace App\Services\Imports;

use App\Data\TimeEntryImportRow;
use Illuminate\Validation\ValidationException;

/** Reads time entries from a Clockify detailed report or user data export. */
final class ClockifyCsv
{
    /** @var list<string> */
    private const array REQUIRED = ['project', 'client', 'description', 'user', 'email', 'start date', 'start time', 'end date', 'end time'];

    /** @var non-empty-list<string> */
    private const array DATE_FORMATS = ['m-d-Y', 'd-m-Y', 'Y-m-d', 'm/d/Y', 'd/m/Y', 'Y/m/d', 'd.m.Y'];

    /**
     * @throws ValidationException when the file is not a Clockify export at all
     */
    public static function read(string $path): TimeEntryImportCsv
    {
        $contents = @file_get_contents($path);

        if ($contents === false) {
            throw ValidationException::withMessages(['file' => __('The file could not be read.')]);
        }

        return self::fromString($contents);
    }

    /**
     * @throws ValidationException when the text is not a Clockify export at all
     */
    public static function fromString(string $contents): TimeEntryImportCsv
    {
        $columns = TimeEntryCsvReader::columns($contents);

        // A Toggl Track detailed export can have the same timestamp columns as Clockify.
        if (isset($columns['duration']) && ! isset($columns['duration (h)']) && ! isset($columns['duration (decimal)'])) {
            throw ValidationException::withMessages(['file' => __('This does not look like a Clockify CSV export.')]);
        }

        $raw = TimeEntryCsvReader::read($contents, self::REQUIRED, 'Clockify');
        $dateFormat = TimeEntryCsvReader::detectDateFormat([
            ...array_column($raw, 'start date'),
            ...array_column($raw, 'end date'),
        ], self::DATE_FORMATS);

        $rows = [];
        $errors = [];

        foreach ($raw as $line => $values) {
            $email = mb_strtolower($values['email']);
            $start = TimeEntryCsvReader::dateTime($values['start date'], $values['start time'], $dateFormat);
            $end = TimeEntryCsvReader::dateTime($values['end date'], $values['end time'], $dateFormat);

            if ($email === '') {
                $errors[] = ['line' => $line, 'message' => __('The row has no email address.')];

                continue;
            }

            if ($start === null || $end === null) {
                $errors[] = ['line' => $line, 'message' => __('The date or time could not be read.')];

                continue;
            }

            $tags = $values['tags'] ?? '';

            $rows[] = new TimeEntryImportRow(
                line: $line,
                email: $email,
                userName: $values['user'] ?: $email,
                client: $values['client'] ?: null,
                project: $values['project'] ?: null,
                task: ($values['task'] ?? '') ?: null,
                description: $values['description'] ?: null,
                tags: $tags === '' ? [] : array_values(array_filter(array_map('trim', explode(',', $tags)))),
                start: $start,
                end: $end,
                billable: TimeEntryCsvReader::billable($values['billable'] ?? ''),
            );
        }

        return new TimeEntryImportCsv($rows, $errors, $dateFormat);
    }
}
