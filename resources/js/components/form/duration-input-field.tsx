import { FieldError, InputGroup, Label, TextField } from '@heroui/react';
import type { ReactNode } from 'react';
import { useRef } from 'react';
import { TimePicker, useTimePickerField } from '@/components/form/time-picker';
import { useTranslation } from '@/lib/i18n';
import { formatDuration, parseDuration } from '@/lib/time';
import { cn } from '@/lib/utils';

type Props = {
    label: string;
    visibleLabel: ReactNode;
    pickerTitle: string;
    value: string;
    onChange: (value: string) => void;
    onPickerOpenChange?: (open: boolean) => void;
    preview?: (minutes: number) => string | undefined;
    placeholder: string;
    suffix?: string;
    error?: string;
    name?: string;
    className?: string;
    'data-test'?: string;
};

export function DurationInputField({
    label,
    visibleLabel,
    pickerTitle,
    value,
    onChange,
    onPickerOpenChange,
    preview,
    placeholder,
    suffix,
    error,
    name,
    className,
    'data-test': dataTest,
}: Props) {
    const input = useRef<HTMLInputElement>(null);
    const { opensFromField, startEditing, endEditingOnBlur } =
        useTimePickerField();
    const { numberFormat } = useTranslation();
    const seconds = parseDuration(value, numberFormat);
    const invalid = Boolean(error);

    return (
        <TextField
            name={name}
            value={value}
            onChange={onChange}
            isInvalid={invalid}
            validationBehavior="aria"
            className={className}
        >
            <Label className="sr-only">{label}</Label>
            {visibleLabel}
            <InputGroup
                fullWidth
                className="relative h-[2.625rem] has-[[data-time-picker-open]]:border-accent sm:h-[2.375rem]"
            >
                <div
                    className="contents"
                    inert={opensFromField}
                    onBlur={endEditingOnBlur}
                >
                    <InputGroup.Input
                        ref={input}
                        className={cn(
                            'min-w-0 pe-0 max-sm:ps-2',
                            suffix && 'max-sm:text-sm',
                        )}
                        placeholder={placeholder}
                        data-test={dataTest}
                    />
                </div>
                <InputGroup.Suffix className="gap-0 border-0 p-0">
                    {suffix && (
                        <span
                            aria-hidden="true"
                            className="text-sm whitespace-nowrap text-muted max-md:text-base"
                        >
                            {suffix}
                        </span>
                    )}
                    <TimePicker
                        title={pickerTitle}
                        mode="duration"
                        value={seconds === null ? null : seconds / 60}
                        defaultMinutes={
                            (parseDuration(placeholder, numberFormat) ?? 0) / 60
                        }
                        onChange={(minutes) =>
                            onChange(formatDuration(minutes * 60))
                        }
                        onOpenChange={onPickerOpenChange}
                        mobileField={
                            opensFromField
                                ? { value, isInvalid: invalid }
                                : undefined
                        }
                        onEditStart={startEditing}
                        onEdit={() => input.current?.focus()}
                        preview={preview}
                    />
                </InputGroup.Suffix>
            </InputGroup>
            <FieldError>{error}</FieldError>
        </TextField>
    );
}
