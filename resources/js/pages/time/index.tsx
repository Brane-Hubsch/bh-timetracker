import { Avatar, Button, Tooltip, toast } from '@heroui/react';
import { Head, router, usePage } from '@inertiajs/react';
import { Copy, Plus } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import { Temporal } from 'temporal-polyfill';
import { MobilePageHeader } from '@/components/app-shell/mobile-page-header';
import { SelectField } from '@/components/form/select-field';
import { HapticTap } from '@/components/haptic-tap';
import Heading from '@/components/heading';
import {
    AbsenceDialog,
    draftFromAbsence,
} from '@/components/time/absence-dialog';
import { CalendarPicker } from '@/components/time/calendar-picker';
import { CalendarSwipe } from '@/components/time/calendar-swipe';
import { CopyPeriodDialog } from '@/components/time/copy-period-dialog';
import { startTimer } from '@/components/time/running-timer';
import { TimeActionsMenu } from '@/components/time/time-actions-menu';
import { TimeCalendar } from '@/components/time/time-calendar';
import {
    newDraft,
    newPlusDraft,
    plusDurationStorageKey,
    savePlusDurationMinutes,
} from '@/components/time/drafts';
import {
    TimeEntryForm,
    draftFromEntry,
} from '@/components/time/time-entry-form';
import { PersonAvatarFallback } from '@/components/person-avatar-fallback';
import { TimeEntryList } from '@/components/time/time-entry-list';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useOpenFromQuery } from '@/hooks/use-open-from-query';
import { useShortcut } from '@/lib/shortcuts';
import { useTranslation } from '@/lib/i18n';
import {
    addDays,
    formatDuration,
    minutesToTime,
    secondsBetween,
    timeOf,
    timeToMinutes,
    weekDates,
} from '@/lib/time';
import { cn } from '@/lib/utils';
import { index, list, reschedule, store } from '@/routes/time';
import type {
    Absence,
    AbsenceDraft,
    AbsenceType,
    AbsenceTypeOption,
    CalendarHoliday,
    ColleagueOff,
    ProjectOption,
    TimeEntry,
    TimeEntryDraft,
    TimeEntryMemberOption,
    TimeReportMode,
} from '@/types';

type View = 'list' | 'week' | 'day';

type Props = {
    view: View;
    date: string;
    today: string;
    weekStart: string;
    weekStartsOn: number;
    expectedWeekSeconds: number | null;
    timezone: string;
    entries: TimeEntry[];
    absences: Absence[];
    colleaguesOff: ColleagueOff[];
    absenceTypes: AbsenceTypeOption[];
    recentAbsenceTypes: AbsenceType[];
    workdaySeconds: number;
    holidays: string[];
    calendarHolidays: CalendarHoliday[];
    projects: ProjectOption[];
    /** The organization's tag names. */
    tags: string[];
    recentTags: string[];
    member: { id: number; name: string };
    members: TimeEntryMemberOption[];
    /** Recently used project ids per member id (owners and admins). */
    recentProjects: Record<string, string[]>;
    canCopyPreviousPeriod: boolean;
    previousPeriodEntries?: TimeEntry[];
};

type CalendarPreview = Pick<
    Props,
    | 'date'
    | 'entries'
    | 'absences'
    | 'colleaguesOff'
    | 'calendarHolidays'
    | 'expectedWeekSeconds'
>;

export default function TimeIndex({
    view,
    date,
    today,
    weekStart,
    weekStartsOn,
    expectedWeekSeconds,
    timezone,
    entries,
    absences,
    colleaguesOff,
    absenceTypes,
    recentAbsenceTypes,
    workdaySeconds,
    holidays,
    calendarHolidays,
    projects,
    tags,
    recentTags,
    member,
    members,
    recentProjects,
    canCopyPreviousPeriod,
    previousPeriodEntries,
}: Props) {
    const { t, numberFormat } = useTranslation();

    const {
        props: {
            auth,
            can,
            currentOrganization,
            timer,
            timerEnabled,
            _inertiaui_modal,
        },
        url: pageUrl,
    } = usePage();
    const url = _inertiaui_modal?.baseUrl ?? pageUrl;
    const isMobile = useMediaQuery('(width < 768px)');
    const startOrganization =
        timerEnabled && !timer && member.id === auth.user.id
            ? currentOrganization?.slug
            : undefined;
    const onStartTimer = startOrganization
        ? () => startTimer(startOrganization)
        : undefined;
    // The viewer's running timer, when it runs in this organization and their own time is shown.
    const timerHere =
        timer &&
        timer.organization.slug === currentOrganization?.slug &&
        member.id === auth.user.id
            ? timer
            : null;
    const timerDraft = (stop: boolean): TimeEntryDraft | null =>
        timer && {
            timer: true,
            stopTimer: stop,
            userId: auth.user.id,
            projectId: timer.project ? String(timer.project.id) : '',
            description: timer.description ?? '',
            tags: timer.tags,
            date: timer.start.slice(0, 10),
            start: timeOf(timer.start),
            // Stopping after a long run asks to check the end, starting from now. Otherwise the
            // end stays empty, which stops the timer when the form is sent.
            end:
                stop && timer.isLong
                    ? Temporal.Now.plainTimeISO(timezone)
                          .toString({ smallestUnit: 'minute' })
                          .slice(0, 5)
                    : '',
            isBillable: timer.isBillable,
        };
    const plusDurationKey = plusDurationStorageKey(
        auth.user.id,
        currentOrganization?.id,
    );
    const isList = view === 'list';
    const periodKey = `${view}-${weekStart}-${view === 'day' ? date : ''}`;
    const periodUrl = new URL(url, 'http://localhost');
    const needsMobileDay =
        isMobile && view === 'week' && !periodUrl.searchParams.has('view');
    const pageTitle = t(isList ? 'List' : 'Calendar');

    const [draft, setDraft] = useState<TimeEntryDraft | null>(null);
    const [isCopyOpen, setCopyOpen] = useState(false);
    const [absenceDraft, setAbsenceDraft] = useState<AbsenceDraft | null>(null);
    const [previews, setPreviews] = useState<{
        from: string;
        periods: Partial<Record<-1 | 1, CalendarPreview>>;
    } | null>(null);
    const newAbsence = (startsOn: string, endsOn = startsOn) =>
        setAbsenceDraft({
            userId: member.id,
            type: absenceTypes[0]?.value ?? '',
            startsOn,
            endsOn,
            hoursPerDay: '',
            note: '',
        });

    const dates = weekDates(weekStart);
    const showsToday = view === 'day' ? date === today : dates.includes(today);
    const reportDate =
        (isMobile && view === 'day') || !dates.includes(today) ? date : today;
    const openReport = (mode: TimeReportMode, day = reportDate) =>
        setDraft(
            newPlusDraft(
                newDraft(day, entries, member.id),
                mode,
                timezone,
                plusDurationKey,
            ),
        );

    const queryOptions = { enabled: !needsMobileDay };
    // A report link can choose a mode, and the command palette may preselect a project.
    useOpenFromQuery(
        'new',
        (params) => {
            const mode = params.get('new');
            if (mode === 'time' || mode === 'absence') {
                openReport(mode);
                return;
            }

            const project = projects.find(
                (option) => option.value === params.get('project'),
            );
            const base = newDraft(reportDate, entries, member.id);

            setDraft(
                project
                    ? {
                          ...base,
                          projectId: project.value,
                          isBillable: project.isBillable,
                      }
                    : base,
            );
        },
        { ...queryOptions, alsoRemove: ['project'] },
    );
    useOpenFromQuery('copy', () => setCopyOpen(true), queryOptions);
    // Opened from the running timer ("?timer=edit" or "?timer=stop").
    useOpenFromQuery(
        'timer',
        (params) => setDraft(timerDraft(params.get('timer') === 'stop')),
        queryOptions,
    );
    useOpenFromQuery('absence', () => newAbsence(reportDate), queryOptions);

    useEffect(() => {
        if (!needsMobileDay || _inertiaui_modal) {
            return;
        }

        const next = new URL(url, window.location.origin);
        next.searchParams.set('view', 'day');
        // The server has to rebuild the period data for the new view.
        router.get(
            next,
            {},
            {
                replace: true,
                preserveState: true,
                preserveScroll: true,
                showProgress: false,
            },
        );
    }, [_inertiaui_modal, needsMobileDay, url]);

    const calendarGrid = useRef<HTMLDivElement>(null);
    const didSetMobileScroll = useRef(false);
    useLayoutEffect(() => {
        if (isList) {
            didSetMobileScroll.current = false;
        }

        if (
            !isMobile ||
            isList ||
            needsMobileDay ||
            didSetMobileScroll.current
        ) {
            return;
        }

        const grid = calendarGrid.current;
        const scrollRegion = grid?.closest<HTMLElement>('[scroll-region]');
        if (!grid || !scrollRegion) {
            return;
        }

        const interaction = new AbortController();
        const stop = () => {
            resizeObserver.disconnect();
            markerObserver.disconnect();
            interaction.abort();
        };
        const keepScrollPosition = () => {
            didSetMobileScroll.current = true;
            stop();
        };
        const positionScroll = () => {
            if (scrollRegion.scrollTop === 0) {
                const anchor = grid.querySelector<HTMLElement>(
                    showsToday
                        ? '.time-calendar-now'
                        : '.time-calendar-morning',
                );
                if (
                    !anchor ||
                    (showsToday && !anchor.style.top) ||
                    scrollRegion.clientHeight === 0 ||
                    scrollRegion.scrollHeight <= scrollRegion.clientHeight
                ) {
                    return;
                }

                const { top, height } = anchor.getBoundingClientRect();
                const absenceHeight =
                    grid
                        .querySelector('.time-calendar-absence-header')
                        ?.parentElement?.getBoundingClientRect().height ?? 0;
                const offset = showsToday
                    ? (scrollRegion.clientHeight + absenceHeight - height) / 2
                    : 12 + absenceHeight;
                scrollRegion.scrollTop =
                    top - scrollRegion.getBoundingClientRect().top - offset;
            }

            keepScrollPosition();
        };

        let measured = false;
        const resizeObserver = new ResizeObserver(() => {
            // Inertia's scroll restoration runs in requestAnimationFrame. Resize
            // observers run after that and can set the anchor before the same paint.
            measured = true;
            positionScroll();
        });
        const markerObserver = new MutationObserver(() => {
            if (measured) {
                positionScroll();
            }
        });
        // An initial anchor can arrive after the user has already started panning.
        const observe = {
            capture: true,
            passive: true,
            signal: interaction.signal,
        };
        scrollRegion.addEventListener(
            'touchstart',
            keepScrollPosition,
            observe,
        );
        scrollRegion.addEventListener('wheel', keepScrollPosition, observe);
        resizeObserver.observe(scrollRegion);
        const body = grid.querySelector('.time-calendar-body');
        if (body) {
            resizeObserver.observe(body);
        }
        if (showsToday) {
            // FullCalendar can position the line after the grid has stopped resizing.
            markerObserver.observe(body ?? grid, {
                subtree: true,
                childList: true,
                attributes: true,
                attributeFilter: ['style'],
            });
        }

        return stop;
    }, [isList, isMobile, needsMobileDay, showsToday, view]);

    const weekTotal = entries.reduce(
        (sum, entry) => sum + entry.durationSeconds,
        0,
    );
    const dayTotal = entries
        .filter((entry) => entry.date === date)
        .reduce((sum, entry) => sum + entry.durationSeconds, 0);
    const copyInToolbar = isList && !isMobile;
    const copyPeriodButton = canCopyPreviousPeriod && (
        <Tooltip delay={350} closeDelay={0}>
            <Tooltip.Trigger role="presentation" tabIndex={-1} className="flex">
                <Button
                    isIconOnly
                    variant="tertiary"
                    size={copyInToolbar ? 'md' : 'lg'}
                    className={cn(
                        !copyInToolbar &&
                            'shadow-lg max-md:size-11 max-md:rounded-full max-md:border max-md:border-accent/20 max-md:bg-[color-mix(in_oklab,var(--accent)_8%,var(--surface))] max-md:text-accent max-md:[&_svg]:size-4',
                    )}
                    onPress={() => setCopyOpen(true)}
                    aria-label={t(
                        view === 'day'
                            ? 'Copy previous day'
                            : 'Copy previous week',
                    )}
                    data-test="copy-week-button"
                >
                    <Copy aria-hidden="true" />
                </Button>
            </Tooltip.Trigger>
            <Tooltip.Content
                placement={copyInToolbar ? 'bottom' : 'left'}
                showArrow
            >
                <Tooltip.Arrow />
                {t(
                    view === 'day'
                        ? 'Copy entries from the previous day'
                        : 'Copy entries from the previous week',
                )}
            </Tooltip.Content>
        </Tooltip>
    );

    const pageData = (changes: {
        date?: string;
        view?: View;
        user?: number;
    }) => {
        const nextView = changes.view ?? view;
        const route = nextView === 'list' ? list : index;

        return {
            href: route.url(),
            data: {
                date: changes.date ?? date,
                ...(nextView === 'day' || (nextView === 'week' && isMobile)
                    ? { view: nextView }
                    : {}),
                user: changes.user ?? member.id,
            },
        };
    };
    const visit = (
        changes: Parameters<typeof pageData>[0],
        {
            onFinish,
            preserveScroll,
        }: { onFinish?: () => void; preserveScroll?: boolean } = {},
    ) => {
        const { href, data } = pageData(changes);

        router.get(href, data, {
            preserveScroll:
                preserveScroll ??
                (!isMobile ||
                    !changes.view ||
                    (changes.view === 'list') === isList),
            preserveState: true,
            replace: true,
            showProgress: !onFinish,
            onFinish,
        });
    };

    const step = view === 'day' ? 1 : 7;
    const adjacentDate = (direction: -1 | 1) => addDays(date, step * direction);
    const swipeToPeriod = (direction: -1 | 1, onFinish: () => void) =>
        visit({ date: adjacentDate(direction) }, { onFinish });

    function prefetchPeriod(direction: -1 | 1) {
        const nextDate = adjacentDate(direction);
        const { href, data } = pageData({ date: nextDate });

        router.prefetch(
            href,
            {
                data,
                onPrefetched: isList
                    ? undefined
                    : (response) => {
                          const { props } = JSON.parse(response.data) as {
                              props: CalendarPreview;
                          };
                          if (props.date === nextDate) {
                              const {
                                  date,
                                  entries,
                                  absences,
                                  colleaguesOff,
                                  calendarHolidays,
                                  expectedWeekSeconds,
                              } = props;
                              setPreviews((previous) => ({
                                  from: url,
                                  periods: {
                                      ...(previous?.from === url &&
                                          previous.periods),
                                      [direction]: {
                                          date,
                                          entries,
                                          absences,
                                          colleaguesOff,
                                          calendarHolidays,
                                          expectedWeekSeconds,
                                      },
                                  },
                              }));
                          }
                      },
            },
            // Start the request while the finger is down and reuse it on release.
            { cacheFor: '5s' },
        );
    }

    const move = (
        entry: TimeEntry,
        start: string,
        end: string,
        revert: () => void,
    ) =>
        router.patch(
            reschedule.url({ timeEntry: entry.id }),
            { start, end },
            {
                preserveScroll: true,
                preserveState: true,
                onError: () => revert(),
            },
        );

    const copy = (entry: TimeEntry, start: string, end: string) =>
        router.post(
            store.url(),
            {
                user_id: entry.userId,
                project_id: entry.project.id,
                description: entry.description,
                tags: entry.tags,
                is_billable: entry.isBillable,
                date: start.slice(0, 10),
                start: timeOf(start),
                end: timeOf(end),
            },
            {
                preserveScroll: true,
                onError: (errors) =>
                    toast.danger(
                        Object.values(errors)[0] ?? t('Something went wrong'),
                    ),
            },
        );

    const mobileAvatar = isMobile;
    const memberPicker = (mobileAvatar
        ? can?.canManageTeamTime && members.length > 0
        : members.length > 1) && (
        <SelectField
            name="user"
            label={<span className="sr-only">{t('Member')}</span>}
            value={String(member.id)}
            onChange={(value) => visit({ user: Number(value) })}
            options={members}
            renderOption={({ label, avatar }) => (
                <span className="flex min-w-0 items-center gap-3 font-medium in-data-[slot=select-value]:gap-2">
                    <Avatar
                        size="sm"
                        variant="soft"
                        color="accent"
                        className={cn(
                            'size-9 rounded-full in-data-[slot=select-value]:size-6',
                            mobileAvatar &&
                                'in-data-[slot=select-value]:size-[38px] in-data-[slot=select-value]:text-base',
                        )}
                        aria-hidden="true"
                    >
                        {avatar && (
                            <Avatar.Image
                                src={avatar}
                                alt=""
                                className="object-cover"
                            />
                        )}
                        <PersonAvatarFallback name={label} />
                    </Avatar>
                    <span
                        className={cn(
                            'truncate',
                            mobileAvatar &&
                                'in-data-[slot=select-value]:sr-only',
                        )}
                    >
                        {label}
                    </span>
                </span>
            )}
            className={cn(
                'w-fit max-w-full min-w-0 gap-0',
                mobileAvatar && 'order-last shrink-0',
            )}
            triggerClassName={cn(
                'h-9 items-center rounded-full bg-surface py-0 ps-[calc(--spacing(1.5)-var(--border-width-field))] pe-3 shadow-none',
                mobileAvatar &&
                    'size-10 justify-center border-0 bg-transparent p-0',
            )}
            triggerAriaLabel={mobileAvatar ? t('Member') : undefined}
            hideIndicator
            data-test="member-select"
        />
    );
    // Keyboard: N reports time, arrows step the period, I goes to today, L/V/D switch the view.
    // Quick presses step from where the previous one went, before its page has loaded.
    const stepTarget = useRef<{ from: string; to: string } | null>(null);
    const stepBy = (days: number) => {
        const from =
            stepTarget.current?.from === date ? stepTarget.current.to : date;
        const to = addDays(from, days);
        stepTarget.current = { from: date, to };
        visit({ date: to });
    };
    useShortcut('new', () => openReport('time'));
    useShortcut('previous', () => stepBy(-step));
    useShortcut('next', () => stepBy(step));
    useShortcut('today', () => visit({ date: today }));
    useShortcut('view-list', () => visit({ view: 'list' }));
    useShortcut('view-week', () => visit({ view: 'week' }));
    useShortcut('view-day', () => visit({ view: 'day' }));

    const periodPicker = (
        <CalendarPicker
            view={view}
            date={date}
            weekStart={weekStart}
            weekStartsOn={weekStartsOn}
            today={today}
            timezone={timezone}
            hasMemberPicker={Boolean(memberPicker)}
            onChange={(date) => visit({ date })}
            onViewChange={(view) => visit({ view })}
        />
    );

    const calendarProps: Omit<ComponentProps<typeof TimeCalendar>, 'view'> = {
        date,
        weekStartsOn,
        expectedWeekSeconds,
        reportedWeekSeconds: weekTotal,
        timezone,
        entries,
        holidays: calendarHolidays,
        absences,
        colleaguesOff,
        floatingAction: copyPeriodButton,
        hasSelectionDraft: draft?.openedFrom === 'calendar',
        onReportDay: openReport,
        onSelectDays: newAbsence,
        onEditAbsence: (absence) =>
            setAbsenceDraft(draftFromAbsence(absence, numberFormat)),
        timer: timerHere,
        onEditTimer: () => setDraft(timerDraft(false)),
        onSelect: (start, end) =>
            setDraft({
                ...newDraft(start.slice(0, 10), entries, member.id),
                start: timeOf(start),
                end: timeOf(end),
                openedFrom: 'calendar',
            }),
        onEdit: (entry) => setDraft(draftFromEntry(entry)),
        onChange: move,
        onCopy: copy,
    };

    return (
        <>
            <Head title={pageTitle} />

            <div
                className={cn(
                    'grid grid-cols-1 md:gap-3',
                    isList && 'max-md:min-h-full',
                )}
            >
                <MobilePageHeader className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 max-md:gap-1.5">
                    <Heading
                        className="items-center justify-start gap-x-3 gap-y-1 max-md:shrink-0 max-md:flex-col max-md:items-start max-md:gap-0 max-md:[&_h1]:text-[19px]/[24px]"
                        title={pageTitle}
                        actions={
                            <p
                                className={cn(
                                    'flex items-baseline gap-1.5 text-xs tabular-nums',
                                    isList
                                        ? 'max-md:text-[13.5px]/[17px]'
                                        : 'max-md:text-[12.5px]/[17px]',
                                )}
                                data-test="week-total"
                            >
                                <span
                                    className={cn(
                                        'font-medium text-muted',
                                        view === 'day' && 'max-md:font-normal',
                                    )}
                                >
                                    {view === 'day'
                                        ? t('Day total')
                                        : t('Week total')}
                                </span>
                                <span
                                    className={cn(
                                        'font-semibold',
                                        view === 'day' && 'max-md:font-medium',
                                    )}
                                >
                                    {formatDuration(
                                        view === 'day' ? dayTotal : weekTotal,
                                    )}
                                </span>
                            </p>
                        }
                    />

                    <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2.5 max-md:flex-nowrap max-md:gap-1.5 md:ms-auto">
                        {copyInToolbar && copyPeriodButton}
                        {memberPicker}
                        {periodPicker}
                        <TimeActionsMenu
                            className="hidden md:inline-flex"
                            placement="bottom end"
                            onStartTimer={onStartTimer}
                            onReport={openReport}
                            testId="new-time-button"
                        />
                    </div>
                </MobilePageHeader>

                <div
                    ref={calendarGrid}
                    className={
                        isList ? 'mx-auto w-full md:max-w-[76rem]' : undefined
                    }
                >
                    {view === 'list' ? (
                        <TimeEntryList
                            key={periodKey}
                            dates={dates}
                            today={today}
                            entries={entries}
                            absences={absences}
                            colleaguesOff={colleaguesOff}
                            holidays={calendarHolidays}
                            isMobile={isMobile}
                            onSwipe={swipeToPeriod}
                            onSwipeIntent={prefetchPeriod}
                            onPreviousWeek={() =>
                                visit(
                                    { date: adjacentDate(-1) },
                                    {
                                        preserveScroll: false,
                                    },
                                )
                            }
                            onEdit={(entry) => setDraft(draftFromEntry(entry))}
                            onEditAbsence={(absence) =>
                                setAbsenceDraft(
                                    draftFromAbsence(absence, numberFormat),
                                )
                            }
                            onAdd={(day) =>
                                setDraft(newDraft(day, entries, member.id))
                            }
                        />
                    ) : isMobile ? (
                        <CalendarSwipe
                            key={periodKey}
                            lockBrowserScroll={view === 'day'}
                            onSwipeIntent={prefetchPeriod}
                            onSwipe={swipeToPeriod}
                            renderAdjacent={(direction) => {
                                const nextDate = adjacentDate(direction);
                                const preview =
                                    previews?.from === url
                                        ? previews.periods[direction]
                                        : undefined;
                                const adjacent =
                                    preview?.date === nextDate
                                        ? preview
                                        : undefined;

                                return (
                                    <TimeCalendar
                                        {...calendarProps}
                                        view={view}
                                        date={nextDate}
                                        expectedWeekSeconds={
                                            adjacent?.expectedWeekSeconds ??
                                            null
                                        }
                                        entries={adjacent?.entries ?? entries}
                                        absences={
                                            adjacent?.absences ?? absences
                                        }
                                        colleaguesOff={
                                            adjacent?.colleaguesOff ??
                                            colleaguesOff
                                        }
                                        holidays={
                                            adjacent?.calendarHolidays ?? []
                                        }
                                        floatingAction={undefined}
                                        isPreview
                                    />
                                );
                            }}
                        >
                            <TimeCalendar {...calendarProps} view={view} />
                        </CalendarSwipe>
                    ) : (
                        <TimeCalendar
                            key={periodKey}
                            {...calendarProps}
                            view={view}
                        />
                    )}
                </div>
            </div>

            {/* Floating time-report button on mobile. */}
            <div
                className={cn(
                    'fixed right-4 z-30 flex flex-col items-center gap-3 md:hidden',
                    timer &&
                        'bottom-[calc(var(--mobile-tab-bar-height)+4.1875rem)]',
                    !timer &&
                        'bottom-[calc(var(--mobile-tab-bar-height)+1rem)]',
                )}
            >
                {!copyInToolbar && copyPeriodButton}
                <HapticTap<HTMLButtonElement> enabled={!isList} round>
                    {(ref) => (
                        <Button
                            ref={ref}
                            isIconOnly
                            aria-label={t('Report time')}
                            className="size-12 rounded-full shadow-lg"
                            onPress={() => openReport('time')}
                            data-test="new-time-fab"
                        >
                            <Plus aria-hidden="true" className="size-6" />
                        </Button>
                    )}
                </HapticTap>
            </div>

            <TimeEntryForm
                draft={draft}
                onClose={() => setDraft(null)}
                projects={projects}
                tags={tags}
                recentTags={recentTags}
                members={members}
                recentProjects={recentProjects}
                onCreate={
                    draft?.openedFrom === 'plus'
                        ? (seconds) =>
                              savePlusDurationMinutes(
                                  plusDurationKey,
                                  Math.round(seconds / 60),
                              )
                        : undefined
                }
                absence={{
                    absenceTypes,
                    recentAbsenceTypes,
                    holidays,
                    workdaySeconds,
                }}
                onDuplicate={(values) => {
                    const base = newDraft(today, entries, member.id);
                    const seconds = values.end
                        ? secondsBetween(values.start, values.end)
                        : 0;

                    setDraft({
                        ...base,
                        projectId: values.projectId,
                        description: values.description,
                        isBillable: values.isBillable,
                        end: seconds
                            ? minutesToTime(
                                  timeToMinutes(base.start) + seconds / 60,
                              )
                            : '',
                    });
                }}
            />

            <AbsenceDialog
                draft={absenceDraft}
                onClose={() => setAbsenceDraft(null)}
                absenceTypes={absenceTypes}
                recentAbsenceTypes={recentAbsenceTypes}
                holidays={holidays}
                workdaySeconds={workdaySeconds}
            />

            <CopyPeriodDialog
                isOpen={isCopyOpen}
                onOpenChange={setCopyOpen}
                targetDay={view === 'day' ? date : undefined}
                entries={previousPeriodEntries}
            />
        </>
    );
}

TimeIndex.layout = { width: 'wide', compact: true };
