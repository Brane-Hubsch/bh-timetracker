import {
    CalendarDays,
    ChartColumnBig,
    FileDown,
    Gauge,
    TreePalm,
    ShieldCheck,
    Smartphone,
    Timer,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTicker } from '@/components/welcome/week-preview';
import { useTranslation } from '@/lib/i18n';
import { formatClock } from '@/lib/time';
import { cn } from '@/lib/utils';

/**
 * What the app does, as a bento grid of cards that each show a small piece of the real thing.
 */
export function FeatureGrid() {
    const { t } = useTranslation();

    return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <FeatureCard
                className="lg:col-span-4"
                icon={CalendarDays}
                title={t('A calendar you can actually drag in')}
                description={t(
                    'Drag across an empty slot to report time, move entries around and stretch them from the edge. Copy last week in one go when the weeks look alike.',
                )}
            >
                <DragDemo />
            </FeatureCard>

            <FeatureCard
                className="lg:col-span-2"
                icon={Timer}
                title={t('Or just press T')}
                description={t(
                    'Start a timer when you begin and stop it when you are done. It follows you on every page and becomes an entry when you stop.',
                )}
            >
                <TimerDemo />
            </FeatureCard>

            <FeatureCard
                className="lg:col-span-2"
                icon={ChartColumnBig}
                title={t('Reports that answer the question')}
                description={t(
                    'Group by client, project, member or day. Filters live in the address, so a report can be bookmarked.',
                )}
            >
                <ChartDemo />
            </FeatureCard>

            <FeatureCard
                className="lg:col-span-2"
                icon={Gauge}
                title={t('Know before the estimate runs out')}
                description={t(
                    'Every project shows hours against the estimate and the pace, so nobody is surprised at the end of the month.',
                )}
            >
                <EstimateDemo />
            </FeatureCard>

            <FeatureCard
                className="lg:col-span-2"
                icon={FileDown}
                title={t('Export in one click')}
                description={t(
                    'Take any report out as PDF, Excel or CSV, with the same filters you are looking at.',
                )}
            >
                <div className="flex flex-wrap gap-2">
                    {['PDF', 'Excel', 'CSV'].map((format, index) => (
                        <span
                            key={format}
                            className="rounded-xl border border-border bg-background px-4 py-2 font-mono text-sm font-semibold motion-safe:animate-welcome-float"
                            style={{ animationDelay: `${index * -1.5}s` }}
                        >
                            .
                            {format.toLowerCase() === 'excel'
                                ? 'xlsx'
                                : format.toLowerCase()}
                        </span>
                    ))}
                </div>
            </FeatureCard>

            <FeatureCard
                className="lg:col-span-3"
                icon={TreePalm}
                title={t('Vacation and sick child days, kept apart')}
                description={t(
                    'Register vacation, care of a sick child, sick leave, parental leave and other absence as whole days or hours per day. Weekends and holidays never count, and project time stays untouched.',
                )}
            >
                <div className="flex flex-wrap gap-2">
                    {[
                        ['🏖️', t('Vacation')],
                        ['🤒', t('Care of sick child')],
                        ['🤧', t('Sick')],
                        ['👶', t('Parental leave')],
                        ['🧳', t('Leave of absence')],
                    ].map(([emoji, label]) => (
                        <span
                            key={label}
                            className="inline-flex items-center gap-1.5 rounded-full bg-background px-3 py-1.5 text-sm"
                        >
                            <span aria-hidden="true">{emoji}</span>
                            {label}
                        </span>
                    ))}
                </div>
            </FeatureCard>

            <FeatureCard
                className="lg:col-span-3"
                icon={ShieldCheck}
                title={t('Everyone sees what they should')}
                description={t(
                    'Owners and admins manage clients, projects and the team and see rates and amounts. Members report their own time and never see what anyone costs.',
                )}
            >
                <RolesDemo />
            </FeatureCard>

            <FeatureCard
                className="sm:col-span-2 lg:col-span-6"
                icon={Smartphone}
                title={t('Report from your pocket')}
                description={t(
                    'Built mobile first for reporting: add it to your home screen, swipe between days and weeks and long-press the calendar to create an entry. Reports and administration get the big screen.',
                )}
            />
        </div>
    );
}

function FeatureCard({
    icon: Icon,
    title,
    description,
    className,
    children,
}: {
    icon: LucideIcon;
    title: string;
    description: string;
    className?: string;
    children?: ReactNode;
}) {
    return (
        <article
            className={cn(
                'group flex flex-col gap-5 rounded-3xl border border-border bg-surface p-6 shadow-surface transition-colors hover:border-accent/40',
                className,
            )}
        >
            <span className="flex size-10 items-center justify-center rounded-xl bg-accent-soft text-accent-soft-foreground transition-transform motion-safe:group-hover:-rotate-6">
                <Icon className="size-5" aria-hidden="true" />
            </span>
            <div className="space-y-2">
                <h3 className="text-lg font-semibold tracking-tight">
                    {title}
                </h3>
                <p className="text-sm text-pretty text-muted">{description}</p>
            </div>
            {children && <div className="mt-auto pt-2">{children}</div>}
        </article>
    );
}

function DragDemo() {
    const { t } = useTranslation();

    return (
        <div
            aria-hidden="true"
            className="relative h-28 overflow-hidden rounded-2xl bg-background bg-[repeating-linear-gradient(to_right,transparent,transparent_calc(20%-1px),var(--separator)_calc(20%-1px),var(--separator)_20%)]"
        >
            <div className="absolute top-3 left-[1%] h-12 w-[18%] rounded-lg border-l-[3px] border-[#7c3aed] bg-[#7c3aed]/15" />
            <div className="absolute top-16 left-[21%] h-9 w-[18%] rounded-lg border-l-[3px] border-[#f97316] bg-[#f97316]/15" />
            <div className="absolute top-5 left-[61%] h-14 w-[18%] rounded-lg border-l-[3px] border-[#10b981] bg-[#10b981]/15" />
            <div className="absolute top-4 left-[41%] w-[18%] origin-top rounded-lg border-2 border-dashed border-accent bg-accent/10 px-2 py-1 motion-safe:animate-welcome-drag">
                <p className="truncate text-[11px] font-semibold text-accent">
                    {t('Report time')}
                </p>
            </div>
            <svg
                viewBox="0 0 24 24"
                className="absolute top-4 left-[52%] size-5 text-foreground drop-shadow motion-safe:animate-welcome-cursor"
            >
                <path
                    fill="currentColor"
                    stroke="var(--background)"
                    strokeWidth="1.5"
                    d="M4 2.5 19 12l-6.5 1.5L9.5 20z"
                />
            </svg>
        </div>
    );
}

function TimerDemo() {
    const { t } = useTranslation();
    const seconds = useTicker(1 * 3600 + 23 * 60 + 5);

    return (
        <div
            aria-hidden="true"
            className="flex items-center justify-between gap-3 rounded-2xl bg-foreground px-4 py-3 text-background"
        >
            <div className="min-w-0">
                <p className="font-mono text-xl font-semibold tabular-nums">
                    ▶ {formatClock(seconds)}
                </p>
                <p className="truncate text-xs opacity-70">
                    {t('Brand refresh')} · Norrsken
                </p>
            </div>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-background text-foreground">
                <span className="size-3 rounded-[3px] bg-current" />
            </span>
        </div>
    );
}

function ChartDemo() {
    const bars = [62, 80, 45, 92, 70, 30, 12];

    return (
        <div aria-hidden="true" className="flex h-24 items-end gap-2">
            {bars.map((height, index) => (
                <span
                    key={index}
                    className="flex-1 origin-bottom rounded-t-md bg-accent motion-safe:animate-welcome-grow-y"
                    style={{
                        height: `${height}%`,
                        opacity: index > 4 ? 0.35 : 1,
                        animationDelay: `${index * 80}ms`,
                    }}
                />
            ))}
        </div>
    );
}

function EstimateDemo() {
    const { t } = useTranslation();

    return (
        <div aria-hidden="true" className="space-y-2">
            <div className="flex justify-between text-sm">
                <span className="font-medium">{t('Acme web shop')}</span>
                <span className="text-muted tabular-nums">98 / 120 h</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-background">
                <div className="h-full w-[82%] origin-left rounded-full bg-linear-to-r from-accent to-warning motion-safe:animate-welcome-grow-x" />
            </div>
            <p className="text-xs text-muted">{t('82 % used, on pace')}</p>
        </div>
    );
}

function RolesDemo() {
    const { t } = useTranslation();
    const roles = [
        {
            role: t('Owner'),
            sees: '1 250 kr/h',
            tone: 'bg-accent text-accent-foreground',
        },
        {
            role: t('Admin'),
            sees: '1 250 kr/h',
            tone: 'bg-accent-soft text-accent-soft-foreground',
        },
        { role: t('Member'), sees: '•••', tone: 'bg-background' },
    ];

    return (
        <div aria-hidden="true" className="grid grid-cols-3 gap-2">
            {roles.map(({ role, sees, tone }) => (
                <div key={role} className={cn('rounded-2xl px-3 py-3', tone)}>
                    <p className="text-xs font-semibold">{role}</p>
                    <p className="mt-1 font-mono text-xs tabular-nums sm:text-sm">
                        {sees}
                    </p>
                </div>
            ))}
        </div>
    );
}
