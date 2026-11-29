<?php

namespace App\Services\Imports;

use App\Data\TimeEntryImportRow;
use App\Enums\ImportPlatform;
use Illuminate\Validation\ValidationException;

/** Reads detailed Fortnox Tid registrations via a confirmed column mapping. */
final class FortnoxTidCsv
{
    private const array COLUMN_ALIASES = [
        'date' => ['datum', 'registreringsdatum', 'arbetsdatum', 'work date', 'worked date', 'workeddate', 'date'],
        'person' => ['användare', 'användarnamn', 'medarbetare', 'anställd', 'namn', 'user name', 'username', 'employee', 'name', 'user'],
        'email' => ['e-post', 'e-postadress', 'email', 'email address'],
        'person_id' => ['användar-id', 'användarid', 'anställningsnummer', 'user id', 'userid', 'employee id'],
        'worked_hours' => ['arbetade h', 'arbetade timmar', 'arbetad tid (h)', 'arbetad tid', 'worked hours', 'workedhours', 'hours worked'],
        'start_time' => ['starttid', 'start tid', 'start time', 'starttime'],
        'end_time' => ['stopptid', 'sluttid', 'stop time', 'stoptime', 'end time'],
        'client' => ['kundnamn', 'kund', 'customer name', 'customer', 'client name', 'client'],
        'project' => ['projektnamn', 'projekt', 'project name', 'project'],
        'task' => ['artikelbenämning', 'tjänst', 'artikel', 'service', 'article description'],
        'description' => ['anteckning', 'anteckningar', 'fakturatext', 'note', 'notes', 'invoice text', 'description'],
        'billable' => ['debiterbar', 'fakturerbar', 'billable'],
        'registration_id' => ['registrerings-id', 'registreringsid', 'registration id', 'registrationid'],
        'registration_code' => ['registreringskod', 'registreringstyp', 'registration code', 'registration type'],
    ];

    private const array DATE_FORMATS = ['Y-m-d', 'd/m/Y', 'j/n/Y', 'd-m-Y', 'd.m.Y', 'Y/m/d'];

    private const array ABSENCE_CODES = [
        'ASK', 'FPE', 'FRA', 'FR1', 'KOM', 'PER', 'SEM', 'SJK', 'TJL', 'VAB',
        'ABSENCE', 'FRÅNVARO', 'FÖRÄLDRALEDIGHET', 'SEMESTER', 'SJUKFRÅNVARO', 'VÅRD AV BARN',
    ];

    /** @return array<string, string> */
    public static function suggestColumns(string $contents): array
    {
        $headers = TimeEntryCsvReader::columns($contents);
        $columns = [];

        foreach (self::COLUMN_ALIASES as $field => $aliases) {
            foreach ($aliases as $alias) {
                if (isset($headers[$alias])) {
                    $columns[$field] = $alias;

                    break;
                }
            }
        }

        return $columns;
    }

    /** @param array<string, string> $columnMap */
    public static function fromString(string $contents, array $columnMap): TimeEntryImportCsv
    {
        $columns = self::validateColumns($contents, $columnMap);
        $records = TimeEntryCsvReader::read($contents, [], 'Fortnox Tid');
        $dateFormat = TimeEntryCsvReader::detectDateFormat(array_column($records, $columns['date']), self::DATE_FORMATS);
        $rows = [];
        $errors = [];

        foreach ($records as $line => $record) {
            $value = fn (string $field): string => $record[$columns[$field] ?? ''] ?? '';
            $error = static fn (string $message): array => ['line' => $line, 'message' => $message];

            if (self::isAbsence($value('registration_code'))) {
                $errors[] = $error(__('This row is an absence registration.'));

                continue;
            }

            $email = mb_strtolower($value('email'));
            $personId = $value('person_id');
            $name = self::optional($value('person')) ?? self::optional($email) ?? $personId;

            if ($name === '') {
                $errors[] = $error(__('The row has no user name.'));

                continue;
            }

            $startClock = $value('start_time');
            $endClock = $value('end_time');
            $dateOnly = $startClock === '' && $endClock === '';
            $date = $value('date');
            $start = TimeEntryCsvReader::dateTime($date, $dateOnly ? '00:00' : $startClock, $dateFormat);
            $end = $dateOnly ? $start : TimeEntryCsvReader::dateTime($date, $endClock, $dateFormat);

            if ($start === null || $end === null || (! $dateOnly && $end <= $start)) {
                $errors[] = $error(__('The date or time could not be read.'));

                continue;
            }

            $duration = $dateOnly ? self::durationInSeconds($value('worked_hours')) : null;

            if ($dateOnly && $duration === null) {
                $errors[] = $error(__('The duration could not be read.'));

                continue;
            }

            $billableValue = $value('billable');
            $billable = TimeEntryCsvReader::billable($billableValue);

            if ($billableValue !== '' && $billable === null) {
                $errors[] = $error(__('The billable status could not be read.'));

                continue;
            }

            $rows[] = new TimeEntryImportRow(
                line: $line,
                email: self::optional($email),
                userName: $name,
                client: self::optional($value('client')),
                project: self::optional($value('project')),
                task: self::optional($value('task')),
                description: self::optional($value('description')),
                tags: [],
                start: $start,
                end: $end,
                billable: $billable,
                sourceUserId: self::optional($personId),
                durationSeconds: $duration,
                sourceReference: self::optional($value('registration_id')),
            );
        }

        return new TimeEntryImportCsv($rows, $errors, $dateFormat, ImportPlatform::FortnoxTid);
    }

    /**
     * @param  array<string, string>  $columnMap
     * @return array<string, string>
     */
    private static function validateColumns(string $contents, array $columnMap): array
    {
        $headers = TimeEntryCsvReader::columns($contents);
        $columns = [];

        foreach ($columnMap as $field => $header) {
            $header = mb_strtolower(trim($header));

            if ($header === '') {
                continue;
            }

            if (! isset(self::COLUMN_ALIASES[$field], $headers[$header]) || in_array($header, $columns, true)) {
                throw ValidationException::withMessages([
                    'columns' => __('The selected CSV columns are invalid or used more than once.'),
                ]);
            }

            $columns[$field] = $header;
        }

        $hasPerson = isset($columns['person']) || isset($columns['email']) || isset($columns['person_id']);
        $starts = isset($columns['start_time']);
        $ends = isset($columns['end_time']);

        if (! isset($columns['date']) || ! $hasPerson || $starts !== $ends || (! $starts && ! isset($columns['worked_hours']))) {
            throw ValidationException::withMessages([
                'columns' => __('Select a date, a person identifier, and either worked hours or both clock times.'),
            ]);
        }

        return $columns;
    }

    private static function isAbsence(string $value): bool
    {
        $code = mb_strtoupper(trim(preg_split('/\s+[-–—]\s+/u', $value, 2)[0] ?? ''));

        return in_array($code, self::ABSENCE_CODES, true);
    }

    private static function durationInSeconds(string $value): ?int
    {
        if (preg_match('/\A(\d+):([0-5]\d)(?::([0-5]\d))?\z/', $value, $parts)) {
            $seconds = (float) $parts[1] * 3600 + (int) $parts[2] * 60 + (int) ($parts[3] ?? 0);
        } elseif (preg_match('/\A\d+(?:[.,]\d+)?\z/', $value)) {
            $seconds = round((float) str_replace(',', '.', $value) * 3600);
        } else {
            return null;
        }

        return $seconds > 0 && $seconds < PHP_INT_MAX ? (int) $seconds : null;
    }

    private static function optional(string $value): ?string
    {
        return $value === '' ? null : $value;
    }
}
