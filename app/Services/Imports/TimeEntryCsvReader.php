<?php

namespace App\Services\Imports;

use DateTimeImmutable;
use Illuminate\Validation\ValidationException;

final class TimeEntryCsvReader
{
    public const int MAX_ROWS = 20000;

    private const array TIME_FORMATS = ['G:i', 'H:i', 'G:i:s', 'H:i:s', 'g:i A', 'h:i A', 'g:i:s A', 'h:i:s A', 'g:iA', 'h:iA'];

    /**
     * @param  list<string>  $required
     * @return array<int, array<string, string>>
     */
    public static function read(string $contents, array $required, string $platform): array
    {
        $handle = fopen('php://temp', 'r+');

        if ($handle === false) {
            throw ValidationException::withMessages(['file' => __('The file could not be read.')]);
        }

        fwrite($handle, $contents);
        rewind($handle);

        try {
            $firstLine = (string) fgets($handle);
            $delimiter = self::delimiter($firstLine);
            $columns = self::columns($firstLine);
            self::requireColumns($columns, $required, $platform);

            $rows = [];
            $line = 1;

            while (($values = fgetcsv($handle, null, $delimiter, '"', '')) !== false) {
                $line++;

                if ($values === [null]) {
                    continue;
                }

                if (count($rows) >= self::MAX_ROWS) {
                    throw ValidationException::withMessages(['file' => __('The file has more than :max entries. Export a shorter period at a time.', ['max' => self::MAX_ROWS])]);
                }

                $rows[$line] = array_map(fn (int $index): string => trim((string) ($values[$index] ?? '')), $columns);
            }

            return $rows;
        } finally {
            fclose($handle);
        }
    }

    /** @return array<string, int> */
    public static function columns(string $contents): array
    {
        $columns = [];

        foreach (self::readHeader($contents) as $index => $label) {
            $name = mb_strtolower($label);

            if ($name !== '') {
                $columns[$name] ??= $index;
            }
        }

        return $columns;
    }

    /** @return array<string, string> */
    public static function headerLabels(string $contents): array
    {
        $labels = [];

        foreach (self::readHeader($contents) as $label) {
            if ($label !== '') {
                $labels[mb_strtolower($label)] ??= $label;
            }
        }

        return $labels;
    }

    /** @return list<string> */
    private static function readHeader(string $contents): array
    {
        $line = substr($contents, 0, strcspn($contents, "\r\n"));

        return $line === '' ? [] : array_map(
            fn (?string $name): string => trim((string) $name),
            str_getcsv(self::stripBom($line), self::delimiter($line), '"', ''),
        );
    }

    /**
     * @param  array<string, int>  $columns
     * @param  list<string>  $required
     */
    public static function requireColumns(array $columns, array $required, string $platform): void
    {
        $missing = array_values(array_diff($required, array_keys($columns)));

        if ($missing !== []) {
            $labels = implode(', ', array_map('ucwords', $missing));

            throw ValidationException::withMessages(['file' => $platform === 'Clockify'
                ? __('This does not look like a Clockify CSV export. Missing columns: :columns.', ['columns' => $labels])
                : __('This does not look like a :platform CSV export. Missing columns: :columns.', ['platform' => $platform, 'columns' => $labels])]);
        }
    }

    public static function billable(string $value): ?bool
    {
        return match (mb_strtolower($value)) {
            'yes', 'y', 'true', '1', 'ja' => true,
            'no', 'n', 'false', '0', 'nej' => false,
            default => null,
        };
    }

    private static function delimiter(string $line): string
    {
        return substr_count($line, ';') > substr_count($line, ',') ? ';' : ',';
    }

    /**
     * The first format that reads the most dates in the file.
     *
     * @param  array<int, string>  $dates
     * @param  non-empty-list<string>  $formats
     */
    public static function detectDateFormat(array $dates, array $formats): string
    {
        $dates = array_values(array_unique(array_filter($dates)));

        $best = $formats[0];
        $bestCount = 0;

        foreach ($formats as $format) {
            $count = count(array_filter($dates, fn (string $date) => self::parse($date, $format) !== null));

            if ($count === count($dates)) {
                return $format;
            }

            if ($count > $bestCount) {
                $best = $format;
                $bestCount = $count;
            }
        }

        return $best;
    }

    public static function dateTime(string $date, string $time, string $dateFormat): ?string
    {
        $day = self::parse($date, $dateFormat);
        $clock = null;
        $time = strtoupper(str_replace('.', ':', $time));

        foreach (self::TIME_FORMATS as $format) {
            $clock = self::parse($time, $format);

            if ($clock !== null) {
                break;
            }
        }

        return $day === null || $clock === null ? null : $day->format('Y-m-d').' '.$clock->format('H:i:s');
    }

    /**
     * Strict parse: the value must round-trip, so "13-01-2026" is not read as month 13.
     */
    private static function parse(string $value, string $format): ?DateTimeImmutable
    {
        $parsed = DateTimeImmutable::createFromFormat('!'.$format, $value);

        return $parsed !== false && $parsed->format($format) === $value ? $parsed : null;
    }

    private static function stripBom(string $line): string
    {
        return str_starts_with($line, "\u{FEFF}") ? substr($line, 3) : $line;
    }
}
