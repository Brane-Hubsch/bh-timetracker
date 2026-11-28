import { Avatar, Button, Chip, Label, NumberField } from '@heroui/react';
import { Head, Link, router } from '@inertiajs/react';
import { Archive, ArchiveRestore, ChevronRight, Pencil, X } from 'lucide-react';
import { useState } from 'react';
import { MobileDetailHeader } from '@/components/app-shell/mobile-detail-header';
import { LogoImage } from '@/components/logo-image';
import type { SelectOption } from '@/components/form/select-field';
import { SelectField } from '@/components/form/select-field';
import Heading from '@/components/heading';
import { EstimateProgress } from '@/components/estimate-progress';
import { EstimatePaceStats } from '@/components/projects/estimate-pace';
import { ProjectDot } from '@/components/project-dot';
import { ProjectFormDrawer } from '@/components/projects/project-form-drawer';
import { RateField } from '@/components/rate-field';
import { DetailBillingStats } from '@/components/reports/detail-billing-stats';
import { useInitials } from '@/hooks/use-initials';
import { useIsDesktop } from '@/hooks/use-media-query';
import { TimelineChart } from '@/components/reports/timeline-chart';
import {
    formatDecimalHours,
    formatHours,
    formatMoney,
    toMinorUnits,
} from '@/lib/format';
import { useTranslation } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { show as showClient } from '@/routes/clients';
import { archive, index, restore } from '@/routes/projects';
import { summary as reportSummary } from '@/routes/reports';
import {
    destroy as unassignMember,
    store as assignMember,
    update as updateMemberRate,
} from '@/routes/projects/members';
import type {
    EstimatePace,
    ProjectDetails,
    ProjectFormOptions,
    ProjectMemberItem,
    ReportTotals,
    TimelineBucket,
} from '@/types';

type Props = {
    project: ProjectDetails;
    /** Null without an estimate. */
    estimatePace: EstimatePace | null;
    members: ProjectMemberItem[];
    assignableMembers: SelectOption[];
    currency: string;
    abilities: { manage: boolean; viewRates: boolean };
    /** Null when the viewer may not edit the project. */
    projectForm: ProjectFormOptions | null;
    /** Time per member and week; only for owners and admins. */
    breakdown: {
        totals: ReportTotals;
        members: (ReportTotals & { key: string; label: string })[];
        weeks: TimelineBucket[];
    } | null;
};

function Detail({
    label,
    children,
    mobileRow,
    desktopOnly,
}: {
    label: string;
    children: React.ReactNode;
    mobileRow?: boolean;
    desktopOnly?: boolean;
}) {
    return (
        <div
            className={cn(
                'grid gap-1',
                mobileRow &&
                    'max-md:flex max-md:min-h-10 max-md:items-center max-md:justify-between max-md:gap-3 max-md:py-2',
                desktopOnly && 'hidden md:grid',
            )}
        >
            <dt
                className={cn(
                    'text-xs text-muted',
                    mobileRow && 'max-md:text-sm',
                )}
            >
                {label}
            </dt>
            <dd className="text-sm font-medium max-md:text-right">
                {children}
            </dd>
        </div>
    );
}

export default function ProjectShow({
    project,
    estimatePace,
    members,
    assignableMembers,
    currency,
    abilities: can,
    breakdown,
    projectForm,
}: Props) {
    const { t, intlLocale } = useTranslation();
    const isDesktop = useIsDesktop();
    const getInitials = useInitials();
    const [newMemberId, setNewMemberId] = useState('');
    const [newMemberRate, setNewMemberRate] = useState(Number.NaN);
    const [isEditOpen, setEditOpen] = useState(false);
    const edit = () => setEditOpen(true);
    const toggleArchived = () =>
        router.visit(
            project.isArchived
                ? restore({ project: project.slug })
                : archive({ project: project.slug }),
            { preserveScroll: true },
        );

    const client = project.client;
    const clientLink =
        client && can.manage ? showClient({ client: client.slug }) : null;

    const money = (minor: number | null) =>
        minor === null
            ? t('Default')
            : `${formatMoney(minor, currency, intlLocale)}/h`;

    const addMember = () => {
        router.visit(assignMember({ project: project.slug }), {
            data: {
                user_id: Number(newMemberId),
                hourly_rate: Number.isNaN(newMemberRate)
                    ? null
                    : toMinorUnits(newMemberRate),
            },
            preserveScroll: true,
            onSuccess: () => {
                setNewMemberId('');
                setNewMemberRate(Number.NaN);
            },
        });
    };

    const setRate = (member: ProjectMemberItem, rate: number | null) => {
        router.visit(
            updateMemberRate({ project: project.slug, user: member.id }),
            {
                data: { hourly_rate: rate },
                preserveScroll: true,
            },
        );
    };

    const facts = (
        <section className="max-md:border-b max-md:border-separator max-md:px-4 max-md:pt-4 max-md:pb-1">
            <h2 className="text-base/6 font-semibold md:hidden">
                {t('Project details')}
            </h2>
            <dl className="grid max-md:divide-y max-md:divide-separator md:grid-cols-3 md:gap-4 md:rounded-2xl md:bg-surface md:p-6 md:shadow-surface">
                <Detail label={t('Client')} desktopOnly>
                    {client ? (
                        <span className="flex min-w-0 items-center gap-2">
                            <LogoImage
                                src={client.logo}
                                name={client.name}
                                size={24}
                            />
                            {clientLink ? (
                                <Link
                                    href={clientLink}
                                    className="truncate text-accent"
                                >
                                    {client.name}
                                </Link>
                            ) : (
                                <span className="truncate">{client.name}</span>
                            )}
                        </span>
                    ) : (
                        t('No client')
                    )}
                </Detail>
                <Detail label={t('Billable')} mobileRow>
                    {project.isBillable ? t('Yes') : t('No')}
                </Detail>
                {can.viewRates && (
                    <Detail label={t('Hourly rate')} mobileRow>
                        {money(project.hourlyRate)}
                    </Detail>
                )}
                <Detail label={t('Estimate')} desktopOnly>
                    {project.estimateSeconds === null
                        ? '–'
                        : formatHours(project.estimateSeconds, intlLocale)}
                </Detail>
                <Detail label={t('Visibility')} mobileRow>
                    {project.isPrivate ? t('Private') : t('Public')}
                </Detail>
                {(project.startsOn || project.endsOn) && (
                    <Detail label={t('Period')} mobileRow>
                        {[project.startsOn, project.endsOn]
                            .map((d) => d ?? '…')
                            .join(' – ')}
                    </Detail>
                )}
            </dl>
        </section>
    );

    const notes = project.notes && (
        <section
            className="grid gap-2 max-md:border-b max-md:border-separator max-md:p-4 md:rounded-2xl md:bg-surface md:p-6 md:shadow-surface"
            data-test="project-notes"
        >
            <h2 className="text-sm font-medium max-md:text-base max-md:font-semibold">
                {t('Notes')}
            </h2>
            <p className="text-sm break-words whitespace-pre-line">
                {project.notes}
            </p>
        </section>
    );

    const memberTime = breakdown && breakdown.members.length > 0 && (
        <section className="grid max-md:border-y max-md:border-separator max-md:p-4 md:gap-2">
            {isDesktop ? (
                <h3 className="text-xs text-muted">{t('Time per member')}</h3>
            ) : (
                <h2 className="text-base/6 font-semibold">
                    {t('Time per member')}
                </h2>
            )}
            <ul
                className="divide-y divide-separator text-sm"
                data-test="project-member-time"
            >
                {breakdown.members.map((member) => (
                    <li
                        key={member.key}
                        className="flex min-h-10 items-center justify-between gap-3 py-2"
                    >
                        <span className="min-w-0 break-words">
                            {member.label}
                        </span>
                        <span className="flex shrink-0 items-baseline gap-3 tabular-nums">
                            {formatDecimalHours(member.seconds, intlLocale)}
                            {member.amount !== null && (
                                <span className="text-muted max-md:text-xs">
                                    {formatMoney(
                                        member.amount,
                                        currency,
                                        intlLocale,
                                    )}
                                </span>
                            )}
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );

    const clientRow = client ? (
        <>
            <LogoImage src={client.logo} name={client.name} size={36} />
            <div className="min-w-0 flex-1">
                <p className="text-xs/5 text-muted">{t('Client')}</p>
                <p className="truncate text-sm/6 font-medium">{client.name}</p>
            </div>
        </>
    ) : (
        <div>
            <p className="text-xs/5 text-muted">{t('Client')}</p>
            <p className="text-sm/6 font-medium">{t('No client')}</p>
        </div>
    );
    const clientRowClass =
        'flex min-h-16 items-center gap-3 border-b border-separator px-4 py-2 md:hidden';

    return (
        <>
            <Head title={project.name} />

            <MobileDetailHeader
                title={project.name}
                subtitle={[t('Project'), project.code]
                    .filter(Boolean)
                    .join(' · ')}
                fallback={index.url()}
                isArchived={project.isArchived}
                actions={
                    can.manage
                        ? {
                              edit,
                              toggleArchived,
                              editTestId: 'edit-project-button',
                              archiveTestId: 'archive-project-button',
                          }
                        : undefined
                }
            />

            <div className="grid md:gap-8">
                <Heading
                    className="hidden md:flex"
                    title={
                        <span className="flex items-center gap-2">
                            <ProjectDot color={project.color} />
                            {project.name}
                            {project.isArchived && (
                                <Chip size="sm" variant="soft">
                                    {t('Archived')}
                                </Chip>
                            )}
                        </span>
                    }
                    description={project.code ?? undefined}
                    actions={
                        can.manage && (
                            <div className="flex gap-2">
                                <Button
                                    variant="secondary"
                                    onPress={edit}
                                    data-test="edit-project-button"
                                >
                                    <Pencil className="size-4" />
                                    {t('Edit')}
                                </Button>
                                <Button
                                    variant="tertiary"
                                    onPress={toggleArchived}
                                    data-test="archive-project-button"
                                >
                                    {project.isArchived ? (
                                        <ArchiveRestore className="size-4" />
                                    ) : (
                                        <Archive className="size-4" />
                                    )}
                                    {project.isArchived
                                        ? t('Restore')
                                        : t('Archive')}
                                </Button>
                            </div>
                        )
                    }
                />

                {clientLink ? (
                    <Link
                        href={clientLink}
                        className={cn(
                            clientRowClass,
                            'hover:bg-surface-secondary',
                        )}
                    >
                        {clientRow}
                        <ChevronRight
                            aria-hidden="true"
                            className="size-4 shrink-0"
                        />
                    </Link>
                ) : (
                    <div className={clientRowClass}>{clientRow}</div>
                )}

                {isDesktop && facts}
                {isDesktop && notes}

                <section className="grid gap-3 max-md:gap-2 max-md:border-b max-md:border-separator max-md:px-4 max-md:pt-4 max-md:pb-1 md:rounded-2xl md:bg-surface md:p-6 md:shadow-surface">
                    <h2 className="text-sm font-medium max-md:text-base/6 max-md:font-semibold">
                        {t('Reported time')}
                    </h2>
                    {project.estimateSeconds !== null ? (
                        <>
                            <EstimateProgress
                                consumedSeconds={project.consumedSeconds}
                                estimateSeconds={project.estimateSeconds}
                                display={isDesktop ? 'comparison' : 'detail'}
                            />
                            {isDesktop && estimatePace && (
                                <EstimatePaceStats pace={estimatePace} />
                            )}
                        </>
                    ) : (
                        <p className="text-2xl font-semibold tabular-nums max-md:text-3xl/9">
                            {formatHours(project.consumedSeconds, intlLocale)}
                        </p>
                    )}
                    {breakdown &&
                        (isDesktop ? (
                            <>
                                <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                                    <Detail label={t('Billable hours')}>
                                        {formatDecimalHours(
                                            breakdown.totals.billableSeconds,
                                            intlLocale,
                                        )}
                                    </Detail>
                                    {breakdown.totals.amount !== null && (
                                        <Detail label={t('Billable amount')}>
                                            {formatMoney(
                                                breakdown.totals.amount,
                                                currency,
                                                intlLocale,
                                            )}
                                        </Detail>
                                    )}
                                </dl>

                                {memberTime}
                            </>
                        ) : (
                            <DetailBillingStats
                                totals={breakdown.totals}
                                currency={currency}
                            />
                        ))}

                    <Link
                        href={reportSummary(undefined, {
                            query: {
                                period: 'this_year',
                                projects: [project.id],
                                group: 'member',
                                subgroup: 'week',
                            },
                        })}
                        className="text-sm text-accent max-md:mt-2 max-md:flex max-md:min-h-9 max-md:items-center"
                    >
                        {t('Open in reports')}
                    </Link>
                </section>

                {!isDesktop && facts}

                {breakdown && (
                    <TimelineChart
                        unit="week"
                        buckets={breakdown.weeks}
                        title={t('Hours per week (last 12 weeks)')}
                        compactMobile
                    />
                )}

                {!isDesktop && memberTime}
                {!isDesktop && estimatePace && (
                    <div className="border-b border-separator p-4">
                        <EstimatePaceStats pace={estimatePace} />
                    </div>
                )}
                {!isDesktop && notes}

                <section className="grid gap-4 max-md:p-4">
                    <Heading
                        variant="small"
                        title={t('Project members')}
                        description={
                            project.isPrivate
                                ? t(
                                      'Only these members can see the project and report time on it.',
                                  )
                                : t(
                                      'Everyone can report time. Assign members to set a project rate.',
                                  )
                        }
                    />

                    <ul className="divide-y divide-separator md:rounded-2xl md:bg-surface md:shadow-surface">
                        {members.map((member) => (
                            <li
                                key={member.id}
                                className="flex flex-wrap items-center justify-between gap-3 max-md:py-3 md:p-4"
                                data-test="project-member-row"
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    <Avatar size="sm">
                                        {member.avatar && (
                                            <Avatar.Image
                                                src={member.avatar}
                                                alt={member.name}
                                            />
                                        )}
                                        <Avatar.Fallback>
                                            {getInitials(member.name)}
                                        </Avatar.Fallback>
                                    </Avatar>
                                    <div className="min-w-0">
                                        <div className="truncate font-medium">
                                            {member.name}
                                        </div>
                                        <div className="truncate text-sm text-muted">
                                            {member.email}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    {can.manage && can.viewRates ? (
                                        <RateField
                                            aria-label={t(
                                                'Project rate for :name',
                                                {
                                                    name: member.name,
                                                },
                                            )}
                                            rate={member.hourlyRate}
                                            onSave={(rate) =>
                                                setRate(member, rate)
                                            }
                                        />
                                    ) : (
                                        can.viewRates && (
                                            <span className="text-sm text-muted">
                                                {money(member.hourlyRate)}
                                            </span>
                                        )
                                    )}
                                    {can.manage && (
                                        <Button
                                            isIconOnly
                                            variant="ghost"
                                            size="sm"
                                            aria-label={t(
                                                'Remove from project',
                                            )}
                                            onPress={() =>
                                                router.visit(
                                                    unassignMember({
                                                        project: project.slug,
                                                        user: member.id,
                                                    }),
                                                    { preserveScroll: true },
                                                )
                                            }
                                            data-test="unassign-member-button"
                                        >
                                            <X className="size-4" />
                                        </Button>
                                    )}
                                </div>
                            </li>
                        ))}
                        {members.length === 0 && (
                            <li className="p-6 text-center text-sm text-muted">
                                {t('No members assigned.')}
                            </li>
                        )}
                    </ul>

                    {can.manage && assignableMembers.length > 0 && (
                        <div className="flex flex-col gap-3 rounded-2xl bg-surface-secondary p-4 sm:flex-row sm:items-end">
                            <SelectField
                                name="user_id"
                                label={t('Add member')}
                                placeholder={t('Choose a member')}
                                value={newMemberId}
                                onChange={setNewMemberId}
                                options={assignableMembers}
                                className="w-full sm:w-64"
                                data-test="assign-member-select"
                            />
                            {can.viewRates && (
                                <NumberField
                                    value={newMemberRate}
                                    onChange={setNewMemberRate}
                                    minValue={0}
                                    formatOptions={{ maximumFractionDigits: 2 }}
                                    className="w-full sm:w-40"
                                >
                                    <Label>
                                        {t('Project rate')} ({currency}/h)
                                    </Label>
                                    <NumberField.Group>
                                        <NumberField.Input
                                            placeholder={t('Default')}
                                        />
                                    </NumberField.Group>
                                </NumberField>
                            )}
                            <Button
                                variant="secondary"
                                isDisabled={newMemberId === ''}
                                onPress={addMember}
                                data-test="assign-member-button"
                            >
                                {t('Add')}
                            </Button>
                        </div>
                    )}
                </section>
            </div>

            {projectForm && (
                <ProjectFormDrawer
                    project={{
                        slug: project.slug,
                        name: project.name,
                        clientId: project.client?.id ?? null,
                        code: project.code,
                        color: project.color,
                        isBillable: project.isBillable,
                        hourlyRate: project.hourlyRate,
                        estimateSeconds: project.estimateSeconds,
                        visibility: project.visibility,
                        startsOn: project.startsOn,
                        endsOn: project.endsOn,
                        notes: project.notes,
                    }}
                    options={projectForm}
                    isOpen={isEditOpen}
                    onOpenChange={setEditOpen}
                />
            )}
        </>
    );
}

// A function, so the link gets the page's organization (a static object is built before it is known).
ProjectShow.layout = (props: { currentOrganization: { slug: string } }) => ({
    hideMobileNavigation: true,
    breadcrumbs: [
        { title: 'Projects', href: index(props.currentOrganization.slug) },
        { title: 'Project', href: '#' },
    ],
});
