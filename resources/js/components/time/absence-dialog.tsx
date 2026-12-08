import { Button, FieldError, Label, TextArea, TextField } from '@heroui/react';
import { router } from '@inertiajs/react';
import { parseDate } from '@internationalized/date';
import { Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { HapticButton } from '@/components/haptic-button';
import { DatePickerField } from '@/components/form/date-picker-field';
import { DurationInputField } from '@/components/form/duration-input-field';
import { FieldPair } from '@/components/form/field-pair';
import { SelectField } from '@/components/form/select-field';
import { ShortcutRow } from '@/components/form/shortcut-row';
import { SubmitShortcutHint } from '@/components/form/submit-shortcut';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { SegmentedControl } from '@/components/segmented-control';
import { ScrubLabel, TimeScrubLabel } from '@/components/time/time-scrub-label';
import { useFormErrors } from '@/hooks/use-form-errors';
import { useOverlayData } from '@/hooks/use-overlay-data';
import { formatHours } from '@/lib/format';
import { useTranslation } from '@/lib/i18n';
import { numberInputValue } from '@/lib/number-format';
import type { NumberFormat } from '@/lib/number-format';
import { formatDuration, parseDuration, workingDays } from '@/lib/time';
import { destroy, store, update } from '@/routes/absences';
import type {
    Absence,
    AbsenceDraft,
    AbsenceType,
    AbsenceTypeOption,
} from '@/types';

type Props = {
    draft: AbsenceDraft | null;
    onClose: () => void;
    absenceTypes: AbsenceTypeOption[];
    recentAbsenceTypes: AbsenceType[];
    /** The organization's holidays around the shown week ("YYYY-MM-DD"). */
    holidays: string[];
    workdaySeconds: number;
};

export const ABSENCE_FORM_ID = 'absence-form';
const FORM_ID = ABSENCE_FORM_ID;
const MAX_MINUTES_PER_DAY = 24 * 60;

/** What the absence form needs from the page. */
export type AbsenceOptions = Pick<
    Props,
    'absenceTypes' | 'recentAbsenceTypes' | 'holidays' | 'workdaySeconds'
>;

function formatHoursPerDay(
    seconds: number,
    numberFormat: NumberFormat,
): string {
    // Keep the stored value when decimal input or an import has sub-minute precision.
    return seconds % 60 === 0
        ? formatDuration(seconds)
        : numberInputValue(seconds / 3600, numberFormat);
}

function offsetDate(value: string, fallback: string, offset: number): string {
    return offset === 0
        ? value
        : parseDate(value || fallback)
              .add({ days: offset })
              .toString();
}

function DateScrubLabel({
    label,
    value,
    onAdjust,
}: {
    label: string;
    value: string;
    onAdjust: (days: number) => void;
}) {
    const { t } = useTranslation();

    return (
        <ScrubLabel
            label={label}
            value={value}
            valueNow={value ? Date.parse(value) / 86_400_000 : undefined}
            step={1}
            help={t('Drag or use the arrow keys to adjust by one day.')}
            isRequired
            onAdjust={onAdjust}
        />
    );
}

export function draftFromAbsence(
    absence: Absence,
    numberFormat: NumberFormat,
): AbsenceDraft {
    return {
        id: absence.id,
        userId: absence.userId,
        type: absence.type,
        typeLabel: absence.label,
        startsOn: absence.startsOn,
        endsOn: absence.endsOn,
        hoursPerDay:
            absence.secondsPerDay === null
                ? ''
                : formatHoursPerDay(absence.secondsPerDay, numberFormat),
        note: absence.note ?? '',
    };
}

/**
 * Register or edit absence (vacation, care of a sick child, …) for whole working days or some hours
 * per day. Weekends and the organization's holidays don't count.
 */
export function AbsenceDialog(props: Props) {
    const { t } = useTranslation();
    const draft = useOverlayData(props.draft);

    return (
        <ResponsiveDialog
            isOpen={props.draft !== null}
            onOpenChange={(isOpen) => !isOpen && props.onClose()}
            title={draft?.id ? t('Edit absence') : t('Register absence')}
            closeInHeader
            desktopClassName="sm:max-w-[40rem]"
            submitFormId={FORM_ID}
            footer={
                <AbsenceDialogFooter
                    draft={draft}
                    onClose={props.onClose}
                    canSave={
                        Boolean(draft?.id) || props.absenceTypes.length > 0
                    }
                />
            }
        >
            {draft && <AbsenceForm {...props} draft={draft} />}
        </ResponsiveDialog>
    );
}

function AbsenceDialogFooter({
    draft,
    onClose,
    canSave,
}: Pick<Props, 'draft' | 'onClose'> & { canSave: boolean }) {
    const { t } = useTranslation();
    const [isDeleting, setDeleting] = useState(false);

    return (
        <div className="flex w-full items-center gap-2">
            {draft?.id && (
                <Button
                    variant="danger-soft"
                    isIconOnly
                    aria-label={t('Delete absence')}
                    isPending={isDeleting}
                    onPress={() =>
                        draft.id &&
                        router.delete(destroy.url({ absence: draft.id }), {
                            preserveScroll: true,
                            preserveState: true,
                            onStart: () => setDeleting(true),
                            onFinish: () => setDeleting(false),
                            onSuccess: () => onClose(),
                        })
                    }
                    data-test="absence-delete"
                >
                    <Trash2 className="size-4" />
                </Button>
            )}
            <div className="ml-auto flex gap-2">
                <HapticButton slot="close" variant="tertiary">
                    {t('Cancel')}
                </HapticButton>
                <HapticButton
                    type="submit"
                    form={FORM_ID}
                    isDisabled={!canSave}
                    data-test="absence-save"
                >
                    {t('Save')}
                    <SubmitShortcutHint />
                </HapticButton>
            </div>
        </div>
    );
}

/**
 * The absence fields, also used inside the time entry dialog when it is switched to absence.
 * `userId` overrides the draft's member while that dialog's member picker changes it.
 */
export function AbsenceForm({
    draft,
    onClose,
    absenceTypes,
    recentAbsenceTypes,
    holidays,
    workdaySeconds,
    userId,
    onTimePickerOpenChange,
}: AbsenceOptions & {
    draft: AbsenceDraft;
    onClose: () => void;
    userId?: number;
    onTimePickerOpenChange?: (open: boolean) => void;
}) {
    const { t, tc, numberFormat } = useTranslation();
    const errorId = useId();
    const [values, setValues] = useState(draft);
    const [isPartial, setPartial] = useState(draft.hoursPerDay !== '');
    const { errors, setErrors, clearErrors } = useFormErrors();
    const selectedUserId = userId ?? values.userId;
    const [previousUserId, setPreviousUserId] = useState(selectedUserId);

    if (selectedUserId !== previousUserId) {
        setPreviousUserId(selectedUserId);
        clearErrors('user_id', 'starts_on');
    }

    const set = (changes: Partial<AbsenceDraft>) =>
        setValues((current) => ({ ...current, ...changes }));
    const changeType = (type: AbsenceDraft['type']) => {
        if (type !== values.type) {
            clearErrors('type');
            set({ type });
        }
    };
    const activeTypes = new Map(
        absenceTypes.map((option) => [option.value, option]),
    );
    const typeOptions =
        draft.id && !activeTypes.has(draft.type)
            ? [
                  { value: draft.type, label: draft.typeLabel ?? draft.type },
                  ...absenceTypes,
              ]
            : absenceTypes;
    const typeSuggestions = [
        ...new Set([...recentAbsenceTypes, ...activeTypes.keys()]),
    ]
        .filter((value) => activeTypes.has(value))
        .slice(0, 10)
        .map((value) => activeTypes.get(value))
        .filter((option) => option !== undefined);
    const changeStart = (startsOn: string) => {
        if (startsOn !== values.startsOn) {
            clearErrors('starts_on', 'ends_on');
            // Advance the end if the new start would leave it behind.
            set({
                startsOn,
                endsOn: startsOn > values.endsOn ? startsOn : values.endsOn,
            });
        }
    };
    const changeEnd = (endsOn: string) => {
        if (endsOn !== values.endsOn) {
            clearErrors('starts_on', 'ends_on');
            set({ endsOn });
        }
    };
    const changeHours = (hoursPerDay: string) => {
        if (hoursPerDay !== values.hoursPerDay) {
            clearErrors('hours_per_day');
            set({ hoursPerDay });
        }
    };

    const hasDateRange =
        values.startsOn && values.endsOn && values.startsOn <= values.endsOn;
    const days = hasDateRange
        ? workingDays(values.startsOn, values.endsOn, holidays)
        : 0;
    const noWorkingDaysMessage = t('The period has no working days.');
    // The server also checks holidays outside the dates loaded by this form.
    const serverFoundNoWorkingDays = errors.starts_on === noWorkingDaysMessage;
    const startsOnError = serverFoundNoWorkingDays
        ? undefined
        : errors.starts_on;
    const showNoWorkingDays =
        (hasDateRange && days === 0) || serverFoundNoWorkingDays;
    const secondsPerDay = isPartial
        ? parseDuration(values.hoursPerDay, numberFormat)
        : workdaySeconds;
    const adjustHours = (offset: number) => {
        const seconds = (secondsPerDay ?? 0) + offset * 60;
        changeHours(
            offset === 0 || (!values.hoursPerDay && seconds <= 0)
                ? values.hoursPerDay
                : formatHoursPerDay(
                      Math.min(
                          MAX_MINUTES_PER_DAY * 60,
                          Math.max(Math.min(secondsPerDay || 60, 60), seconds),
                      ),
                      numberFormat,
                  ),
        );
    };

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        if (typeOptions.length === 0) return;

        const data = {
            user_id: selectedUserId,
            type: values.type,
            starts_on: values.startsOn,
            ends_on: values.endsOn,
            hours_per_day: isPartial ? values.hoursPerDay : null,
            note: values.note,
        };
        const options = {
            preserveScroll: true,
            preserveState: true,
            onError: (errorBag: Record<string, string>) => setErrors(errorBag),
            onSuccess: () => onClose(),
        };

        if (values.id) {
            router.patch(update.url({ absence: values.id }), data, options);
        } else {
            router.post(store.url(), data, options);
        }
    };

    if (typeOptions.length === 0) {
        return (
            <p role="status" className="text-sm text-muted">
                {t('There are no active absence types in this organization.')}
            </p>
        );
    }

    return (
        <form
            id={FORM_ID}
            onSubmit={submit}
            className="reporting-form grid min-w-0 grid-cols-1 gap-5"
            data-test="absence-form"
        >
            <div className="grid gap-2">
                <SelectField
                    name="type"
                    label={t('Type')}
                    value={values.type}
                    onChange={changeType}
                    options={typeOptions}
                    error={errors.type}
                    isRequired
                    data-test="absence-type"
                />
                <ShortcutRow
                    label={t('Absence type suggestions')}
                    data-test="absence-type-suggestions"
                >
                    {typeSuggestions.map(({ value, label }) => (
                        <Button
                            key={value}
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-pressed={values.type === value}
                            className="group h-8 gap-1.5 rounded-full border border-separator px-3 text-xs font-medium text-foreground aria-pressed:bg-accent-soft aria-pressed:data-hovered:bg-accent-soft-hover max-md:text-sm"
                            onPress={() => changeType(value)}
                        >
                            <span
                                aria-hidden="true"
                                className="size-2 shrink-0 rounded-full border border-muted group-aria-pressed:border-accent group-aria-pressed:bg-accent"
                            />
                            {label}
                        </Button>
                    ))}
                </ShortcutRow>
            </div>

            <div className="grid gap-2">
                <Label>{t('Extent')}</Label>
                <SegmentedControl
                    aria-label={t('Extent')}
                    isAttached
                    value={isPartial ? 'hours' : 'days'}
                    onChange={(extent) => {
                        clearErrors('hours_per_day');
                        setPartial(extent === 'hours');
                    }}
                    className="w-fit max-md:[&_.toggle-button]:min-h-[2.625rem]"
                    options={[
                        { id: 'days', label: t('Full days') },
                        { id: 'hours', label: t('Hours per day') },
                    ]}
                    data-test="absence-extent"
                />
            </div>

            <div className="grid grid-cols-1 gap-2 min-[390px]:grid-cols-[minmax(0,1fr)_9.5rem] sm:grid-cols-[minmax(0,1fr)_10rem] sm:gap-x-3">
                <div
                    className={isPartial ? 'min-w-0' : 'col-span-full min-w-0'}
                >
                    <FieldPair
                        label={t('Absence period')}
                        isInvalid={Boolean(startsOnError || errors.ends_on)}
                        firstLabel={
                            <DateScrubLabel
                                label={t('From')}
                                value={values.startsOn}
                                onAdjust={(offset) =>
                                    changeStart(
                                        offsetDate(
                                            values.startsOn,
                                            draft.startsOn,
                                            offset,
                                        ),
                                    )
                                }
                            />
                        }
                        secondLabel={
                            <DateScrubLabel
                                label={t('To')}
                                value={values.endsOn}
                                onAdjust={(offset) => {
                                    const endsOn = offsetDate(
                                        values.endsOn,
                                        draft.endsOn,
                                        offset,
                                    );
                                    changeEnd(
                                        offset !== 0 && endsOn < values.startsOn
                                            ? values.startsOn
                                            : endsOn,
                                    );
                                }}
                            />
                        }
                        firstField={
                            <DatePickerField
                                label={t('From')}
                                value={values.startsOn}
                                onChange={changeStart}
                                error={startsOnError}
                                errorId={
                                    startsOnError
                                        ? `${errorId}-start`
                                        : undefined
                                }
                                className="min-w-0 self-stretch"
                                isRequired
                                isEmbedded
                                data-test="absence-starts-on"
                            />
                        }
                        secondField={
                            <DatePickerField
                                label={t('To')}
                                value={values.endsOn}
                                onChange={changeEnd}
                                error={errors.ends_on}
                                errorId={
                                    errors.ends_on
                                        ? `${errorId}-end`
                                        : undefined
                                }
                                className="min-w-0 self-stretch"
                                isRequired
                                isEmbedded
                                data-test="absence-ends-on"
                            />
                        }
                    />
                    {startsOnError && (
                        <p
                            id={`${errorId}-start`}
                            className="mt-1 text-sm text-danger"
                        >
                            {startsOnError}
                        </p>
                    )}
                    {errors.ends_on && (
                        <p
                            id={`${errorId}-end`}
                            className="mt-1 text-sm text-danger"
                        >
                            {errors.ends_on}
                        </p>
                    )}
                    <p
                        role="status"
                        className="text-sm text-warning-soft-foreground not-empty:mt-2"
                    >
                        {showNoWorkingDays && noWorkingDaysMessage}
                    </p>
                </div>
                {isPartial && (
                    <DurationInputField
                        label={t('Hours per day')}
                        pickerTitle={t('Hours per day')}
                        value={values.hoursPerDay}
                        onChange={changeHours}
                        onPickerOpenChange={onTimePickerOpenChange}
                        preview={(minutes) =>
                            days > 0 && minutes > 0
                                ? t(':duration total', {
                                      duration: formatDuration(
                                          minutes * 60 * days,
                                      ),
                                  })
                                : undefined
                        }
                        error={errors.hours_per_day}
                        className="w-full min-w-0 max-md:[&_.input-group__input]:ps-3 max-md:[&_.input-group__input]:text-base"
                        visibleLabel={
                            <span className="label whitespace-nowrap">
                                <TimeScrubLabel
                                    label={t('Hours')}
                                    value={values.hoursPerDay}
                                    minutes={
                                        secondsPerDay === null
                                            ? undefined
                                            : Math.min(
                                                  MAX_MINUTES_PER_DAY,
                                                  Math.round(
                                                      secondsPerDay / 60,
                                                  ),
                                              )
                                    }
                                    maxMinutes={MAX_MINUTES_PER_DAY}
                                    onAdjust={adjustHours}
                                />
                            </span>
                        }
                        placeholder="4:00"
                        suffix={t('per day')}
                        data-test="absence-hours"
                    />
                )}
            </div>

            <TextField
                value={values.note}
                onChange={(note) => {
                    clearErrors('note');
                    set({ note });
                }}
                isInvalid={Boolean(errors.note)}
                validationBehavior="aria"
                className="w-full"
            >
                <Label>{t('Description')}</Label>
                <TextArea rows={3} placeholder={t('Optional')} />
                <FieldError>{errors.note}</FieldError>
            </TextField>

            <p
                className="rounded-xl bg-default px-3 py-2.5 text-sm text-muted"
                data-test="absence-summary"
            >
                {tc(':count working day|:count working days', days, {
                    count: days,
                })}
                {secondsPerDay
                    ? ` · ${formatHours(days * secondsPerDay, numberFormat)}`
                    : ''}{' '}
                {t('(weekends and holidays don’t count)')}
            </p>

            {errors.user_id && (
                <p className="text-sm text-danger">{errors.user_id}</p>
            )}
        </form>
    );
}
