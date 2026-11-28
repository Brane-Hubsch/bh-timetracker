<?php

namespace App\Support;

use App\Models\User;
use NumberFormatter;

final readonly class NumberFormat
{
    private const array SEPARATORS = ['comma' => ',', 'period' => '.', 'space' => "\u{00a0}", 'none' => ''];

    /** @param array{decimal: 'comma'|'period', grouping: 'comma'|'period'|'space'|'none'}|null $preference */
    public function __construct(private string $locale, public ?array $preference) {}

    public static function for(User $user): self
    {
        return new self(app()->getLocale(), $user->number_format);
    }

    public function decimal(float $value, int $maxDecimals = 2): string
    {
        $formatter = $this->formatter(NumberFormatter::DECIMAL);
        $formatter->setAttribute(NumberFormatter::MAX_FRACTION_DIGITS, $maxDecimals);

        return (string) $formatter->format($value);
    }

    public function money(int $minorUnits, string $currency): string
    {
        return (string) $this->formatter(NumberFormatter::CURRENCY)->formatCurrency($minorUnits / 100, $currency);
    }

    public function csvDecimalSeparator(): string
    {
        $decimal = $this->preference !== null
            ? self::SEPARATORS[$this->preference['decimal']]
            : $this->formatter(NumberFormatter::DECIMAL)->getSymbol(NumberFormatter::DECIMAL_SEPARATOR_SYMBOL);

        return $decimal ?: '.';
    }

    /** Parse an unsigned number using the chosen separators, verifying each group of digits. */
    public function parseUnsigned(string $input): ?float
    {
        $decimal = $this->preference['decimal'] ?? 'comma';
        $grouping = $this->preference['grouping'] ?? 'space';
        $decimalMark = preg_quote(self::SEPARATORS[$decimal], '/');
        $groupMark = $grouping === 'space' ? '[ \x{00a0}\x{202f}]' : preg_quote(self::SEPARATORS[$grouping], '/');
        $integer = $grouping === 'none' ? '\d+' : "(?:\d+|\d{1,3}(?:{$groupMark}\d{3})+)";

        if (! preg_match("/\A(?:{$integer}(?:{$decimalMark}\d+)?|{$decimalMark}\d+)\z/u", $input)) {
            return null;
        }

        $ungrouped = $grouping === 'none' ? $input : preg_replace("/{$groupMark}/u", '', $input);
        $number = (float) str_replace(self::SEPARATORS[$decimal], '.', (string) $ungrouped);

        return is_finite($number) ? $number : null;
    }

    private function formatter(int $style): NumberFormatter
    {
        $formatter = new NumberFormatter($this->locale, $style);

        if ($this->preference !== null) {
            $decimal = self::SEPARATORS[$this->preference['decimal']];
            $group = self::SEPARATORS[$this->preference['grouping']];
            $formatter->setSymbol(NumberFormatter::DECIMAL_SEPARATOR_SYMBOL, $decimal);
            $formatter->setSymbol(NumberFormatter::MONETARY_SEPARATOR_SYMBOL, $decimal);
            $formatter->setAttribute(NumberFormatter::GROUPING_USED, $group === '' ? 0 : 1);

            if ($group !== '') {
                $formatter->setSymbol(NumberFormatter::GROUPING_SEPARATOR_SYMBOL, $group);
                $formatter->setSymbol(NumberFormatter::MONETARY_GROUPING_SEPARATOR_SYMBOL, $group);
            }
        }

        return $formatter;
    }
}
