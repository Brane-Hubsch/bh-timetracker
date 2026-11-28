<?php

namespace App\Support;

/**
 * Parses human durations into seconds. Accepted (case-insensitive, spaces ignored):
 *
 * - decimal hours: "1,5", "1.5", "2"
 * - hours and minutes: "1:30"
 * - with units: "90m", "90 min", "1h", "1h30", "1h 30m", "1 t 30 min" (t = timme)
 *
 * Mirrors resources/js/lib/time.ts.
 */
class DurationParser
{
    public function parse(?string $input, ?NumberFormat $format = null): ?int
    {
        $value = mb_strtolower(preg_replace('/\s+/u', '', (string) $input) ?? '');

        if ($value === '') {
            return null;
        }

        if (preg_match('/^(\d+):([0-5]?\d)$/', $value, $matches)) {
            return $this->seconds((float) $matches[1], (int) $matches[2]);
        }

        if ($format?->preference !== null) {
            $localized = mb_trim(mb_strtolower((string) $input));
            $numeric = $format->parseUnsigned($localized);

            if ($numeric !== null) {
                return $this->seconds($numeric, 0);
            }

            if (preg_match('/\A([\d., \x{00a0}\x{202f}]+?)\s*(?:timmar|timme|tim|h|t)(?:\s*(\d+)\s*(?:minuter|min|m)?)?\z/u', $localized, $matches)) {
                $hours = $format->parseUnsigned($matches[1]);

                return $hours === null ? null : $this->seconds($hours, (int) ($matches[2] ?? 0));
            }

            return preg_match('/\A(\d+)\s*(?:minuter|min|m)\z/u', $localized, $matches)
                ? $this->seconds(0, (int) $matches[1])
                : null;
        }

        if (preg_match('/^\d+(?:[.,]\d+)?$/', $value)) {
            return $this->seconds((float) str_replace(',', '.', $value), 0);
        }

        if (preg_match('/^(?:(\d+(?:[.,]\d+)?)(?:h|t|tim|timmar|timme))?(?:(\d+)(?:m|min|minuter)?)?$/', $value, $matches)
            && ($matches[1] ?? '').($matches[2] ?? '') !== '') {
            $hours = (float) str_replace(',', '.', $matches[1] ?? '0');
            $minutes = (int) ($matches[2] ?? 0);

            return $this->seconds($hours, $minutes);
        }

        return null;
    }

    private function seconds(float $hours, int $minutes): ?int
    {
        $seconds = round($hours * 3600 + $minutes * 60);

        return $seconds < PHP_INT_MAX ? (int) $seconds : null;
    }
}
