import { NumberInputField } from '@/components/form/number-input-field';
import { useTranslation } from '@/lib/i18n';
import { numberForSubmit, numberInputValue } from '@/lib/number-format';

type Props = {
    /** Current rate in minor units (öre), null = default. */
    rate: number | null;
    /** Called with minor units (or null) when the value changed and the field loses focus. */
    onSave: (rate: number | null) => void;
    'aria-label': string;
    className?: string;
};

/**
 * Inline hourly rate editor in major units (kronor). Empty means "use the default rate".
 */
export function RateField({
    rate,
    onSave,
    className,
    'aria-label': ariaLabel,
}: Props) {
    const { t, numberFormat } = useTranslation();

    return (
        <NumberInputField
            hideLabel
            label={ariaLabel}
            defaultValue={numberInputValue(
                rate === null ? null : rate / 100,
                numberFormat,
            )}
            onBlur={(event) => {
                const next = numberForSubmit(
                    event.currentTarget.value,
                    numberFormat,
                    100,
                );

                if (typeof next !== 'string' && next !== rate) {
                    onSave(next);
                }
            }}
            placeholder={t('Default')}
            className={className ?? 'w-32'}
        />
    );
}
