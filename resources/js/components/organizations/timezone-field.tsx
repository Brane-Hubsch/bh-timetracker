import { ComboBox, FieldError, Input, Label, ListBox } from '@heroui/react';
import { useMemo } from 'react';
import { Temporal } from 'temporal-polyfill';
import { useTranslation } from '@/lib/i18n';

function timeZoneOptions(selected: string) {
    const now = Temporal.Now.instant();
    const ids = new Set([
        ...Intl.supportedValuesOf('timeZone'),
        'UTC',
        selected,
    ]);

    return [...ids].sort().map((id) => {
        try {
            const offset = `UTC${now.toZonedDateTimeISO(id).offset}`;

            return { id, offset, label: `${id} (${offset})` };
        } catch (error) {
            if (!(error instanceof RangeError)) throw error;

            // Keep the saved value when browser and server time-zone data differ.
            return { id, offset: null, label: id };
        }
    });
}

export function TimeZoneField({
    value,
    error,
}: {
    value: string;
    error?: string;
}) {
    const { t } = useTranslation();
    const options = useMemo(() => timeZoneOptions(value), [value]);

    return (
        <ComboBox
            data-setting="timezone"
            name="timezone"
            defaultSelectedKey={value}
            isInvalid={Boolean(error)}
            validationBehavior="aria"
            className="w-full min-w-0 sm:col-span-2"
        >
            <Label>{t('Time zone')}</Label>
            <ComboBox.InputGroup>
                <Input />
                <ComboBox.Trigger />
            </ComboBox.InputGroup>
            <FieldError>{error}</FieldError>
            <ComboBox.Popover>
                <ListBox>
                    {options.map(({ id, offset, label }) => (
                        <ListBox.Item key={id} id={id} textValue={label}>
                            <Label className="flex min-w-0 flex-1 items-center justify-between gap-3">
                                <span className="min-w-0 break-words">
                                    {id}
                                </span>
                                <span className="shrink-0 text-xs text-muted tabular-nums">
                                    {offset}
                                </span>
                            </Label>
                            <ListBox.ItemIndicator />
                        </ListBox.Item>
                    ))}
                </ListBox>
            </ComboBox.Popover>
        </ComboBox>
    );
}
