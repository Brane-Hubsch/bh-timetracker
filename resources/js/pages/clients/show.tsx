import { Button, Chip } from '@heroui/react';
import { Head, Link, router } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    ChevronRight,
    Pencil,
    Plus,
} from 'lucide-react';
import { useState } from 'react';
import { MobileDetailHeader } from '@/components/app-shell/mobile-detail-header';
import { LogoImage } from '@/components/logo-image';
import { ClientFormDrawer } from '@/components/client-form-drawer';
import Heading from '@/components/heading';
import { SelectField } from '@/components/form/select-field';
import type { SelectOption } from '@/components/form/select-field';
import { ProjectDot } from '@/components/project-dot';
import { ProjectFormDrawer } from '@/components/projects/project-form-drawer';
import { DetailBillingStats } from '@/components/reports/detail-billing-stats';
import { ReportStats } from '@/components/reports/report-stats';
import { useIsDesktop } from '@/hooks/use-media-query';
import { formatDecimalHours, formatMoney } from '@/lib/format';
import { useTranslation } from '@/lib/i18n';
import { archive, index, restore } from '@/routes/clients';
import { show as showProject } from '@/routes/projects';
import { summary as reportSummary } from '@/routes/reports';
import type { ClientDetails, ProjectFormOptions, ReportTotals } from '@/types';

type Props = {
    client: ClientDetails;
    projects: {
        id: number;
        slug: string;
        name: string;
        code: string | null;
        color: string;
        isArchived: boolean;
    }[];
    /** Time on the client's projects in the chosen period. */
    report: {
        period: string;
        from: string;
        to: string;
        periods: SelectOption[];
        totals: ReportTotals;
        projects: (ReportTotals & {
            id: number;
            name: string;
            color: string | null;
        })[];
    };
    currency: string;
    /** Null when the viewer may not create projects. */
    projectForm: ProjectFormOptions | null;
};

export default function ClientShow({
    client,
    projects,
    report,
    currency,
    projectForm,
}: Props) {
    const { t, numberFormat } = useTranslation();
    const isDesktop = useIsDesktop();
    const [isEditOpen, setEditOpen] = useState(false);
    const [isProjectOpen, setProjectOpen] = useState(false);
    const edit = () => setEditOpen(true);

    const toggleArchived = () =>
        router.visit(
            client.isArchived
                ? restore({ client: client.slug })
                : archive({ client: client.slug }),
            { preserveScroll: true },
        );

    return (
        <>
            <Head title={client.name} />

            <MobileDetailHeader
                title={client.name}
                leading={
                    <LogoImage
                        src={client.logoSmall}
                        name={client.name}
                        size={24}
                    />
                }
                fallback={index.url()}
                isArchived={client.isArchived}
                actions={{
                    edit,
                    toggleArchived,
                    editTestId: 'edit-client-button',
                    archiveTestId: 'archive-client-button',
                }}
            />

            <div className="grid md:gap-8">
                <Heading
                    className="hidden md:flex"
                    title={
                        <span className="flex items-center gap-3">
                            <LogoImage
                                src={client.logo}
                                name={client.name}
                                size={40}
                            />
                            {client.name}
                            {client.isArchived && (
                                <Chip size="md" variant="soft">
                                    {t('Archived')}
                                </Chip>
                            )}
                        </span>
                    }
                    description={[client.organizationNumber, client.email]
                        .filter(Boolean)
                        .join(' · ')}
                    actions={
                        <div className="flex gap-2">
                            <Button
                                variant="secondary"
                                onPress={edit}
                                data-test="edit-client-button"
                            >
                                <Pencil className="size-4" />
                                {t('Edit')}
                            </Button>
                            <Button
                                variant="tertiary"
                                onPress={toggleArchived}
                                data-test="archive-client-button"
                            >
                                {client.isArchived ? (
                                    <ArchiveRestore className="size-4" />
                                ) : (
                                    <Archive className="size-4" />
                                )}
                                {client.isArchived
                                    ? t('Restore')
                                    : t('Archive')}
                            </Button>
                        </div>
                    }
                />

                {(client.organizationNumber || client.email) && (
                    <dl className="divide-y divide-separator border-b border-separator px-4 text-sm md:hidden">
                        {client.organizationNumber && (
                            <div className="flex flex-wrap items-baseline justify-between gap-x-4 py-4">
                                <dt className="text-muted">
                                    {t('Organization number')}
                                </dt>
                                <dd className="font-medium">
                                    {client.organizationNumber}
                                </dd>
                            </div>
                        )}
                        {client.email && (
                            <div className="flex flex-wrap items-baseline justify-between gap-x-4 py-4">
                                <dt className="text-muted">{t('Email')}</dt>
                                <dd className="min-w-0 font-medium break-words">
                                    {client.email}
                                </dd>
                            </div>
                        )}
                    </dl>
                )}

                {isDesktop && client.notes && (
                    <p className="text-sm whitespace-pre-line">
                        {client.notes}
                    </p>
                )}

                <section
                    className="grid gap-4 max-md:gap-2 max-md:border-b max-md:border-separator max-md:px-4 max-md:pt-4 max-md:pb-1"
                    data-test="client-report"
                >
                    <Heading
                        className="max-md:flex-nowrap max-md:items-center max-md:gap-2"
                        variant="small"
                        title={t('Reported time')}
                        actions={
                            <SelectField
                                name="period"
                                label={
                                    <span className="sr-only">
                                        {t('Period')}
                                    </span>
                                }
                                options={report.periods.filter(
                                    (option) => option.value !== 'custom',
                                )}
                                value={report.period}
                                onChange={(period) =>
                                    router.get(
                                        window.location.pathname,
                                        { period },
                                        {
                                            preserveScroll: true,
                                            preserveState: true,
                                            replace: true,
                                        },
                                    )
                                }
                                className="max-md:max-w-[55%] md:w-44"
                                triggerClassName="max-md:min-h-9 max-md:rounded-full max-md:border max-md:border-border max-md:bg-surface max-md:py-1.5 max-md:pr-8 max-md:pl-4 max-md:shadow-none"
                            />
                        }
                    />

                    {isDesktop ? (
                        <ReportStats
                            totals={report.totals}
                            currency={currency}
                        />
                    ) : (
                        <div className="grid gap-2" data-test="report-stats">
                            <p className="text-3xl/9 font-semibold tabular-nums">
                                {formatDecimalHours(
                                    report.totals.seconds,
                                    numberFormat,
                                )}
                            </p>
                            <DetailBillingStats
                                totals={report.totals}
                                currency={currency}
                            />
                        </div>
                    )}

                    {report.projects.length > 0 && (
                        <div className="grid max-md:mt-4 md:contents">
                            <h3 className="text-base/6 font-semibold md:hidden">
                                {t('Time per project')}
                            </h3>
                            <ul className="divide-y divide-separator text-sm max-md:border-b max-md:border-separator md:rounded-2xl md:bg-surface md:shadow-surface">
                                {report.projects.map((project) => (
                                    <li
                                        key={project.id}
                                        className="flex items-center justify-between gap-3 py-3 md:px-4"
                                    >
                                        <span className="flex min-w-0 items-center gap-2 break-words">
                                            {project.color && (
                                                <ProjectDot
                                                    color={project.color}
                                                />
                                            )}
                                            {project.name}
                                        </span>
                                        <span className="flex shrink-0 flex-wrap justify-end gap-x-3 tabular-nums">
                                            {formatDecimalHours(
                                                project.seconds,
                                                numberFormat,
                                            )}
                                            {project.amount !== null && (
                                                <span className="text-xs text-muted md:text-sm">
                                                    {formatMoney(
                                                        project.amount,
                                                        currency,
                                                        numberFormat,
                                                    )}
                                                </span>
                                            )}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    <Link
                        href={reportSummary(undefined, {
                            query: {
                                period: report.period,
                                clients: [client.id],
                                group: 'project',
                                subgroup: 'member',
                            },
                        })}
                        className="text-sm text-accent max-md:flex max-md:min-h-9 max-md:items-center max-md:pb-1"
                    >
                        {t('Open in reports')}
                    </Link>
                </section>

                <section className="grid gap-4 max-md:gap-0 max-md:border-b max-md:border-separator">
                    <Heading
                        className="max-md:items-center max-md:px-4 max-md:pt-4 max-md:pb-1"
                        variant="small"
                        title={t('Projects')}
                        actions={
                            projectForm && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="max-md:min-h-9 max-md:rounded-full max-md:border max-md:border-border max-md:bg-surface max-md:px-4 max-md:font-medium max-md:text-foreground"
                                    onPress={() => setProjectOpen(true)}
                                    data-test="new-client-project-button"
                                >
                                    <Plus className="hidden size-4 md:block" />
                                    {t('New project')}
                                </Button>
                            )
                        }
                    />
                    <ul className="divide-y divide-separator overflow-hidden md:rounded-2xl md:bg-surface md:shadow-surface">
                        {projects.map((project) => (
                            <li key={project.id}>
                                <Link
                                    href={showProject({
                                        project: project.slug,
                                    })}
                                    className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-secondary md:min-h-0 md:py-4"
                                >
                                    <ProjectDot color={project.color} />
                                    <span className="min-w-0 flex-1 truncate font-medium max-md:text-sm">
                                        <span className="max-md:block max-md:truncate">
                                            {project.name}
                                        </span>
                                        {project.code && (
                                            <span className="font-normal text-muted max-md:block max-md:truncate max-md:text-xs/5 md:ml-2 md:text-sm">
                                                {project.code}
                                            </span>
                                        )}
                                    </span>
                                    {project.isArchived && (
                                        <Chip size="sm" variant="soft">
                                            {t('Archived')}
                                        </Chip>
                                    )}
                                    <ChevronRight
                                        aria-hidden="true"
                                        className="size-4 shrink-0 md:text-muted"
                                    />
                                </Link>
                            </li>
                        ))}
                        {projects.length === 0 && (
                            <li className="p-8 text-center text-sm text-muted">
                                {t('No projects for this client yet.')}
                            </li>
                        )}
                    </ul>
                </section>
                {!isDesktop && client.notes && (
                    <section className="grid gap-1 border-b border-separator p-4">
                        <h2 className="text-base font-semibold">
                            {t('Notes')}
                        </h2>
                        <p className="text-sm break-words whitespace-pre-line">
                            {client.notes}
                        </p>
                    </section>
                )}
            </div>

            <ClientFormDrawer
                client={client}
                isOpen={isEditOpen}
                onOpenChange={setEditOpen}
            />

            {projectForm && (
                <ProjectFormDrawer
                    project={null}
                    defaultClientId={client.id}
                    options={projectForm}
                    isOpen={isProjectOpen}
                    onOpenChange={setProjectOpen}
                />
            )}
        </>
    );
}

// A function, so the link gets the page's organization (a static object is built before it is known).
ClientShow.layout = (props: { currentOrganization: { slug: string } }) => ({
    hideMobileNavigation: true,
    breadcrumbs: [
        { title: 'Clients', href: index(props.currentOrganization.slug) },
        { title: 'Client', href: '#' },
    ],
});
