import { buttonVariants } from '@heroui/react';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    Bot,
    Fingerprint,
    Keyboard,
    Palette,
    Upload,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import { SeasonalEffects } from '@/components/seasonal-effects';
import { AssistantChat } from '@/components/welcome/assistant-chat';
import { DurationPlayground } from '@/components/welcome/duration-playground';
import { FeatureGrid } from '@/components/welcome/feature-grid';
import { WeekPreview } from '@/components/welcome/week-preview';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { login, register } from '@/routes';

type Props = {
    canRegister: boolean;
};

/**
 * The public landing page for signed-out visitors on `/`. It sells what the app already does;
 * every feature shown here exists in the app.
 */
export default function Welcome({ canRegister }: Props) {
    const { t } = useTranslation();
    const { name } = usePage().props;

    return (
        <>
            <Head title={t('Time tracking for teams')}>
                <meta
                    name="description"
                    content={t(
                        'Time tracking for teams: calendar, timer, absence, reports with PDF, Excel and CSV export, and an AI assistant that reports time for you.',
                    )}
                />
            </Head>

            <div className="relative min-h-svh overflow-x-clip bg-background text-foreground">
                <Glow className="-top-40 left-1/2 size-[40rem] -translate-x-1/2 sm:size-[56rem]" />

                <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
                    <Link
                        href="/"
                        className="flex items-center gap-2.5 rounded-lg"
                    >
                        <AppLogoIcon size={32} />
                        <span className="font-semibold tracking-tight">
                            {name}
                        </span>
                    </Link>

                    <nav
                        aria-label={t('Main')}
                        className="flex items-center gap-1 sm:gap-2"
                    >
                        <a
                            href="#features"
                            className={cn(
                                buttonVariants({
                                    variant: 'ghost',
                                    size: 'sm',
                                }),
                                'hidden sm:inline-flex',
                            )}
                        >
                            {t('Features')}
                        </a>
                        <a
                            href="#ai"
                            className={cn(
                                buttonVariants({
                                    variant: 'ghost',
                                    size: 'sm',
                                }),
                                'hidden sm:inline-flex',
                            )}
                        >
                            {t('AI assistant')}
                        </a>
                        <Link
                            href={login()}
                            className={buttonVariants({
                                variant: 'secondary',
                                size: 'sm',
                            })}
                        >
                            {t('Log in')}
                        </Link>
                    </nav>
                </header>

                <main className="relative">
                    <section className="mx-auto grid max-w-7xl items-center gap-16 px-4 pt-10 pb-24 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pt-16 lg:pb-32">
                        <div className="max-w-2xl animate-enter space-y-7">
                            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-sm shadow-surface">
                                <span aria-hidden="true">⏱️</span>
                                {t('Time tracking for teams')}
                            </p>
                            <h1 className="text-5xl font-semibold tracking-tight text-balance sm:text-6xl lg:text-7xl">
                                {t('Where did the time go?')}{' '}
                                <span className="bg-linear-to-r from-accent to-[color-mix(in_oklch,var(--accent),#ec4899_55%)] bg-clip-text text-transparent">
                                    {t('Now you know.')}
                                </span>
                            </h1>
                            <p className="max-w-xl text-lg text-pretty text-muted sm:text-xl">
                                {t(
                                    ':app makes reporting time quick for the whole team: drag in the calendar, start a timer or ask your AI assistant. Then the reports, estimates and exports are ready.',
                                    { app: name },
                                )}
                            </p>
                            <CallsToAction canRegister={canRegister} />
                            <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
                                <Perk>{t('No passwords')}</Perk>
                                <Perk>{t('Works on mobile')}</Perk>
                                <Perk>{t('Swedish holidays included')}</Perk>
                            </p>
                        </div>

                        <div className="px-2 py-6 sm:px-8">
                            <WeekPreview />
                        </div>
                    </section>

                    <section
                        aria-labelledby="ways-heading"
                        className="mx-auto max-w-7xl px-4 pb-24 sm:px-6"
                    >
                        <h2 id="ways-heading" className="sr-only">
                            {t('Three ways to report time')}
                        </h2>
                        <ol className="grid gap-4 md:grid-cols-3">
                            {[
                                {
                                    emoji: '🗓️',
                                    title: t('Drag in the calendar'),
                                    text: t(
                                        'Mark the time in the week view and pick a project. Done.',
                                    ),
                                },
                                {
                                    emoji: '⏯️',
                                    title: t('Start a timer'),
                                    text: t(
                                        'One press when you start, one when you stop. Switching tasks saves the previous one.',
                                    ),
                                },
                                {
                                    emoji: '🤖',
                                    title: t('Ask your AI assistant'),
                                    text: t(
                                        '"Fill in my week from these notes." The assistant asks before it saves.',
                                    ),
                                },
                            ].map((way, index) => (
                                <li
                                    key={way.title}
                                    className="flex gap-4 rounded-3xl p-5 transition-colors hover:bg-surface"
                                >
                                    <span
                                        aria-hidden="true"
                                        className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-surface text-2xl shadow-surface"
                                    >
                                        {way.emoji}
                                    </span>
                                    <div className="space-y-1">
                                        <h3 className="font-semibold">
                                            <span className="text-accent">
                                                {index + 1}.
                                            </span>{' '}
                                            {way.title}
                                        </h3>
                                        <p className="text-sm text-pretty text-muted">
                                            {way.text}
                                        </p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </section>

                    <section
                        id="features"
                        aria-labelledby="features-heading"
                        className="mx-auto max-w-7xl scroll-mt-8 space-y-10 px-4 pb-24 sm:px-6"
                    >
                        <SectionHeading
                            id="features-heading"
                            eyebrow={t('Features')}
                            title={t(
                                'Everything you need. Nothing you have to learn.',
                            )}
                            description={t(
                                'Clients, projects, estimates, absence and reports in one place, designed so that reporting takes seconds.',
                            )}
                        />
                        <FeatureGrid />
                    </section>

                    <section className="mx-auto max-w-7xl px-4 pb-24 sm:px-6">
                        <DurationPlayground />
                    </section>

                    <section
                        id="ai"
                        aria-labelledby="ai-heading"
                        className="scroll-mt-8 px-4 pb-24 sm:px-6"
                    >
                        <div className="relative mx-auto grid max-w-7xl gap-10 overflow-hidden rounded-[2rem] bg-zinc-950 px-6 py-12 text-white ring-1 ring-white/10 sm:px-12 sm:py-16 lg:grid-cols-2 lg:items-center">
                            <Glow className="-right-40 -bottom-40 size-[36rem] opacity-70" />
                            <div className="relative space-y-5">
                                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm">
                                    <Bot
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    {t('AI assistant over MCP')}
                                </span>
                                <h2
                                    id="ai-heading"
                                    className="text-3xl font-semibold tracking-tight text-balance sm:text-5xl"
                                >
                                    {t('Report time by just saying it.')}
                                </h2>
                                <p className="text-pretty text-white/70 sm:text-lg">
                                    {t(
                                        'Connect Claude or another MCP client and let it report time, start timers, register absence and fetch reports. It acts as you, with exactly the same permissions as in the app, and asks before bigger changes.',
                                    )}
                                </p>
                            </div>
                            <div className="relative">
                                <AssistantChat />
                            </div>
                        </div>
                    </section>

                    <section
                        aria-labelledby="details-heading"
                        className="mx-auto max-w-7xl space-y-10 px-4 pb-24 sm:px-6"
                    >
                        <SectionHeading
                            id="details-heading"
                            eyebrow={t('The little things')}
                            title={t(
                                'Small details that make a big difference.',
                            )}
                        />
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <DetailCard
                                icon={Keyboard}
                                title={t('Keyboard shortcuts')}
                                description={t(
                                    'N reports time, T starts the timer, ⌘K finds everything and ? shows the rest.',
                                )}
                            >
                                <div
                                    aria-hidden="true"
                                    className="flex flex-wrap gap-1.5"
                                >
                                    {['N', 'T', '⌘K', '⌘↵', '?'].map((key) => (
                                        <kbd
                                            key={key}
                                            className="min-w-9 rounded-lg border border-b-[3px] border-border bg-background px-2 py-1 text-center font-mono text-sm"
                                        >
                                            {key}
                                        </kbd>
                                    ))}
                                </div>
                            </DetailCard>

                            <DetailCard
                                icon={Palette}
                                title={t('Make it yours')}
                                description={t(
                                    'Light or dark, six themes and your own accent colour. Yes, there is a Terminal theme. And a Barbie theme.',
                                )}
                            >
                                <div
                                    aria-hidden="true"
                                    className="flex -space-x-2"
                                >
                                    {[
                                        '#7c3aed',
                                        '#d6c3a5',
                                        '#64748b',
                                        '#3f3f46',
                                        '#22c55e',
                                        '#ec4899',
                                    ].map((color) => (
                                        <span
                                            key={color}
                                            className="size-9 rounded-full border-2 border-surface transition-transform motion-safe:hover:-translate-y-1"
                                            style={{ backgroundColor: color }}
                                        />
                                    ))}
                                </div>
                            </DetailCard>

                            <DetailCard
                                icon={Fingerprint}
                                title={t('No passwords to forget')}
                                description={t(
                                    'Sign in with a passkey, Google or a link by email. Accounts come from invitations.',
                                )}
                            />

                            <DetailCard
                                icon={Upload}
                                title={t('Bring your history')}
                                description={t(
                                    'Import from Clockify, Harvest, Toggl Track, Fortnox Tid, Tempo Timesheets and QuickBooks Time with a preview before anything is saved.',
                                )}
                            />
                        </div>
                    </section>

                    <section
                        aria-labelledby="cta-heading"
                        className="px-4 pb-16 sm:px-6"
                    >
                        <div className="relative mx-auto max-w-4xl overflow-hidden rounded-[2rem] bg-accent px-6 py-14 text-center text-accent-foreground sm:px-12 sm:py-20">
                            <span
                                aria-hidden="true"
                                className="absolute top-6 left-8 text-4xl motion-safe:animate-welcome-float"
                            >
                                ⏰
                            </span>
                            <span
                                aria-hidden="true"
                                className="absolute right-10 bottom-8 text-4xl [animation-delay:-3s] motion-safe:animate-welcome-float"
                            >
                                🎉
                            </span>
                            <h2
                                id="cta-heading"
                                className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-5xl"
                            >
                                {t('Stop guessing where the time went.')}
                            </h2>
                            <p className="mx-auto mt-4 max-w-xl text-pretty opacity-85 sm:text-lg">
                                {canRegister
                                    ? t(
                                          'Create an account, invite your team and report your first hour in a minute.',
                                      )
                                    : t(
                                          'Got an invitation? Sign in and report your first hour in a minute.',
                                      )}
                            </p>
                            <div className="mt-8 flex flex-wrap justify-center gap-3">
                                {canRegister && (
                                    <Link
                                        href={register()}
                                        className={buttonVariants({
                                            size: 'lg',
                                            variant: 'secondary',
                                        })}
                                    >
                                        {t('Get started')}
                                        <ArrowRight
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </Link>
                                )}
                                <Link
                                    href={login()}
                                    className={cn(
                                        buttonVariants({
                                            size: 'lg',
                                            variant: canRegister
                                                ? 'ghost'
                                                : 'secondary',
                                        }),
                                        canRegister &&
                                            'text-accent-foreground hover:bg-white/15',
                                    )}
                                >
                                    {t('Log in')}
                                    {!canRegister && (
                                        <ArrowRight
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    )}
                                </Link>
                            </div>
                        </div>
                    </section>
                </main>

                <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted sm:px-6">
                    <span className="flex items-center gap-2">
                        <AppLogoIcon size={20} />
                        {name}
                    </span>
                    <span>{t('Made with ☕ in Sweden.')}</span>
                </footer>
            </div>

            <SeasonalEffects />
        </>
    );
}

function CallsToAction({ canRegister }: { canRegister: boolean }) {
    const { t } = useTranslation();

    return (
        <div className="flex flex-wrap gap-3">
            <Link
                href={canRegister ? register() : login()}
                className={cn(
                    buttonVariants({ size: 'lg' }),
                    'group shadow-lg shadow-accent/30',
                )}
            >
                {canRegister ? t('Get started') : t('Log in')}
                <ArrowRight
                    className="size-4 transition-transform motion-safe:group-hover:translate-x-1"
                    aria-hidden="true"
                />
            </Link>
            <a
                href="#features"
                className={buttonVariants({ size: 'lg', variant: 'secondary' })}
            >
                {t('See what it can do')}
            </a>
        </div>
    );
}

function Perk({ children }: { children: ReactNode }) {
    return (
        <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="text-success">
                ✓
            </span>
            {children}
        </span>
    );
}

function SectionHeading({
    id,
    eyebrow,
    title,
    description,
}: {
    id: string;
    eyebrow: string;
    title: string;
    description?: string;
}) {
    return (
        <div className="max-w-2xl space-y-3">
            <p className="text-sm font-semibold text-accent">{eyebrow}</p>
            <h2
                id={id}
                className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
            >
                {title}
            </h2>
            {description && (
                <p className="text-lg text-pretty text-muted">{description}</p>
            )}
        </div>
    );
}

function DetailCard({
    icon: Icon,
    title,
    description,
    children,
}: {
    icon: LucideIcon;
    title: string;
    description: string;
    children?: ReactNode;
}) {
    return (
        <article className="flex flex-col gap-4 rounded-3xl border border-border bg-surface p-6 shadow-surface">
            <Icon className="size-6 text-accent" aria-hidden="true" />
            <div className="space-y-2">
                <h3 className="font-semibold tracking-tight">{title}</h3>
                <p className="text-sm text-pretty text-muted">{description}</p>
            </div>
            {children && <div className="mt-auto pt-1">{children}</div>}
        </article>
    );
}

/**
 * A soft blurred glow in the accent colour behind a section.
 */
function Glow({ className }: { className?: string }) {
    return (
        <div
            aria-hidden="true"
            className={cn(
                'pointer-events-none absolute rounded-full bg-[radial-gradient(circle,color-mix(in_oklch,var(--accent)_28%,transparent),transparent_65%)] blur-2xl',
                className,
            )}
        />
    );
}
