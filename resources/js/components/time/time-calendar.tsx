import FullCalendar from '@fullcalendar/react';
import type { CalendarRef } from '@fullcalendar/react';
import interactionPlugin from '@fullcalendar/react/interaction';
import svLocale from '@fullcalendar/react/locales/sv';
import classicTheme from '@fullcalendar/react/themes/classic';
import timeGridPlugin from '@fullcalendar/react/timegrid';
import '@fullcalendar/react/skeleton.css';
import '@fullcalendar/react/themes/classic/theme.css';
import { Button, Popover, ProgressBar, Tooltip } from '@heroui/react';
import { Banknote, CalendarDays, CalendarOff } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Temporal } from 'temporal-polyfill';
import { useMediaQuery } from '@/hooks/use-media-query';
import { formatHours } from '@/lib/format';
import { isAndroidTouch, vibrateLightly } from '@/lib/haptics';
import { useTranslation } from '@/lib/i18n';
import { formatNumber } from '@/lib/number-format';
import {
    addDays,
    formatDate,
    formatDuration,
    fromCalendarDate,
    isoWeek,
    timeOf,
} from '@/lib/time';
import { cn } from '@/lib/utils';
import type {
    Absence,
    CalendarHoliday,
    ColleagueOff,
    RunningTimer,
    TimeEntry,
    TimeReportMode,
} from '@/types';
import { CalendarDayActions } from './time-actions-menu';
import { useCalendarDragHaptics } from './use-calendar-drag-haptics';
import {
    CALENDAR_EVENT_LONG_PRESS_DELAY,
    useCalendarEventSelection,
} from './use-calendar-event-selection';
import {
    CALENDAR_SNAP_MINUTES,
    CALENDAR_TOUCH_MOVE_TOLERANCE,
    useCalendarLongPress,
} from './use-calendar-long-press';

const TIMER_EVENT_ID = 'running-timer';
const LIFTED_EVENT_CLASS = 'time-calendar-event-lifted';
const TOUCH_EVENT_DRAG_MIN_DISTANCE = 16;
const HAPTIC_SWITCH_CLASS =
    'absolute inset-0 m-auto hidden size-11 max-w-full appearance-auto opacity-0 transition-none [direction:ltr]';

function calendarEntryStripeColor(color: string): string {
    const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(color);

    if (!hex) {
        return color;
    }

    const [red, green, blue] = hex
        .slice(1)
        .map((part) => Number.parseInt(part, 16));

    // Include nearly neutral colors with a slight tint, such as blue-black.
    if (Math.max(red, green, blue) - Math.min(red, green, blue) > 16) {
        return color;
    }

    const shade = Math.round((red + green + blue) / 3);
    // Keep dark neutrals distinct on the dark surface and soften white in both modes.
    const light = Math.min(shade, Math.round(80 + shade * 0.26));
    const liftedShadow = Math.min(146, Math.round(102 + shade * 0.4));
    const dark = Math.min(229, Math.max(shade, liftedShadow));
    const tone = (target: number) => {
        const shift = target - shade;

        return `rgb(${red + shift} ${green + shift} ${blue + shift})`;
    };

    return `light-dark(${tone(light)}, ${tone(dark)})`;
}

function appendResizeHapticSwitch(handle: Element) {
    const control = document.createElement('input');
    control.type = 'checkbox';
    control.setAttribute('switch', '');
    control.setAttribute('aria-hidden', 'true');
    control.tabIndex = -1;
    control.dataset.calendarHapticSwitch = '';
    control.dataset.test = 'calendar-resize-haptic-switch';
    control.className = cn(
        HAPTIC_SWITCH_CLASS,
        'z-10 max-h-full pointer-coarse:supports-[-webkit-touch-callout:none]:[.time-calendar-event-touch-selected_&]:block',
    );
    handle.append(control);
}

function WeekReportingProgress({
    weekNumber,
    expectedSeconds,
    reportedSeconds,
}: {
    weekNumber: number;
    expectedSeconds: number;
    reportedSeconds: number;
}) {
    const { t, numberFormat } = useTranslation();
    const ratio = reportedSeconds / expectedSeconds;
    const remaining = expectedSeconds - reportedSeconds;
    const color =
        remaining > 0 ? 'accent' : remaining < 0 ? 'warning' : 'success';
    const difference = formatDuration(Math.abs(remaining));

    return (
        <div className="flex flex-col gap-2 text-xs tabular-nums">
            <div className="flex items-baseline justify-between gap-2 text-sm font-medium">
                <span>{t('Week :number', { number: weekNumber })}</span>
                <span
                    className={cn(
                        color === 'accent' && 'text-accent',
                        color === 'warning' &&
                            'text-warning-soft-foreground dark:text-warning',
                        color === 'success' &&
                            'text-success-soft-foreground dark:text-success',
                    )}
                >
                    {formatNumber(ratio, numberFormat, { style: 'percent' })}
                </span>
            </div>
            <p className="text-muted">
                {t(':reported of :expected reported', {
                    reported: formatDuration(reportedSeconds),
                    expected: formatDuration(expectedSeconds),
                })}
            </p>
            <ProgressBar
                aria-label={t('Reported time')}
                aria-hidden="true"
                size="sm"
                color={color}
                value={Math.min(ratio * 100, 100)}
            >
                <ProgressBar.Track className="h-1.5">
                    <ProgressBar.Fill />
                </ProgressBar.Track>
            </ProgressBar>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                <span className="font-medium">
                    {remaining === 0
                        ? t('Schedule met')
                        : t(remaining > 0 ? ':hours left' : ':hours over', {
                              hours: difference,
                          })}
                </span>
                <span className="text-muted">{t('Excl. holidays')}</span>
            </div>
        </div>
    );
}

function ExpectedWeekTimeHint({
    weekNumber,
    expectedSeconds,
    reportedSeconds,
}: {
    weekNumber?: number;
    expectedSeconds: number;
    reportedSeconds: number;
}) {
    const { t } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const hasDesktopHover = useMediaQuery(
        '(width >= 768px) and (hover: hover) and (pointer: fine)',
    );
    const showProgress =
        hasDesktopHover && expectedSeconds > 0 && weekNumber !== undefined;
    const title = t('Expected time: :duration', {
        duration: formatDuration(expectedSeconds),
    });
    const content = (
        <>
            <p aria-hidden="true" className="font-semibold">
                {title}
            </p>
            <p className="mt-1 text-muted">
                {t('Schedule excluding holidays.')}
            </p>
        </>
    );

    const tooltip = (
        <Tooltip
            delay={350}
            closeDelay={0}
            isDisabled={!showProgress && isOpen}
        >
            {showProgress ? (
                <Tooltip.Trigger
                    aria-label={title}
                    className="absolute inset-0 outline-none hover:bg-[color-mix(in_srgb,var(--foreground)_3.5%,transparent)] focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset"
                />
            ) : (
                <Button
                    variant="ghost"
                    aria-label={title}
                    className="absolute inset-0 h-full w-full min-w-0 rounded-sm p-0 [--button-bg-hover:transparent] [--button-bg-pressed:transparent] focus-visible:ring-inset"
                />
            )}
            <Tooltip.Content
                placement="right"
                showArrow
                className={cn(
                    'max-w-[calc(100vw-5rem)] break-normal',
                    showProgress ? 'w-56 p-3' : 'w-max',
                )}
            >
                <Tooltip.Arrow />
                {showProgress ? (
                    <WeekReportingProgress
                        weekNumber={weekNumber}
                        expectedSeconds={expectedSeconds}
                        reportedSeconds={reportedSeconds}
                    />
                ) : (
                    content
                )}
            </Tooltip.Content>
        </Tooltip>
    );

    return showProgress ? (
        tooltip
    ) : (
        <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
            {tooltip}
            <Popover.Content
                placement="right"
                className="w-max max-w-[calc(100vw-5rem)]"
            >
                <Popover.Arrow />
                <Popover.Dialog aria-label={title} className="p-2 text-xs">
                    {content}
                </Popover.Dialog>
            </Popover.Content>
        </Popover>
    );
}

/**
 * Where the running timer's event ends: now (local wall-clock time), at least 15 minutes after the
 * start so a timer that just started is visible. Updated every 30 seconds.
 */
function useTimerEnd(
    timer: RunningTimer | null,
    timezone: string,
): string | null {
    const [now, setNow] = useState(() =>
        Temporal.Now.plainDateTimeISO(timezone),
    );

    useLayoutEffect(() => {
        if (!timer) {
            return;
        }

        const interval = window.setInterval(
            () => setNow(Temporal.Now.plainDateTimeISO(timezone)),
            30000,
        );

        return () => window.clearInterval(interval);
    }, [timer, timezone]);

    if (!timer) {
        return null;
    }

    const minimum = Temporal.PlainDateTime.from(timer.start).add({
        minutes: 15,
    });
    const end =
        Temporal.PlainDateTime.compare(now, minimum) > 0 ? now : minimum;

    return end.toString({ smallestUnit: 'minute' });
}

type Props = {
    view: 'week' | 'day';
    date: string;
    weekStartsOn: number;
    expectedWeekSeconds: number | null;
    reportedWeekSeconds: number;
    timezone: string;
    entries: TimeEntry[];
    holidays: CalendarHoliday[];
    /** The shown member's absence, in the all-day row. */
    absences: Absence[];
    /** Colleagues' absence, shown as "Off · name". */
    colleaguesOff: ColleagueOff[];
    floatingAction?: ReactNode;
    isPreview?: boolean;
    hasSelectionDraft: boolean;
    onReportDay: (mode: TimeReportMode, day: string) => void;
    /** Drag on an empty slot. */
    onSelect: (start: string, end: string) => void;
    /** Drag across days in the all-day row; the first and last day. */
    onSelectDays: (startsOn: string, endsOn: string) => void;
    onEdit: (entry: TimeEntry) => void;
    onEditAbsence: (absence: Absence) => void;
    /** The viewer's running timer, shown from its start to now. */
    timer?: RunningTimer | null;
    onEditTimer?: () => void;
    /** Moved or resized; call revert() if saving fails. */
    onChange: (
        entry: TimeEntry,
        start: string,
        end: string,
        revert: () => void,
    ) => void;
    onCopy: (entry: TimeEntry, start: string, end: string) => void;
};

/**
 * Fills the viewport below the calendar's top edge, so it uses all available height whatever the
 * toolbar above it wraps to. On mobile the calendar uses its natural height inside the scroll area.
 */
function useFillHeight(
    isMobile: boolean,
): [React.RefObject<HTMLDivElement | null>, number | string] {
    const ref = useRef<HTMLDivElement>(null);
    const [height, setHeight] = useState<number | null>(null);

    useLayoutEffect(() => {
        if (isMobile) {
            return;
        }

        const measure = () => {
            const element = ref.current;

            if (!element) {
                return;
            }

            const top = element.getBoundingClientRect().top + window.scrollY;
            const main = element.closest('main');
            const bottomPadding = main
                ? Number.parseFloat(getComputedStyle(main).paddingBottom)
                : 0;
            const { borderTopWidth, borderBottomWidth } =
                getComputedStyle(element);
            const borders =
                Number.parseFloat(borderTopWidth) +
                Number.parseFloat(borderBottomWidth);

            setHeight(
                Math.max(
                    240,
                    Math.floor(
                        window.innerHeight - top - bottomPadding - borders,
                    ),
                ),
            );
        };

        measure();
        const listeners = new AbortController();
        window.addEventListener('resize', measure, {
            signal: listeners.signal,
        });
        // The toolbar above can change height after the first paint (fonts, wrapping).
        const observer = new ResizeObserver(measure);
        const main = ref.current?.closest('main');

        if (main) {
            observer.observe(main);
            // The content area slides in on the first load, which offsets the first measurement.
            main.addEventListener('animationend', measure, {
                signal: listeners.signal,
            });
        }

        return () => {
            listeners.abort();
            observer.disconnect();
        };
    }, [isMobile]);

    return [ref, isMobile ? 'auto' : (height ?? 'calc(100svh - 13rem)')];
}

/**
 * Week/day calendar (FullCalendar time grid). Entries are local wall-clock strings, so the calendar
 * runs in "UTC" mode and shows them as-is in the user's time zone.
 */
export function TimeCalendar({
    view,
    date,
    weekStartsOn,
    expectedWeekSeconds,
    reportedWeekSeconds,
    timezone,
    entries,
    holidays,
    absences,
    colleaguesOff,
    floatingAction,
    isPreview = false,
    hasSelectionDraft,
    onReportDay,
    onSelect,
    onSelectDays,
    onEdit,
    onEditAbsence,
    timer,
    onEditTimer,
    onChange,
    onCopy,
}: Props) {
    const { t, locale, intlLocale, numberFormat } = useTranslation();
    const expectedWeekDuration =
        expectedWeekSeconds === null
            ? null
            : formatDuration(expectedWeekSeconds);
    const isMobile = useMediaQuery('(width < 768px)');
    const dragHaptics = useCalendarDragHaptics();
    const timerEnd = useTimerEnd(timer ?? null, timezone);
    const [containerRef, height] = useFillHeight(isMobile);
    const calendarRef = useRef<CalendarRef>(null);
    const calendarKey = `${view}-${date}`;
    const resizeLane = useRef<HTMLElement | null>(null);
    const eventDragOrigin = useRef<Touch | null>(null);
    const copyDrag = useRef(false);
    const unmovedTouchDrag = useRef(false);
    const lastTouchSlot = useRef<{ start: number; end: number } | null>(null);
    const selection = useRef<'idle' | 'selecting' | 'cancelled'>('idle');
    const [dayLanes, setDayLanes] = useState<HTMLElement[]>([]);
    const [dayHeaders, setDayHeaders] = useState<
        { element: HTMLElement; day: string }[]
    >([]);
    const [weekNumberHeader, setWeekNumberHeader] = useState<{
        element: HTMLElement;
        number?: number;
    } | null>(null);
    const [absenceHeader, setAbsenceHeader] = useState<HTMLElement | null>(
        null,
    );

    useLayoutEffect(() => {
        const calendar = containerRef.current;
        const row = absenceHeader?.parentElement;

        if (!isMobile || holidays.length === 0 || !calendar || !row) {
            return;
        }

        const property = '--time-calendar-absence-height';
        const measure = () =>
            calendar.style.setProperty(
                property,
                `${row.getBoundingClientRect().height}px`,
            );
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(row, { box: 'border-box' });

        return () => {
            observer.disconnect();
            calendar.style.removeProperty(property);
        };
    }, [absenceHeader, containerRef, holidays.length, isMobile]);

    useLayoutEffect(() => {
        const scroller = dayLanes[0]?.closest<HTMLElement>(
            '.time-calendar-body > *',
        );
        if (isMobile || !scroller) {
            return;
        }

        const property = '--time-calendar-overscroll-background';
        const axisDivider = scroller.querySelector(
            '.time-calendar-axis-divider',
        );
        const dividerColor = '--fc-classic-border';
        const stripe = (color: string, left: number, right: number) =>
            `var(${color}) ${left}px ${right}px`;
        const updateBackground = () => {
            const scale = window.devicePixelRatio;
            // Match the snapping of the painted borders on fractional column widths.
            const snap = (x: number) => Math.round(x * scale) / scale;
            const origin = snap(scroller.getBoundingClientRect().left);
            const columns = dayLanes.map((lane) => {
                const bounds = lane.getBoundingClientRect();
                const borders = getComputedStyle(lane);
                const left = snap(bounds.left) - origin;
                const right = snap(bounds.right) - origin;
                const innerLeft =
                    left + Number.parseFloat(borders.borderLeftWidth);
                const innerRight =
                    right - Number.parseFloat(borders.borderRightWidth);
                const color = lane.hasAttribute('aria-current')
                    ? '--time-calendar-today-background'
                    : lane.classList.contains('time-calendar-weekend')
                      ? '--time-calendar-weekend-background'
                      : '--time-calendar-grid-background';

                const stops = [];
                if (innerLeft > left) {
                    stops.push(stripe(dividerColor, left, innerLeft));
                }
                stops.push(stripe(color, innerLeft, innerRight));
                if (innerRight < right) {
                    stops.push(stripe(dividerColor, innerRight, right));
                }

                return { left, right, stops };
            });
            if (axisDivider) {
                const bounds = axisDivider.getBoundingClientRect();
                const left = snap(bounds.left) - origin;
                const right = snap(bounds.right) - origin;
                columns.push({
                    left,
                    right,
                    stops: [stripe(dividerColor, left, right)],
                });
            }

            columns.sort((a, b) => a.left - b.left);
            const stops = [
                stripe('--surface', 0, columns[0].left),
                ...columns.flatMap((column) => column.stops),
                `var(--surface) ${columns[columns.length - 1].right}px 100%`,
            ];

            scroller.style.setProperty(
                property,
                `linear-gradient(90deg in srgb, ${stops.join(', ')})`,
            );
        };

        const resize = new ResizeObserver(updateBackground);
        const dates = new MutationObserver(updateBackground);
        resize.observe(scroller);
        for (const lane of dayLanes) {
            resize.observe(lane);
            dates.observe(lane, { attributeFilter: ['aria-current'] });
        }
        updateBackground();

        return () => {
            resize.disconnect();
            dates.disconnect();
            scroller.style.removeProperty(property);
        };
    }, [dayLanes, isMobile]);

    const isSwiping = () =>
        Boolean(containerRef.current?.closest('[data-swiping]'));
    const setEditing = (editing: boolean) =>
        containerRef.current?.toggleAttribute('data-calendar-editing', editing);
    const startDragHaptics = (
        jsEvent: Event,
        start: Date | null,
        end: Date | null,
    ) => {
        dragHaptics.start(jsEvent.target, start, end);
        // FullCalendar can start a resize on the first touchmove.
        const isTouch =
            typeof TouchEvent !== 'undefined' && jsEvent instanceof TouchEvent;
        lastTouchSlot.current =
            isMobile && isAndroidTouch(isTouch) && start && end
                ? { start: start.getTime(), end: end.getTime() }
                : null;
        if (lastTouchSlot.current) vibrateLightly();
    };

    useLayoutEffect(() => {
        if (isPreview) {
            return;
        }

        if (!hasSelectionDraft) {
            calendarRef.current?.getApi().unselect();
        }
    }, [hasSelectionDraft, isPreview]);

    useLayoutEffect(() => {
        const calendar = containerRef.current;
        if (isPreview || !calendar) {
            return;
        }

        let pendingPress: Touch | null = null;
        const cancelPendingPress = () => {
            const touch = pendingPress;
            pendingPress = null;
            if (!touch || calendar.hasAttribute('data-calendar-editing')) {
                return;
            }

            // FullCalendar listens for touchcancel on the original target.
            // End its pending drag without ending the ancestor's swipe.
            // WebKit can reject constructing a TouchEvent with a native Touch.
            touch.target.dispatchEvent(
                Object.assign(new Event('touchcancel'), {
                    touches: [],
                    changedTouches: [touch],
                }),
            );
        };

        const cancelSelection = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' || selection.current !== 'selecting') {
                return;
            }

            event.preventDefault();
            event.stopPropagation();
            selection.current = 'cancelled';
            calendarRef.current?.getApi().unselect();
        };

        // FullCalendar commits on mouseup or touchend before the event reaches window.
        const finishSelection = () => {
            pendingPress = null;
            if (selection.current !== 'idle') {
                calendar.removeAttribute('data-calendar-editing');
            }
            selection.current = 'idle';
        };

        const listeners = new AbortController();
        const { signal } = listeners;
        calendar.addEventListener(
            'touchstart',
            ({ target, touches }) => {
                if (touches.length !== 1) {
                    cancelPendingPress();
                } else if (
                    !calendar.hasAttribute('data-calendar-editing') &&
                    target instanceof Element &&
                    !target.closest('.time-calendar-resizer')
                ) {
                    pendingPress = touches[0];
                }
            },
            { passive: true, signal },
        );
        calendar.addEventListener(
            'touchmove',
            (event) => {
                const touch = event.touches[0];
                if (pendingPress) {
                    if (calendar.hasAttribute('data-calendar-editing')) {
                        pendingPress = null;
                    } else if (
                        touch?.identifier === pendingPress.identifier &&
                        Math.max(
                            Math.abs(touch.clientX - pendingPress.clientX),
                            Math.abs(touch.clientY - pendingPress.clientY),
                        ) >= CALENDAR_TOUCH_MOVE_TOLERANCE
                    ) {
                        cancelPendingPress();
                    }
                }

                const origin = eventDragOrigin.current;
                if (!origin || touch?.identifier !== origin.identifier) return;

                if (
                    Math.max(
                        Math.abs(touch.clientX - origin.clientX),
                        Math.abs(touch.clientY - origin.clientY),
                    ) >= TOUCH_EVENT_DRAG_MIN_DISTANCE
                ) {
                    eventDragOrigin.current = null;

                    return;
                }

                // FullCalendar starts touch drags on long press with no minimum
                // distance. Keep finger jitter from crossing a snap boundary.
                if (event.cancelable) event.preventDefault();
                event.stopPropagation();
            },
            { capture: true, passive: false, signal },
        );
        window.addEventListener('keydown', cancelSelection, {
            capture: true,
            signal,
        });
        window.addEventListener('mouseup', finishSelection, { signal });
        window.addEventListener('touchend', finishSelection, { signal });
        window.addEventListener('touchcancel', finishSelection, { signal });

        return () => listeners.abort();
    }, [containerRef, isPreview]);

    const byId = new Map(entries.map((entry) => [String(entry.id), entry]));
    const eventSelection = useCalendarEventSelection(
        containerRef,
        calendarRef,
        calendarKey,
        isMobile && !isPreview,
        (id) => {
            const entry = byId.get(id);
            if (entry) onEdit(entry);
        },
    );
    useCalendarLongPress(
        containerRef,
        calendarRef,
        calendarKey,
        !isPreview && !hasSelectionDraft,
        onSelect,
    );
    const holidayByDate = new Map(
        holidays.map(({ date, name }) => [date, name]),
    );
    const absenceById = new Map(
        absences.map((absence) => [`absence-${absence.id}`, absence]),
    );
    // Both absence lists cover the whole week, even when the calendar shows one day.
    const showAbsenceRow = [...absences, ...colleaguesOff].some(
        ({ startsOn, endsOn }) =>
            view === 'week' || (startsOn <= date && date <= endsOn),
    );
    const absenceLabel = t('Absence');
    const absenceTitle = (absence: Absence) =>
        absence.secondsPerDay === null
            ? absence.label
            : `${absence.label} · ${formatHours(absence.secondsPerDay, numberFormat)}`;
    const dayTotal = (day: string) =>
        entries
            .filter((entry) => entry.date === day)
            .reduce((sum, entry) => sum + entry.durationSeconds, 0);

    return (
        <div
            ref={containerRef}
            onTouchStartCapture={dragHaptics.arm}
            className="time-calendar relative bg-surface md:overflow-hidden md:rounded-2xl md:border md:border-separator max-md:dark:bg-(--mobile-scroll-background)"
            data-view={view}
            data-holidays={holidays.length > 0 || undefined}
        >
            <FullCalendar
                ref={calendarRef}
                key={calendarKey}
                plugins={[timeGridPlugin, interactionPlugin, classicTheme]}
                initialView={view === 'week' ? 'timeGridWeek' : 'timeGridDay'}
                initialDate={date}
                timeZone="UTC"
                now={() =>
                    `${Temporal.Now.plainDateTimeISO(timezone).toString({ smallestUnit: 'second' })}Z`
                }
                locales={[svLocale]}
                locale={locale === 'sv' ? 'sv' : 'en-gb'}
                firstDay={weekStartsOn % 7}
                headerToolbar={false}
                // The day view's date and total are in the page header above.
                dayHeaders={view === 'week'}
                weekNumbers={view === 'week'}
                weekNumberCalculation={(day) =>
                    isoWeek(fromCalendarDate(day).slice(0, 10))
                }
                weekNumberFormat={{ week: 'short' }}
                weekNumberHeaderClass="time-calendar-week-number"
                weekNumberHeaderDidMount={
                    isPreview
                        ? undefined
                        : ({ el, num }) =>
                              setWeekNumberHeader({ element: el, number: num })
                }
                weekNumberHeaderWillUnmount={({ el }) =>
                    setWeekNumberHeader((header) =>
                        header?.element === el ? null : header,
                    )
                }
                weekNumberHeaderContent={({ text }) => (
                    <span className="flex flex-col items-center gap-1 font-normal text-muted tabular-nums">
                        <span className="text-[11px]/4 opacity-90">{text}</span>
                        {expectedWeekDuration !== null && (
                            <span className="text-[11px]/4 font-medium">
                                {expectedWeekDuration}
                            </span>
                        )}
                    </span>
                )}
                borderless
                allDaySlot={showAbsenceRow}
                allDayHeaderClass="time-calendar-absence-header items-center justify-center"
                allDayHeaderDidMount={({ el }) => setAbsenceHeader(el)}
                allDayHeaderWillUnmount={({ el }) =>
                    setAbsenceHeader((header) =>
                        header === el ? null : header,
                    )
                }
                allDayHeaderInnerClass="time-calendar-absence-header-inner"
                dayCellTopClass="time-calendar-absence-top"
                dayCellBottomClass="time-calendar-absence-bottom"
                allDayDividerClass="time-calendar-absence-divider"
                allDayHeaderContent={() => (
                    <Tooltip delay={350} closeDelay={0}>
                        <Tooltip.Trigger
                            role="img"
                            tabIndex={0}
                            aria-label={absenceLabel}
                            className="grid size-6 place-items-center rounded-sm text-muted outline-none focus-visible:ring-2 focus-visible:ring-focus"
                        >
                            <CalendarOff
                                aria-hidden="true"
                                className="size-3"
                            />
                        </Tooltip.Trigger>
                        <Tooltip.Content placement="bottom">
                            {absenceLabel}
                        </Tooltip.Content>
                    </Tooltip>
                )}
                nowIndicator
                height={height}
                // Leave space above 07:00 for its label to straddle the grid line.
                scrollTime="06:30:00"
                // Keep the user's scroll position when calendar data is refreshed after a save.
                scrollTimeReset={false}
                // Dragging centers its starting point in a row, so each row
                // must correspond to a single snap to avoid jumping on lift.
                slotDuration={{ minutes: CALENDAR_SNAP_MINUTES }}
                slotHeaderInterval={{ hours: 1 }}
                slotHeaderFormat={{
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                }}
                eventTimeFormat={{
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                }}
                selectable={!isPreview}
                selectMirror
                // The dialog owns the selection until it closes.
                unselectAuto={false}
                selectAllow={() => {
                    if (selection.current === 'cancelled' || isSwiping()) {
                        return false;
                    }

                    selection.current = 'selecting';
                    setEditing(true);

                    return true;
                }}
                editable={!isPreview}
                eventLongPressDelay={CALENDAR_EVENT_LONG_PRESS_DELAY}
                eventAllow={(slot) => {
                    if (isSwiping()) {
                        return false;
                    }
                    if (slot.allDay) {
                        return !copyDrag.current;
                    }

                    dragHaptics.snap(slot.start, slot.end);
                    const previous = lastTouchSlot.current;
                    if (previous) {
                        const start = slot.start.getTime();
                        const end = slot.end.getTime();

                        if (previous.start !== start || previous.end !== end) {
                            lastTouchSlot.current = { start, end };
                            vibrateLightly();
                        }
                    }
                    return true;
                }}
                eventMinHeight={0}
                eventResizableFromStart
                events={[
                    ...entries.map((entry) => ({
                        id: String(entry.id),
                        title: entry.project.name,
                        start: `${entry.start}:00Z`,
                        end: `${entry.end}:00Z`,
                        color: entry.project.color,
                    })),
                    // All-day events end on the day after their last day.
                    ...absences.map((absence) => ({
                        id: `absence-${absence.id}`,
                        title: absenceTitle(absence),
                        start: absence.startsOn,
                        end: addDays(absence.endsOn, 1),
                        allDay: true,
                        editable: false,
                        color: 'transparent',
                    })),
                    ...(timer && timerEnd
                        ? [
                              {
                                  id: TIMER_EVENT_ID,
                                  title:
                                      timer.project?.name ??
                                      t('No project yet'),
                                  start: `${timer.start}:00Z`,
                                  end: `${timerEnd}:00Z`,
                                  editable: false,
                                  color: 'transparent',
                              },
                          ]
                        : []),
                    ...colleaguesOff.map((off) => ({
                        id: `off-${off.id}`,
                        title: t('Off · :name', { name: off.name }),
                        start: off.startsOn,
                        end: addDays(off.endsOn, 1),
                        allDay: true,
                        editable: false,
                        color: 'transparent',
                    })),
                ]}
                eventClass={({ event, isMirror, isDragging, isResizing }) =>
                    event.allDay
                        ? 'time-calendar-absence'
                        : cn(
                              'time-calendar-event',
                              !isMirror &&
                                  byId.has(event.id) &&
                                  'time-calendar-saved-event',
                              eventSelection.selectedId === event.id &&
                                  'time-calendar-event-touch-selected',
                              isDragging && LIFTED_EVENT_CLASS,
                              isMirror && 'time-calendar-event-mirror',
                              isMirror &&
                                  isDragging &&
                                  'time-calendar-move-preview',
                              isMirror &&
                                  isResizing &&
                                  'time-calendar-resize-preview',
                          )
                }
                eventInnerClass="time-calendar-event-inner"
                eventBeforeClass={(info) =>
                    info.isStartResizable &&
                    (isMobile || !info.isSelected) &&
                    'time-calendar-resizer time-calendar-resizer-start'
                }
                eventAfterClass={(info) =>
                    info.isEndResizable &&
                    (isMobile || !info.isSelected) &&
                    'time-calendar-resizer time-calendar-resizer-end'
                }
                eventDidMount={({ el, event, isMirror }) => {
                    if (
                        !isMobile ||
                        isPreview ||
                        isMirror ||
                        !byId.has(event.id)
                    )
                        return;

                    // WebKit consumes pans that start on native switches.
                    // Restrict them to the dedicated resize handles.
                    for (const handle of el.querySelectorAll(
                        ':scope > .time-calendar-resizer',
                    )) {
                        appendResizeHapticSwitch(handle);
                    }
                }}
                slotLaneClass={(info) => {
                    const minute = info.date.getUTCMinutes();

                    return cn(
                        'time-calendar-slot',
                        minute === 30 && 'time-calendar-slot-minor',
                        minute % 30 !== 0 && 'time-calendar-slot-quarter',
                        info.time?.milliseconds === 7 * 60 * 60 * 1000 &&
                            'time-calendar-morning',
                        holidays.length > 0 &&
                            info.time?.milliseconds === 0 &&
                            'time-calendar-slot-midnight',
                    );
                }}
                tableBodyClass="time-calendar-body"
                dayLaneClass={({ dow }) =>
                    dow === 0 || dow === 6
                        ? 'time-calendar-day time-calendar-weekend'
                        : 'time-calendar-day'
                }
                dayLaneDidMount={({ el }) =>
                    setDayLanes((lanes) => [...lanes, el])
                }
                dayLaneWillUnmount={({ el }) =>
                    setDayLanes((lanes) => lanes.filter((lane) => lane !== el))
                }
                dayLaneInnerClass={({ isStack, isNarrow }) =>
                    !isStack &&
                    (isNarrow
                        ? 'time-calendar-event-lane time-calendar-event-lane-narrow'
                        : 'time-calendar-event-lane')
                }
                slotHeaderClass="time-calendar-slot-label"
                slotHeaderDividerClass="time-calendar-axis-divider"
                slotHeaderInnerClass={({ isFirst }) =>
                    cn(
                        'time-calendar-slot-label-text',
                        (!isFirst || holidays.length > 0) &&
                            'time-calendar-slot-label-text-aligned',
                    )
                }
                dayHeaderClass="time-calendar-day-header"
                dayHeaderDidMount={({ el, date }) => {
                    if (!isPreview) {
                        setDayHeaders((headers) => [
                            ...headers,
                            {
                                element: el,
                                day: fromCalendarDate(date).slice(0, 10),
                            },
                        ]);
                    }
                }}
                dayHeaderWillUnmount={({ el }) =>
                    setDayHeaders((headers) =>
                        headers.filter(({ element }) => element !== el),
                    )
                }
                nowIndicatorHeaderClass="time-calendar-now-arrow"
                nowIndicatorLineClass="time-calendar-now"
                dayHeaderContent={(info) => {
                    const day = fromCalendarDate(info.date).slice(0, 10);
                    const total = dayTotal(day);

                    return (
                        <span className="time-calendar-day-label flex flex-col items-center gap-1 py-1.5">
                            <span
                                className={cn(
                                    'text-xs font-medium first-letter:uppercase',
                                    info.dow === 0
                                        ? 'text-danger-soft-foreground'
                                        : 'text-muted',
                                )}
                            >
                                {formatDate(day, intlLocale, {
                                    weekday: 'short',
                                })}
                            </span>
                            <span
                                className={cn(
                                    'flex size-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums',
                                    info.isToday &&
                                        'bg-accent text-accent-foreground',
                                )}
                            >
                                {formatDate(day, intlLocale, {
                                    day: 'numeric',
                                })}
                            </span>
                            <span
                                className={cn(
                                    'text-[11px] font-medium text-muted tabular-nums',
                                    total === 0 &&
                                        'time-calendar-empty-day-total',
                                )}
                            >
                                {formatDuration(total)}
                            </span>
                        </span>
                    );
                }}
                eventContent={(info) => {
                    const { id, title, start, end } = info.event;

                    if (id === TIMER_EVENT_ID && timer) {
                        return (
                            <div
                                className="time-calendar-entry time-calendar-timer relative size-full cursor-pointer overflow-hidden rounded-[inherit] border border-transparent bg-accent-soft p-2 text-xs leading-tight text-foreground"
                                data-test="calendar-timer"
                            >
                                <div className="truncate font-semibold">
                                    {title}
                                </div>
                                <div className="truncate text-[11px]/3.5 font-medium text-accent">
                                    {t(':start – now · running', {
                                        start: timeOf(timer.start),
                                    })}
                                </div>
                            </div>
                        );
                    }

                    if (info.event.allDay) {
                        const isOwn = absenceById.has(id);

                        return (
                            <div
                                className={cn(
                                    'w-full truncate px-2 py-0.5 text-xs/4.5 font-medium',
                                    isOwn
                                        ? 'cursor-pointer border-l-3 border-warning bg-warning-soft text-warning-soft-foreground'
                                        : 'bg-default text-muted',
                                )}
                                data-test={
                                    isOwn ? 'calendar-absence' : 'calendar-off'
                                }
                            >
                                {title}
                            </div>
                        );
                    }

                    // The selection preview has dates but no saved entry.
                    const entry = byId.get(id);
                    const color = entry?.project.color ?? 'var(--accent)';
                    const localStart = start && fromCalendarDate(start);
                    const localEnd = end && fromCalendarDate(end);
                    const startTime = localStart ? timeOf(localStart) : '';
                    const endTime = localEnd ? timeOf(localEnd) : '';
                    const range =
                        startTime && endTime ? `${startTime} – ${endTime}` : '';
                    const resizingEntry =
                        info.isMirror && info.isResizing ? entry : undefined;
                    const startChanged =
                        resizingEntry && resizingEntry.start !== localStart;
                    const endChanged =
                        resizingEntry && resizingEntry.end !== localEnd;
                    // Use the saved duration, including across DST changes. While resizing,
                    // FullCalendar's preview has updated wall-clock times.
                    const durationSeconds =
                        entry &&
                        entry.start === localStart &&
                        entry.end === localEnd
                            ? entry.durationSeconds
                            : start && end
                              ? (end.getTime() - start.getTime()) / 1000
                              : null;
                    const duration =
                        durationSeconds === null
                            ? ''
                            : formatDuration(durationSeconds);
                    const isExpandedSelection =
                        info.isMirror &&
                        !entry &&
                        durationSeconds !== null &&
                        durationSeconds >= 45 * 60;

                    return (
                        <div
                            className={cn(
                                'time-calendar-entry relative size-full overflow-hidden border-l-3 text-xs leading-tight text-foreground',
                                isExpandedSelection &&
                                    'time-calendar-selection-expanded',
                            )}
                            style={{
                                borderLeftColor:
                                    calendarEntryStripeColor(color),
                                backgroundColor: `color-mix(in oklab, ${color} var(--time-calendar-entry-tint, 14%), var(--fc-classic-background))`,
                            }}
                        >
                            <div className="time-calendar-entry-layout flex size-full flex-col p-2">
                                <div className="time-calendar-entry-content flex min-h-0 min-w-0 flex-1 flex-col gap-0.5 overflow-hidden">
                                    <div className="time-calendar-entry-title shrink-0 truncate font-semibold">
                                        {title || range}
                                    </div>
                                    {entry?.description && (
                                        <div className="time-calendar-entry-detail min-h-3.5">
                                            <div className="max-h-[round(down,100%,1lh)] overflow-hidden text-[11px]/3.5 wrap-anywhere whitespace-pre-wrap text-muted">
                                                {entry.description}
                                            </div>
                                        </div>
                                    )}
                                    {title && range && (
                                        <div className="time-calendar-entry-range shrink-0 truncate text-[11px]/3.5 font-medium text-muted tabular-nums">
                                            <span
                                                className={
                                                    startChanged
                                                        ? 'font-semibold'
                                                        : undefined
                                                }
                                            >
                                                {startTime}
                                            </span>
                                            {' – '}
                                            <span
                                                className={
                                                    endChanged
                                                        ? 'font-semibold'
                                                        : undefined
                                                }
                                            >
                                                {endTime}
                                            </span>
                                        </div>
                                    )}
                                    {!!entry?.tags.length && (
                                        <div className="time-calendar-entry-detail mt-0.5 flex shrink-0 flex-wrap gap-1">
                                            {entry.tags.map((tag) => (
                                                <span
                                                    key={tag}
                                                    className="max-w-full truncate rounded-full px-1.5 py-px text-[10px]/3 font-medium"
                                                    style={{
                                                        backgroundColor: `color-mix(in oklab, ${color} 20%, transparent)`,
                                                    }}
                                                >
                                                    {tag}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <div className="time-calendar-entry-duration flex h-3.5 shrink-0 items-center justify-end gap-1.5 text-[11px]/3.5 font-medium text-muted tabular-nums">
                                    {entry?.isBillable && (
                                        <Banknote
                                            role="img"
                                            aria-label={t('Billable')}
                                            size={14}
                                            className="time-calendar-entry-icon absolute shrink-0"
                                            style={{ color }}
                                        />
                                    )}
                                    {duration}
                                </div>
                            </div>
                        </div>
                    );
                }}
                select={(info) => {
                    // Programmatic selections render the long-press preview.
                    if (!info.jsEvent) return;

                    // FullCalendar can still report the last range when released without moving.
                    if (selection.current === 'cancelled' || isSwiping()) {
                        return;
                    }

                    if (info.allDay) {
                        calendarRef.current?.getApi().unselect();
                        onSelectDays(
                            fromCalendarDate(info.start).slice(0, 10),
                            addDays(
                                fromCalendarDate(info.end).slice(0, 10),
                                -1,
                            ),
                        );

                        return;
                    }

                    onSelect(
                        fromCalendarDate(info.start),
                        fromCalendarDate(info.end),
                    );
                }}
                eventClick={(info) => {
                    if (isSwiping()) {
                        return;
                    }

                    if (info.event.id === TIMER_EVENT_ID) {
                        onEditTimer?.();

                        return;
                    }

                    const absence = absenceById.get(info.event.id);

                    if (absence) {
                        onEditAbsence(absence);

                        return;
                    }

                    const entry = byId.get(info.event.id);

                    if (entry && !eventSelection.handleClick(info)) {
                        onEdit(entry);
                    }
                }}
                eventDragStart={({ el, jsEvent, event }) => {
                    eventSelection.pause();
                    eventDragOrigin.current =
                        typeof TouchEvent !== 'undefined' &&
                        jsEvent instanceof TouchEvent
                            ? (jsEvent.touches[0] ?? null)
                            : null;
                    if (!isSwiping()) {
                        if (isMobile && eventDragOrigin.current) {
                            eventSelection.select(event.id);
                        }
                        setEditing(true);
                        startDragHaptics(jsEvent, event.start, event.end);
                    }
                    const lane = el.closest('.time-calendar-event-lane');
                    const calendar = containerRef.current;
                    copyDrag.current =
                        jsEvent instanceof MouseEvent && jsEvent.altKey;
                    calendar?.toggleAttribute(
                        'data-calendar-copying',
                        copyDrag.current,
                    );

                    if (lane && calendar) {
                        const { left, width } = el.getBoundingClientRect();
                        const eventStyle = getComputedStyle(el);
                        const { paddingInline } = eventStyle;
                        const background = eventStyle.getPropertyValue(
                            '--fc-classic-background',
                        );
                        const offset = left - lane.getBoundingClientRect().left;

                        calendar.style.setProperty(
                            '--move-origin-left',
                            `${offset}px`,
                        );
                        calendar.style.setProperty(
                            '--move-origin-width',
                            `${width}px`,
                        );
                        calendar.style.setProperty(
                            '--move-origin-padding',
                            paddingInline,
                        );
                        // The floating clone can appear before the grid renders its drag preview.
                        el.classList.add(LIFTED_EVENT_CLASS);
                        el.style.setProperty(
                            '--fc-classic-background',
                            background,
                        );
                        el.style.setProperty(
                            '--time-calendar-entry-padding',
                            paddingInline,
                        );
                    }
                }}
                eventDragStop={({ el }) => {
                    lastTouchSlot.current = null;
                    unmovedTouchDrag.current = eventDragOrigin.current !== null;
                    eventDragOrigin.current = null;
                    setEditing(false);
                    eventSelection.resume();
                    containerRef.current?.removeAttribute(
                        'data-calendar-copying',
                    );
                    // FullCalendar delivers a valid drop right after eventDragStop.
                    queueMicrotask(() => {
                        copyDrag.current = false;
                    });
                    const style = containerRef.current?.style;
                    style?.removeProperty('--move-origin-left');
                    style?.removeProperty('--move-origin-width');
                    style?.removeProperty('--move-origin-padding');
                    el.classList.remove(LIFTED_EVENT_CLASS);
                    el.style.removeProperty('--fc-classic-background');
                    el.style.removeProperty('--time-calendar-entry-padding');
                }}
                eventDrop={(info) => {
                    // Layout shifts can change the hit underneath a stationary touch.
                    if (unmovedTouchDrag.current) {
                        info.revert();

                        return;
                    }

                    const entry = byId.get(info.event.id);

                    if (entry && info.event.start && info.event.end) {
                        const start = fromCalendarDate(info.event.start);
                        const end = fromCalendarDate(info.event.end);

                        if (copyDrag.current) {
                            info.revert();
                            onCopy(entry, start, end);
                        } else {
                            onChange(entry, start, end, info.revert);
                        }
                    }
                }}
                eventResizeStart={({ el, jsEvent, event }) => {
                    eventSelection.pause();
                    startDragHaptics(jsEvent, event.start, event.end);
                    setEditing(true);
                    const wrapper = el.parentElement;
                    const lane = el.closest<HTMLElement>('[data-date]');

                    if (wrapper && lane) {
                        // The preview can first appear after the pointer has already crossed a slot.
                        lane.style.setProperty(
                            '--resize-origin-top',
                            wrapper.style.top,
                        );
                        lane.style.setProperty(
                            '--resize-origin-height',
                            wrapper.style.height,
                        );
                        resizeLane.current = lane;
                    }
                }}
                eventResizeStop={() => {
                    lastTouchSlot.current = null;
                    setEditing(false);
                    eventSelection.resume();
                    resizeLane.current?.style.removeProperty(
                        '--resize-origin-top',
                    );
                    resizeLane.current?.style.removeProperty(
                        '--resize-origin-height',
                    );
                    resizeLane.current = null;
                }}
                eventResize={(info) => {
                    const entry = byId.get(info.event.id);

                    if (entry && info.event.start && info.event.end) {
                        onChange(
                            entry,
                            fromCalendarDate(info.event.start),
                            fromCalendarDate(info.event.end),
                            info.revert,
                        );
                    }
                }}
            />
            {/* FullCalendar hides the custom day label from assistive technology. */}
            {!isPreview &&
                !isMobile &&
                dayHeaders.map(({ element, day }) =>
                    createPortal(
                        <CalendarDayActions
                            dateLabel={formatDate(day, intlLocale, {
                                dateStyle: 'full',
                            })}
                            onReport={(mode) => onReportDay(mode, day)}
                        />,
                        element,
                        day,
                    ),
                )}
            {/* FullCalendar marks custom week-number content as aria-hidden. */}
            {!isPreview &&
                weekNumberHeader &&
                expectedWeekSeconds !== null &&
                createPortal(
                    <ExpectedWeekTimeHint
                        weekNumber={weekNumberHeader.number}
                        expectedSeconds={expectedWeekSeconds}
                        reportedSeconds={reportedWeekSeconds}
                    />,
                    weekNumberHeader.element,
                )}
            {dayLanes.map((lane) => {
                const name = holidayByDate.get(lane.dataset.date ?? '');

                return name
                    ? createPortal(
                          <div
                              className="time-calendar-holiday pointer-events-none mx-1 flex h-5 items-center gap-1 overflow-hidden rounded-xl px-2 text-[11px]/3.5 font-medium text-danger-soft-foreground"
                              data-test="calendar-holiday"
                          >
                              <CalendarDays
                                  aria-hidden="true"
                                  className="size-2.75 shrink-0"
                              />
                              <span className="truncate">{name}</span>
                          </div>,
                          lane,
                          lane.dataset.date,
                      )
                    : null;
            })}
            {floatingAction && (
                <div className="absolute end-4 bottom-4 z-10 hidden md:flex">
                    {floatingAction}
                </div>
            )}
        </div>
    );
}
