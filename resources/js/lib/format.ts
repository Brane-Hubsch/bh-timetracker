import { formatNumber } from '@/lib/number-format';
import type { NumberFormat } from '@/lib/number-format';

/** Money is stored in the minor currency unit (öre). */
export function formatMoney(
    minorUnits: number,
    currency: string,
    format: NumberFormat,
): string {
    return formatNumber(minorUnits / 100, format, {
        style: 'currency',
        currency,
        maximumFractionDigits: minorUnits % 100 === 0 ? 0 : 2,
    });
}

/** Hours with at most one decimal, e.g. "12,5 h". */
export function formatHours(seconds: number, format: NumberFormat): string {
    return `${formatNumber(seconds / 3600, format, { maximumFractionDigits: 1 })} h`;
}

/** Decimal hours with up to two decimals, e.g. "12,25 h" – used in reports. */
export function formatDecimalHours(
    seconds: number,
    format: NumberFormat,
): string {
    return `${formatNumber(seconds / 3600, format, { maximumFractionDigits: 2 })} h`;
}

/** Days with at most one decimal, e.g. "2,5 d". */
export function formatDays(days: number, format: NumberFormat): string {
    return `${formatNumber(days, format, { maximumFractionDigits: 1 })} d`;
}
