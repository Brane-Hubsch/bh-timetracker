<?php

namespace App\Services\Imports;

use App\Data\TimeEntryImportRow;
use App\Enums\ImportPlatform;
use App\Models\TimeEntry;

/** Reads the raw Logged Time report exported by Tempo Timesheets for Jira Cloud. */
final class TempoTimesheetsCsv
{
    private const array DATE_FORMATS = [
        'Y-m-d', 'Y-n-j', 'Y-m-j', 'Y-n-d', 'Y/m/d',
        'd.m.Y', 'j.n.Y', 'd-m-Y', 'm-d-Y', 'd/m/Y', 'm/d/Y',
        'j/n/Y', 'n/j/Y', 'j/m/Y', 'm/j/Y', 'd/n/Y', 'n/d/Y',
    ];

    public static function fromString(string $contents): TimeEntryImportCsv
    {
        $columns = TimeEntryCsvReader::columns($contents);
        $records = TimeEntryCsvReader::read($contents, [
            'work date',
            'full name',
            isset($columns['issue key']) ? 'issue key' : 'work item key',
            isset($columns['hours']) ? 'hours' : (isset($columns['logged hours']) ? 'logged hours' : 'logged seconds'),
        ], 'Tempo Timesheets');

        $dates = array_map(fn (array $record): array => explode(' ', str_replace('T', ' ', $record['work date']), 2), $records);
        $dateFormat = TimeEntryCsvReader::detectDateFormat(array_column($dates, 0), self::DATE_FORMATS);
        $rows = [];
        $errors = [];

        foreach ($records as $line => $record) {
            $accountId = self::value($record, 'user account id');
            $name = self::value($record, 'full name') ?? $accountId;
            $clock = $dates[$line][1] ?? null;
            $startedAt = TimeEntryCsvReader::dateTime($dates[$line][0], $clock ?? '00:00', $dateFormat);
            $duration = self::seconds(self::value($record, 'logged seconds'), self::value($record, 'logged hours', 'hours'));
            $billableSeconds = self::value($record, 'billable seconds');
            $billableHours = self::value($record, 'billable hours', 'billed hours');
            $billable = self::seconds($billableSeconds, $billableHours);

            $error = match (true) {
                $name === null => 'The row has no user name.',
                $startedAt === null => 'The date or time could not be read.',
                $duration === null || $duration === 0 => 'The duration could not be read.',
                ($billableSeconds !== null || $billableHours !== null) && $billable === null => 'The billable duration could not be read.',
                $billable !== null && $billable > $duration => 'The billable duration exceeds the logged duration.',
                default => null,
            };

            if ($error !== null) {
                $translated = __($error);
                $errors[] = ['line' => $line, 'message' => is_string($translated) ? $translated : $error];

                continue;
            }

            $task = implode(' ', array_filter([
                self::value($record, 'work item key', 'issue key'),
                self::value($record, 'work item summary', 'issue summary'),
            ], fn (?string $value): bool => $value !== null));

            $rows[] = new TimeEntryImportRow(
                line: $line,
                email: null,
                userName: $name,
                client: self::value($record, 'account customer'),
                project: self::value($record, 'space name', 'project name', 'space key', 'project key'),
                task: $task === '' ? null : $task,
                description: self::value($record, 'work description'),
                tags: [],
                start: $startedAt,
                end: $startedAt,
                billable: match ($billable) {
                    0 => false,
                    $duration => true,
                    default => null,
                },
                sourceUserId: $accountId,
                durationSeconds: $duration,
                hasStartTime: $clock !== null,
                sourceReference: self::value($record, 'tempo worklog id'),
                billableSeconds: $billable,
            );
        }

        return new TimeEntryImportCsv($rows, $errors, $dateFormat, ImportPlatform::TempoTimesheets);
    }

    /** @param array<string, string> $record */
    private static function value(array $record, string ...$columns): ?string
    {
        foreach ($columns as $column) {
            $value = $record[$column] ?? '';

            if ($value !== '') {
                return $value;
            }
        }

        return null;
    }

    private static function seconds(?string $seconds, ?string $hours): ?int
    {
        if ($seconds !== null) {
            if (! ctype_digit($seconds)) {
                return null;
            }

            $value = (float) $seconds;
        } elseif ($hours !== null && preg_match('/^\d+(?:[.,]\d+)?$/D', $hours) === 1) {
            $value = round((float) str_replace(',', '.', $hours) * 3600);
        } else {
            return null;
        }

        return $value <= TimeEntry::MAX_DURATION_SECONDS * TimeEntryCsvReader::MAX_ROWS ? (int) $value : null;
    }
}
