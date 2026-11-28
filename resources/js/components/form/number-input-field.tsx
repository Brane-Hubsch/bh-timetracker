import {
    Description,
    FieldError,
    Input,
    InputGroup,
    Label,
    TextField,
} from '@heroui/react';
import type { ComponentProps, ReactNode } from 'react';
import { useState } from 'react';
import { useTranslation } from '@/lib/i18n';
import { formatNumber, parseNumberInput } from '@/lib/number-format';

type Props = {
    name?: string;
    label: ReactNode;
    hideLabel?: boolean;
    suffix?: string;
    description?: ReactNode;
    error?: string;
    defaultValue?: string;
    value?: string;
    onChange?: (value: string) => void;
    className?: string;
    inputClassName?: string;
    'data-test'?: string;
} & Pick<
    ComponentProps<typeof Input>,
    'ref' | 'onBlur' | 'onFocus' | 'placeholder'
>;

/** Keep the draft as text so invalid pastes never turn into an empty optional field. */
export function NumberInputField({
    name,
    label,
    hideLabel,
    suffix,
    description,
    error,
    defaultValue,
    value,
    onChange,
    className,
    inputClassName,
    onBlur,
    ...inputProps
}: Props) {
    const { t, numberFormat } = useTranslation();
    const [invalid, setInvalid] = useState(false);
    const grouped = formatNumber(1234.5, numberFormat, {
        minimumFractionDigits: 2,
    });
    const ungrouped = formatNumber(1234.5, numberFormat, {
        minimumFractionDigits: 2,
        useGrouping: false,
    });
    const message = invalid
        ? grouped === ungrouped
            ? t('Enter a number like :number.', { number: ungrouped })
            : t('Enter a number like :grouped or :ungrouped.', {
                  grouped,
                  ungrouped,
              })
        : error;
    const props = {
        ...inputProps,
        inputMode: numberFormat.preference
            ? ('text' as const)
            : ('decimal' as const),
        className: inputClassName,
        onBlur: (event: React.FocusEvent<HTMLInputElement>) => {
            setInvalid(
                Number.isNaN(
                    parseNumberInput(event.currentTarget.value, numberFormat),
                ),
            );
            onBlur?.(event);
        },
    };

    return (
        <TextField
            name={name}
            value={value}
            defaultValue={defaultValue}
            onChange={(next) => {
                setInvalid(false);
                onChange?.(next);
            }}
            isInvalid={Boolean(message)}
            validationBehavior="aria"
            className={className ?? 'w-full'}
        >
            <Label className={hideLabel ? 'sr-only' : undefined}>{label}</Label>
            {suffix ? (
                <InputGroup fullWidth>
                    <InputGroup.Input {...props} />
                    <InputGroup.Suffix>{suffix}</InputGroup.Suffix>
                </InputGroup>
            ) : (
                <Input {...props} />
            )}
            {!message && description && (
                <Description>{description}</Description>
            )}
            <FieldError>{message}</FieldError>
        </TextField>
    );
}
