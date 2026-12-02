import { useEffect, useState } from 'react';
import { useTranslation } from '@/lib/i18n';
import { formatClock } from '@/lib/time';
import { cn } from '@/lib/utils';

type PreviewEntry = {
    day: number;
    /** Hours after the first visible hour (08:00). */
    start: number;
    length: number;
    project: string;
    client: string;
    color: string;
};

const FIRST_HOUR = 8;
const HOURS = 9;

/** The timer in the preview starts as if it had been running for a while. */
const TIMER_START_SECONDS = 42 * 60 + 17;

/**
 * A decorative week in the calendar with time entries, a running timer and an AI assistant at
 * work. Everything here is sample data; screen readers get the hero text instead.
 */
export function WeekPreview() {
    const { t } = useTranslation();
    const seconds = useTicker(TIMER_START_SECONDS);

    const days = [t('Mon'), t('Tue'), t('Wed'), t('Thu'), t('Fri')];
    const entries: PreviewEntry[] = [
        {
            day: 0,
            start: 0.5,
            length: 3,
            project: t('Acme web shop'),
            client: 'Acme',
            color: '#7c3aed',
        },
        {
            day: 0,
            start: 4.5,
            length: 2.5,
            project: t('Brand refresh'),
            client: 'Norrsken',
            color: '#f97316',
        },
        {
            day: 1,
            start: 1,
            length: 2,
            project: t('Internal'),
            client: 'BH',
            color: '#0ea5e9',
        },
        {
            day: 1,
            start: 3.5,
            length: 4,
            project: t('Acme web shop'),
            client: 'Acme',
            color: '#7c3aed',
        },
        {
            day: 2,
            start: 0,
            length: 1.5,
            project: t('Support'),
            client: 'Bageriet',
            color: '#10b981',
        },
        {
            day: 2,
            start: 2,
            length: 3.5,
            project: t('Brand refresh'),
            client: 'Norrsken',
            color: '#f97316',
        },
        {
            day: 3,
            start: 1.5,
            length: 5,
            project: t('Acme web shop'),
            client: 'Acme',
            color: '#7c3aed',
        },
    ];
    const timerHours = Math.min(seconds / 3600, 3);

    return (
        <div aria-hidden="true" className="relative mx-auto w-full max-w-xl">
            <div className="relative overflow-hidden rounded-3xl border border-border bg-surface p-4 shadow-2xl shadow-accent/10 sm:p-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                    <div>
                        <p className="text-sm font-semibold">
                            {t('Week :number', { number: 49 })}
                        </p>
                        <p className="text-xs text-muted">
                            {t(':hours h this week', { hours: '31,5' })}
                        </p>
                    </div>
                    <span className="flex size-8 items-center justify-center rounded-full bg-accent text-lg leading-none font-medium text-accent-foreground">
                        +
                    </span>
                </div>

                <div className="grid grid-cols-[2rem_repeat(5,minmax(0,1fr))] gap-x-1.5">
                    <span />
                    {days.map((day, index) => (
                        <span
                            key={day}
                            className={cn(
                                'pb-2 text-center text-[11px] font-medium text-muted',
                                index === 4 && 'text-accent',
                            )}
                        >
                            {day}
                        </span>
                    ))}

                    <div
                        className="relative"
                        style={{ height: `${HOURS * 2.25}rem` }}
                    >
                        {Array.from({ length: HOURS }, (_, hour) => (
                            <span
                                key={hour}
                                className="absolute right-1 -translate-y-1/2 text-[10px] text-muted tabular-nums"
                                style={{ top: `${(hour / HOURS) * 100}%` }}
                            >
                                {hour === 0
                                    ? ''
                                    : String(FIRST_HOUR + hour).padStart(
                                          2,
                                          '0',
                                      )}
                            </span>
                        ))}
                    </div>

                    {days.map((day, dayIndex) => (
                        <div
                            key={day}
                            className={cn(
                                'relative rounded-lg bg-[repeating-linear-gradient(to_bottom,transparent,transparent_calc(2.25rem-1px),var(--separator)_calc(2.25rem-1px),var(--separator)_2.25rem)]',
                                dayIndex === 4 && 'bg-accent/5',
                            )}
                        >
                            {entries
                                .filter((entry) => entry.day === dayIndex)
                                .map((entry, index) => (
                                    <div
                                        key={index}
                                        className="absolute inset-x-0.5 overflow-hidden rounded-md px-1.5 py-1 motion-safe:animate-welcome-pop"
                                        style={{
                                            top: `${(entry.start / HOURS) * 100}%`,
                                            height: `${(entry.length / HOURS) * 100}%`,
                                            backgroundColor: `color-mix(in srgb, ${entry.color} 16%, var(--surface))`,
                                            borderLeft: `3px solid ${entry.color}`,
                                            animationDelay: `${150 + (dayIndex * 2 + index) * 90}ms`,
                                        }}
                                    >
                                        <p className="truncate text-[10px] leading-tight font-semibold">
                                            {entry.project}
                                        </p>
                                        <p className="truncate text-[9px] leading-tight text-muted">
                                            {entry.client}
                                        </p>
                                    </div>
                                ))}

                            {dayIndex === 4 && (
                                <div
                                    className="absolute inset-x-0.5 overflow-hidden rounded-md border-2 border-dashed border-accent bg-accent/10 px-1.5 py-1 transition-[height] duration-1000 ease-linear"
                                    style={{
                                        top: `${(1 / HOURS) * 100}%`,
                                        height: `${(Math.max(timerHours, 0.75) / HOURS) * 100}%`,
                                    }}
                                >
                                    <p className="truncate text-[10px] leading-tight font-semibold text-accent">
                                        {t('Running')}
                                    </p>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            <div className="absolute -bottom-6 -left-2 rounded-2xl border border-border bg-surface px-4 py-3 shadow-xl motion-safe:animate-welcome-float sm:-left-8">
                <div className="flex items-center gap-3">
                    <span className="relative flex size-2.5">
                        <span className="absolute inline-flex size-full rounded-full bg-danger opacity-75 motion-safe:animate-ping" />
                        <span className="relative inline-flex size-2.5 rounded-full bg-danger" />
                    </span>
                    <div>
                        <p className="font-mono text-lg leading-none font-semibold tabular-nums">
                            {formatClock(seconds)}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                            {t('Acme web shop')}
                        </p>
                    </div>
                    <span className="ml-2 flex size-8 items-center justify-center rounded-full bg-foreground text-background">
                        <span className="size-2.5 rounded-[2px] bg-current" />
                    </span>
                </div>
            </div>

            <div className="absolute -top-6 -right-2 max-w-56 rounded-2xl rounded-br-md bg-accent px-4 py-3 text-sm text-accent-foreground shadow-xl [animation-delay:-3s] motion-safe:animate-welcome-float sm:-right-8">
                {t('Add 3 hours on Acme yesterday afternoon.')}
            </div>
        </div>
    );
}

/**
 * Counts seconds up from a starting value, like the running timer in the app.
 */
export function useTicker(startSeconds: number): number {
    const [seconds, setSeconds] = useState(startSeconds);

    useEffect(() => {
        const interval = window.setInterval(
            () => setSeconds((current) => current + 1),
            1000,
        );

        return () => window.clearInterval(interval);
    }, []);

    return seconds;
}
