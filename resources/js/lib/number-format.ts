export type DecimalSeparator = 'comma' | 'period';
export type GroupingSeparator = DecimalSeparator | 'space' | 'none';

export type NumberFormatPreference = {
    decimal: DecimalSeparator;
    grouping: GroupingSeparator;
};

export type NumberFormat = {
    locale: string;
    preference: NumberFormatPreference | null;
};

const separators = { comma: ',', period: '.', space: '\u00a0', none: '' };

export function localeNumberFormat(locale: string): NumberFormatPreference {
    // The app currently supports Swedish and English.
    return locale.startsWith('sv')
        ? { decimal: 'comma', grouping: 'space' }
        : { decimal: 'period', grouping: 'comma' };
}

export function numberFormatter(
    { locale, preference }: NumberFormat,
    options: Intl.NumberFormatOptions = {},
): (value: number) => string {
    const formatter = new Intl.NumberFormat(locale, {
        ...options,
        ...(preference?.grouping === 'none' ? { useGrouping: false } : {}),
    });

    if (!preference) return (value) => formatter.format(value);

    return (value) =>
        formatter
            .formatToParts(value)
            .map((part) => {
                if (part.type === 'decimal')
                    return separators[preference.decimal];
                if (part.type === 'group')
                    return separators[preference.grouping];
                return part.value;
            })
            .join('');
}

export function formatNumber(
    value: number,
    format: NumberFormat,
    options?: Intl.NumberFormatOptions,
): string {
    return numberFormatter(format, options)(value);
}

/** An empty field is null. Invalid or incorrectly grouped input is NaN. */
export function parseNumberInput(
    input: string,
    { locale, preference }: NumberFormat,
): number | null {
    const value = input.trim();
    if (!value) return null;

    const { decimal, grouping } = preference ?? localeNumberFormat(locale);
    const unsigned = value.replace(/^[+-]/, '');
    const [integer, fraction, extra] = unsigned.split(separators[decimal]);

    if (
        extra !== undefined ||
        (fraction !== undefined && !/^\d+$/.test(fraction))
    ) {
        return NaN;
    }

    const groups =
        grouping === 'none'
            ? [integer]
            : integer.split(
                  grouping === 'space'
                      ? /[ \u00a0\u202f]/
                      : separators[grouping],
              );
    const [first, ...rest] = groups;

    if (rest.length > 0) {
        if (
            !/^\d{1,3}$/.test(first) ||
            rest.some((group) => !/^\d{3}$/.test(group))
        ) {
            return NaN;
        }
    } else if (
        !/^\d+$/.test(first) &&
        (first !== '' || fraction === undefined)
    ) {
        return NaN;
    }

    const number = Number(
        `${value.startsWith('-') ? '-' : ''}${groups.join('')}.${fraction ?? '0'}`,
    );

    return Number.isFinite(number) ? number : NaN;
}

export function numberInputValue(
    value: number | null,
    format: NumberFormat,
): string {
    // Enough precision to round-trip values originally stored in whole seconds.
    return value === null
        ? ''
        : formatNumber(value, format, { maximumFractionDigits: 8 });
}

/** Normalize input for Laravel's numeric validation, including malformed nonempty values. */
export function numberForSubmit(
    value: string,
    format: NumberFormat,
    scale = 1,
): number | null | string {
    const parsed = parseNumberInput(value, format);

    if (parsed === null) return null;
    if (Number.isNaN(parsed)) return 'invalid';

    if (scale === 1) return parsed;

    const scaled = Math.round(parsed * scale);
    return Number.isSafeInteger(scaled) ? scaled : 'invalid';
}
