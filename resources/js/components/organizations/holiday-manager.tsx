import { Button, Drawer, Dropdown, Label } from '@heroui/react';
import { router, useForm } from '@inertiajs/react';
import { EllipsisVertical, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { DatePickerField } from '@/components/form/date-picker-field';
import { SelectField } from '@/components/form/select-field';
import { TextInputField } from '@/components/form/text-input-field';
import {
    SideDrawer,
    SideDrawerBody,
    SideDrawerFooter,
    sideDrawerFormClass,
} from '@/components/side-drawer';
import { useTranslation } from '@/lib/i18n';
import { formatDate } from '@/lib/time';
import { destroy, store, swedish } from '@/routes/organizations/holidays';

export type OrganizationHoliday = {
    id: number;
    /** Local date, YYYY-MM-DD. */
    date: string;
    name: string;
};

type Props = {
    organizationSlug: string;
    holidays: OrganizationHoliday[];
    /** Years the Swedish holidays can be filled in for. */
    years: number[];
};

/**
 * The organization's holidays for owners and admins: days that aren't working days (e.g. for the
 * hours needed per working day on project pages). Add the Swedish ones for a year, or days of
 * your own.
 */
export function HolidayManager({ organizationSlug, holidays, years }: Props) {
    const { t, tc, intlLocale } = useTranslation();
    const [year, setYear] = useState(String(years[1] ?? years[0]));
    const [isFilling, setFilling] = useState(false);
    const [isAdding, setIsAdding] = useState(false);
    const holidayForm = useForm({ date: '', name: '' });
    const byYear = Object.entries(
        Object.groupBy(holidays, (holiday) => holiday.date.slice(0, 4)),
    );

    const addHoliday = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (holidayForm.processing) return;

        holidayForm.post(store.url({ organization: organizationSlug }), {
            preserveScroll: true,
            onSuccess: () => setIsAdding(false),
        });
    };

    return (
        <section
            id="holidays"
            className="grid scroll-mt-6 gap-4"
            data-test="holiday-manager"
        >
            <p className="text-sm text-muted">
                {t(
                    "Days that don't count as working days, e.g. when the project page works out the hours needed per working day. Saturdays and Sundays never count.",
                )}
            </p>

            <div className="flex flex-wrap items-center gap-3">
                <Button
                    isDisabled={holidayForm.processing}
                    onPress={() => {
                        holidayForm.resetAndClearErrors();
                        setIsAdding(true);
                    }}
                    data-test="add-holiday-button"
                >
                    <Plus className="size-4" aria-hidden />
                    {t('Add')}
                </Button>

                <div className="flex flex-wrap items-center gap-2">
                    <SelectField
                        name="year"
                        label={t('Year')}
                        hideLabel
                        value={year}
                        onChange={setYear}
                        options={years.map((option) => ({
                            value: String(option),
                            label: String(option),
                        }))}
                        className="w-24 sm:w-28"
                        triggerClassName="h-10 py-0 md:h-9"
                    />
                    <Button
                        variant="secondary"
                        isPending={isFilling}
                        onPress={() =>
                            router.post(
                                swedish.url({ organization: organizationSlug }),
                                { year: Number(year) },
                                {
                                    preserveScroll: true,
                                    onStart: () => setFilling(true),
                                    onFinish: () => setFilling(false),
                                },
                            )
                        }
                        data-test="add-swedish-holidays"
                    >
                        <Plus className="size-4" />
                        {t('Swedish holidays')}
                    </Button>
                </div>
            </div>

            {byYear.map(([holidayYear, items]) => (
                <div key={holidayYear} className="grid gap-2">
                    <p className="flex items-baseline gap-2 text-sm">
                        <span className="font-semibold">{holidayYear}</span>
                        <span className="text-muted">
                            {tc(':count day|:count days', items?.length ?? 0, {
                                count: items?.length ?? 0,
                            })}
                        </span>
                    </p>
                    <ul className="divide-y divide-separator rounded-2xl bg-surface shadow-surface dark:divide-field-border">
                        {items?.map((holiday) => (
                            <li
                                key={holiday.id}
                                className="flex items-center gap-3 py-1.5 ps-4 pe-2"
                                data-test="holiday-row"
                            >
                                <span className="w-16 shrink-0 text-sm font-medium tabular-nums">
                                    {formatDate(holiday.date, intlLocale, {
                                        day: 'numeric',
                                        month: 'short',
                                    })}
                                </span>
                                <span className="w-10 shrink-0 text-xs text-muted">
                                    {formatDate(holiday.date, intlLocale, {
                                        weekday: 'short',
                                    })}
                                </span>
                                <span className="min-w-0 flex-1 truncate text-sm">
                                    {holiday.name}
                                </span>
                                <Dropdown>
                                    <Button
                                        isIconOnly
                                        variant="ghost"
                                        size="sm"
                                        aria-label={t('Actions for :name', {
                                            name: holiday.name,
                                        })}
                                    >
                                        <EllipsisVertical className="size-4" />
                                    </Button>
                                    <Dropdown.Popover
                                        placement="bottom end"
                                        className="min-w-40 rounded-3xl"
                                    >
                                        <Dropdown.Menu>
                                            <Dropdown.Item
                                                id="delete"
                                                textValue={t('Delete')}
                                                onAction={() =>
                                                    router.delete(
                                                        destroy.url({
                                                            organization:
                                                                organizationSlug,
                                                            holiday: holiday.id,
                                                        }),
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    )
                                                }
                                                variant="danger"
                                            >
                                                <Trash2 className="size-4 shrink-0 text-danger" />
                                                <Label>{t('Delete')}</Label>
                                            </Dropdown.Item>
                                        </Dropdown.Menu>
                                    </Dropdown.Popover>
                                </Dropdown>
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
            {holidays.length === 0 && (
                <p className="rounded-2xl bg-surface p-6 text-center text-sm text-muted shadow-surface">
                    {t('No holidays yet.')}
                </p>
            )}

            <SideDrawer
                isOpen={isAdding}
                onOpenChange={setIsAdding}
                title={t('Add holiday')}
                headerActions={
                    <Drawer.CloseTrigger
                        className="static shrink-0 md:hidden"
                        aria-label={t('Close')}
                    >
                        <X className="size-4" aria-hidden />
                    </Drawer.CloseTrigger>
                }
            >
                <form className={sideDrawerFormClass} onSubmit={addHoliday}>
                    <SideDrawerBody>
                        <DatePickerField
                            label={t('Date')}
                            value={holidayForm.data.date}
                            onChange={(date) =>
                                holidayForm.setData('date', date)
                            }
                            error={holidayForm.errors.date}
                            isRequired
                            data-test="holiday-date"
                        />
                        <TextInputField
                            name="name"
                            label={t('Name')}
                            placeholder={t('Name, e.g. Kick-off')}
                            value={holidayForm.data.name}
                            onChange={(name) =>
                                holidayForm.setData('name', name)
                            }
                            error={holidayForm.errors.name}
                            isRequired
                            data-test="holiday-name"
                        />
                    </SideDrawerBody>
                    <SideDrawerFooter>
                        <Button
                            type="submit"
                            className="max-md:w-full"
                            isPending={holidayForm.processing}
                            data-test="save-holiday-button"
                        >
                            {t('Add')}
                        </Button>
                    </SideDrawerFooter>
                </form>
            </SideDrawer>
        </section>
    );
}
