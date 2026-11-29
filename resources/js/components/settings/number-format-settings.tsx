import { Button, Description, Label } from '@heroui/react';
import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import { SelectField } from '@/components/form/select-field';
import Heading from '@/components/heading';
import { formatDecimalHours, formatMoney } from '@/lib/format';
import { useTranslation } from '@/lib/i18n';
import { formatNumber, localeNumberFormat } from '@/lib/number-format';
import type {
    DecimalSeparator,
    GroupingSeparator,
    NumberFormatPreference,
} from '@/lib/number-format';
import { update } from '@/routes/profile/number-format';

export function NumberFormatSettings() {
    const { t, numberFormat } = useTranslation();
    const form = useForm<{ number_format: NumberFormatPreference | null }>({
        number_format: numberFormat.preference,
    });
    const [groupingCleared, setGroupingCleared] = useState(false);
    const draft = form.data.number_format;
    const { decimal, grouping } =
        draft ?? localeNumberFormat(numberFormat.locale);
    const preview = { locale: numberFormat.locale, preference: draft };
    const labels = {
        comma: t('Comma (,)'),
        period: t('Period (.)'),
        space: t('Space'),
        none: t('No separator'),
    };
    const decimals: DecimalSeparator[] = ['comma', 'period'];
    const groups: GroupingSeparator[] = ['space', 'comma', 'period', 'none'];
    const examples = [
        [t('Count'), formatNumber(12345, preview)],
        [t('Hours'), formatDecimalHours(4444416, preview)],
        [t('Amount'), formatMoney(1234567, 'SEK', preview)],
        [
            t('Share'),
            formatNumber(0.875, preview, {
                style: 'percent',
                maximumFractionDigits: 1,
            }),
        ],
    ];

    const changeDecimal = (next: DecimalSeparator) => {
        setGroupingCleared(next === grouping);
        form.setData('number_format', {
            decimal: next,
            grouping: next === grouping ? 'none' : grouping,
        });
        form.clearErrors();
    };

    return (
        <section
            className="grid gap-4"
            data-test="number-format-settings"
            data-setting="number-format"
        >
            <Heading
                variant="small"
                title={t('Number format')}
                description={t(
                    'Choose how numbers are displayed and entered. The setting follows your account across all organizations.',
                )}
            />

            <form
                className="grid gap-4 rounded-2xl border border-separator bg-surface p-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (!form.isDirty || form.processing) return;
                    form.submit(update(), {
                        preserveScroll: true,
                        onSuccess: () => setGroupingCleared(false),
                    });
                }}
            >
                <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                    <SelectField
                        name="decimal"
                        label={t('Decimal separator')}
                        value={decimal}
                        options={decimals.map((value) => ({
                            value,
                            label: labels[value],
                        }))}
                        onChange={(value) =>
                            changeDecimal(value as DecimalSeparator)
                        }
                        error={form.errors['number_format.decimal']}
                        isDisabled={form.processing}
                    />
                    <SelectField
                        name="grouping"
                        label={t('Thousands separator')}
                        value={grouping}
                        options={groups.map((value) => ({
                            value,
                            label: labels[value],
                            isDisabled: value === decimal,
                        }))}
                        renderOption={(option) => (
                            <div className="grid flex-1">
                                <Label>{option.label}</Label>
                                {option.isDisabled && (
                                    <Description>
                                        {t('Used as the decimal separator')}
                                    </Description>
                                )}
                            </div>
                        )}
                        onChange={(value) => {
                            setGroupingCleared(false);
                            form.setData('number_format', {
                                decimal,
                                grouping: value as GroupingSeparator,
                            });
                            form.clearErrors();
                        }}
                        error={form.errors['number_format.grouping']}
                        description={
                            groupingCleared
                                ? t(
                                      'Thousands grouping was turned off because the separator is now used for decimals.',
                                  )
                                : undefined
                        }
                        isDisabled={form.processing}
                    />
                </div>
                {form.errors.number_format && (
                    <p role="alert" className="text-sm text-danger">
                        {form.errors.number_format}
                    </p>
                )}

                <div
                    className="grid gap-3 rounded-xl border border-separator p-4"
                    aria-live="polite"
                >
                    <p className="text-sm font-medium">{t('Preview')}</p>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 tabular-nums sm:grid-cols-4">
                        {examples.map(([label, value]) => (
                            <div key={label} className="grid gap-1">
                                <dt className="text-xs text-muted">{label}</dt>
                                <dd className="text-lg font-semibold">
                                    {value}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="submit"
                        isPending={form.processing}
                        isDisabled={!form.isDirty}
                    >
                        {t('Save number format')}
                    </Button>
                    {draft && (
                        <Button
                            type="button"
                            variant="ghost"
                            isDisabled={form.processing}
                            onPress={() => {
                                setGroupingCleared(false);
                                form.setData('number_format', null);
                                form.clearErrors();
                            }}
                        >
                            {t('Restore the language format')}
                        </Button>
                    )}
                </div>
                {(form.isDirty || !draft) && (
                    <p className="text-xs text-muted">
                        {form.isDirty
                            ? t('The change takes effect when you save.')
                            : t(
                                  'By default, the number format follows the app language.',
                              )}
                    </p>
                )}
            </form>
        </section>
    );
}
