import {
    Alert,
    Avatar,
    Button,
    Checkbox,
    Chip,
    Label,
    Switch,
} from '@heroui/react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { FileUp, Upload } from 'lucide-react';
import { useState } from 'react';
import { DropZone, FileTrigger } from 'react-aria-components';
import { SelectField } from '@/components/form/select-field';
import type { SelectOption } from '@/components/form/select-field';
import Heading from '@/components/heading';
import { ClockifyProjectPreview } from '@/components/organizations/clockify-project-preview';
import { PersonAvatarFallback } from '@/components/person-avatar-fallback';
import { formatDecimalHours } from '@/lib/format';
import { useTranslation } from '@/lib/i18n';
import {
    formatNumber,
    numberForSubmit,
    numberInputValue,
} from '@/lib/number-format';
import { NumberInputField } from '@/components/form/number-input-field';
import { edit, index } from '@/routes/organizations';
import {
    configureFortnox,
    destroy,
    run,
    show,
    store,
} from '@/routes/organizations/import';
import { summary as reportSummary } from '@/routes/reports';
import type {
    FortnoxImportMapping,
    ImportPlatform,
    ImportPreview,
    ImportRate,
    ImportResult,
    ProjectImportPreview,
    SkippedImportRow,
} from '@/types';

type Props = {
    organization: { name: string; slug: string };
    platform: ImportPlatform;
    preview: ImportPreview | null;
    fortnoxMapping?: FortnoxImportMapping;
    /** Set instead of `preview` when the file is Clockify's project export. */
    projectPreview?: ProjectImportPreview | null;
    memberOptions?: SelectOption[];
    /** Projects that rows without a project can go to. */
    projectOptions?: SelectOption[];
};

const SKIP = 'skip';

const platforms = {
    clockify: 'Clockify',
    harvest: 'Harvest',
    'toggl-track': 'Toggl Track',
    'fortnox-tid': 'Fortnox Tid',
    'tempo-timesheets': 'Tempo Timesheets',
    'quickbooks-time': 'QuickBooks Time',
} satisfies Record<ImportPlatform, string>;

const platformOptions = Object.entries(platforms).map(([value, label]) => ({
    value,
    label,
}));

const exportInstructions: Record<ImportPlatform, string[]> = {
    clockify: [
        'In Clockify, export the time as CSV (Reports → Detailed → Export → Save as CSV) or use the user data export.',
        'Importing older history? Upload the project export first (Projects → Export → CSV, active and archived), so the projects get their status, visibility, notes and members. Then upload the time one year at a time.',
    ],
    harvest: [
        'In Harvest, choose Reports → New report → Detailed time → Export → CSV. For all history, use Settings → Import/Export → Export all time.',
        'Entries without clock times start at midnight on the reported date.',
    ],
    'toggl-track': [
        'In Toggl Track, choose Reports → Detailed → Export → CSV. Turn off rounding to export the recorded time.',
        'On the free plan, an admin can export one year at a time under Settings → Data Export → Time Entries.',
    ],
    'fortnox-tid': [
        'In Fortnox Tid, open Översikt → Detaljerad översikt and choose the standard CSV export at the top. Use a file with one row per time registration.',
        'You choose which columns to use after uploading.',
    ],
    'tempo-timesheets': [
        'In Tempo Timesheets for Jira Cloud, choose Reports → Logged Time → Export → Download Raw Data → CSV.',
        'Worklogs without clock times start at midnight on the reported date. Partially billable worklogs become two time entries.',
    ],
    'quickbooks-time': [
        'In QuickBooks Time, choose Reports → Itemized Total Time → Run Report → Download Timesheets (.csv).',
        'Manually entered time without clock times starts at midnight on the reported date.',
    ],
};

const importCoverage: Record<
    ImportPlatform,
    { included: string; excluded: string }
> = {
    clockify: {
        included:
            'Time entries with client, project, task, description, tags and billable status. The project export also includes status, visibility, notes, estimates and project members.',
        excluded: 'Historical hourly rates and amounts, invoices and expenses.',
    },
    harvest: {
        included:
            'Time entries with client, project, task, notes and billable status.',
        excluded:
            'Project settings, historical hourly rates and amounts, invoices, expenses and approval status.',
    },
    'toggl-track': {
        included:
            'Time entries with client, project, task, description, tags and billable status.',
        excluded:
            'Project settings, historical hourly rates and amounts, and invoices.',
    },
    'fortnox-tid': {
        included:
            'Person, date, worked time, client, project, service, notes and billable status when present in the file.',
        excluded:
            'Absences, invoice bases, historical hourly rates and amounts.',
    },
    'tempo-timesheets': {
        included:
            'Member, date and logged time, Jira project, issue, description, client and billable time.',
        excluded:
            'Planned time, approval status, custom fields and historical hourly rates.',
    },
    'quickbooks-time': {
        included:
            'Person, date and time, customer and job, service, notes and billable status when present in the export.',
        excluded:
            'Payroll data, historical hourly rates, GPS and custom fields.',
    },
};

const fortnoxColumnFields = {
    date: 'Date',
    person: 'Name',
    worked_hours: 'Worked time',
    email: 'Email address',
    start_time: 'Start time',
    end_time: 'End time',
    client: 'Client',
    project: 'Project',
    task: 'Task or service',
    description: 'Description',
    billable: 'Billable status',
    registration_id: 'Registration ID',
    person_id: 'Person ID',
    registration_code: 'Registration code',
};

const sourceIdentifierLabels: Partial<Record<ImportPlatform, string>> = {
    harvest: 'Employee ID :id',
    'tempo-timesheets': 'Jira account ID :id',
    'quickbooks-time': 'Username :id',
};

/**
 * Import time: upload a CSV export, review the preview (who the time goes to, which
 * clients and projects are created, what is skipped and why), then import.
 */
export default function OrganizationImport({
    organization,
    platform,
    preview,
    fortnoxMapping,
    projectPreview,
    memberOptions = [],
    projectOptions = [],
}: Props) {
    const { t } = useTranslation();
    const { flash } = usePage();

    return (
        <>
            <Head title={t('Import time')} />

            <div data-setting="time-import" tabIndex={-1}>
                <Heading
                    variant="small"
                    title={t('Import time')}
                    description={
                        preview || projectPreview || fortnoxMapping
                            ? t(
                                  'Review the :platform export before importing.',
                                  {
                                      platform: platforms[platform],
                                  },
                              )
                            : t(
                                  'Move time entries, clients and projects from a CSV export into :organization.',
                                  {
                                      organization: organization.name,
                                  },
                              )
                    }
                />
            </div>

            {flash.importResult && (
                <ImportResultSummary
                    result={flash.importResult}
                    slug={organization.slug}
                />
            )}

            {flash.projectImportResult && (
                <Alert status="success" data-test="import-project-result">
                    <Alert.Indicator />
                    <Alert.Content>
                        <Alert.Title>
                            {t(
                                ':created new projects and :updated updated, :clients new clients.',
                                {
                                    created: flash.projectImportResult.created,
                                    updated: flash.projectImportResult.updated,
                                    clients:
                                        flash.projectImportResult
                                            .clientsCreated,
                                },
                            )}
                        </Alert.Title>
                        <Alert.Description>
                            {t(
                                'Now upload the time exports, one year at a time, oldest first.',
                            )}
                        </Alert.Description>
                    </Alert.Content>
                </Alert>
            )}

            {fortnoxMapping ? (
                <FortnoxMappingStep
                    key={fortnoxMapping.token}
                    slug={organization.slug}
                    mapping={fortnoxMapping}
                />
            ) : projectPreview ? (
                <ClockifyProjectPreview
                    key={projectPreview.token}
                    slug={organization.slug}
                    preview={projectPreview}
                />
            ) : preview ? (
                <PreviewStep
                    key={preview.token}
                    slug={organization.slug}
                    preview={preview}
                    platform={platform}
                    memberOptions={memberOptions}
                    projectOptions={projectOptions}
                />
            ) : (
                <UploadStep
                    key={organization.slug + platform}
                    slug={organization.slug}
                    initialPlatform={platform}
                />
            )}
        </>
    );
}

OrganizationImport.layout = {
    breadcrumbs: [{ title: 'Organizations', href: index() }],
};

function FortnoxMappingStep({
    slug,
    mapping,
}: {
    slug: string;
    mapping: FortnoxImportMapping;
}) {
    const { t } = useTranslation();
    const { errors } = usePage<{ errors: Record<string, string> }>().props;
    const [columns, setColumns] = useState(mapping.columns);
    const [processing, setProcessing] = useState(false);
    const params = { organization: slug, import: mapping.token };
    const canPreview =
        columns.date &&
        (columns.person || columns.email || columns.person_id) &&
        (columns.worked_hours || (columns.start_time && columns.end_time));
    const error = errors.columns ?? errors.file;

    return (
        <form
            className="grid gap-4"
            data-test="import-fortnox-mapping"
            onSubmit={(event) => {
                event.preventDefault();
                if (!canPreview || processing) {
                    return;
                }
                router.post(
                    configureFortnox.url(params),
                    { columns },
                    {
                        onStart: () => setProcessing(true),
                        onFinish: () => setProcessing(false),
                    },
                );
            }}
        >
            <Heading
                variant="small"
                title={t('Match CSV columns')}
                description={t(
                    'Choose the columns for the date, a person, and worked time or both clock times. Check the suggested choices.',
                )}
            />
            <p className="text-sm text-muted">
                {t('Worked time can be in decimal hours or HH:MM.')}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
                {Object.entries(fortnoxColumnFields).map(([field, label]) => (
                    <SelectField
                        key={field}
                        name={field}
                        label={t(label)}
                        options={[
                            { value: SKIP, label: t('Choose a column') },
                            ...mapping.headers.map((header) => ({
                                ...header,
                                isDisabled: Object.entries(columns).some(
                                    ([selectedField, column]) =>
                                        selectedField !== field &&
                                        column === header.value,
                                ),
                            })),
                        ]}
                        value={columns[field] || SKIP}
                        onChange={(column) =>
                            setColumns((current) => ({
                                ...current,
                                [field]: column === SKIP ? '' : column,
                            }))
                        }
                        isDisabled={processing}
                        data-test={`import-fortnox-column-${field}`}
                    />
                ))}
            </div>
            {error && (
                <Alert status="danger">
                    <Alert.Indicator />
                    <Alert.Content>
                        <Alert.Description>{error}</Alert.Description>
                    </Alert.Content>
                </Alert>
            )}
            <div className="flex justify-end gap-2">
                <Button
                    variant="secondary"
                    isDisabled={processing}
                    onPress={() => router.delete(destroy.url(params))}
                >
                    {t('Cancel')}
                </Button>
                <Button
                    type="submit"
                    isDisabled={!canPreview}
                    isPending={processing}
                    data-test="import-fortnox-continue"
                >
                    {t('Preview import')}
                </Button>
            </div>
        </form>
    );
}

function UploadStep({
    slug,
    initialPlatform,
}: {
    slug: string;
    initialPlatform: ImportPlatform;
}) {
    const { t } = useTranslation();
    const { errors } = usePage<{ errors: Record<string, string> }>().props;
    const [platform, setPlatform] = useState(initialPlatform);
    const [submittedPlatform, setSubmittedPlatform] =
        useState<ImportPlatform | null>(null);
    const [isUploading, setUploading] = useState(false);
    const error =
        submittedPlatform === platform
            ? (errors.file ?? errors.platform)
            : undefined;

    const upload = (file: File | undefined) => {
        if (!file || isUploading) {
            return;
        }

        setSubmittedPlatform(platform);
        router.post(
            store.url(slug),
            { file, platform },
            {
                forceFormData: true,
                onStart: () => setUploading(true),
                onFinish: () => setUploading(false),
            },
        );
    };

    return (
        <section className="grid gap-4" data-test="import-upload">
            <SelectField
                name="platform"
                label={t('Platform')}
                options={platformOptions}
                value={platform}
                onChange={(value) => {
                    if (Object.hasOwn(platforms, value)) {
                        setPlatform(value as ImportPlatform);
                        setSubmittedPlatform(null);
                    }
                }}
                isDisabled={isUploading}
                className="w-full sm:max-w-72"
                data-test="import-platform"
            />

            <div className="grid gap-1 text-sm text-muted" aria-live="polite">
                {exportInstructions[platform].map((instruction) => (
                    <p key={instruction}>{t(instruction)}</p>
                ))}
                <p>{t('Review the import before saving.')}</p>
            </div>

            <dl
                className="grid grid-cols-[7.25rem_minmax(0,1fr)] gap-x-3 gap-y-2 border-y border-separator py-3 text-sm"
                data-test="import-coverage"
            >
                <dt className="font-medium">{t('Included')}</dt>
                <dd className="text-muted">
                    {t(importCoverage[platform].included)}
                </dd>
                <dt className="font-medium">{t('Outside the import')}</dt>
                <dd className="text-muted">
                    {t(importCoverage[platform].excluded)}
                </dd>
            </dl>

            <DropZone
                isDisabled={isUploading}
                onDrop={async (event) => {
                    const item = event.items.find(
                        (dropped) => dropped.kind === 'file',
                    );

                    if (item && item.kind === 'file') {
                        upload(await item.getFile());
                    }
                }}
                className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-separator bg-surface p-8 text-center transition-colors data-[drop-target]:border-accent data-[drop-target]:bg-accent/5"
            >
                <FileUp className="size-8 text-muted" aria-hidden="true" />
                <p className="text-sm text-muted">
                    {t('Drop the CSV file here, or')}
                </p>
                <FileTrigger
                    acceptedFileTypes={['.csv', 'text/csv']}
                    onSelect={(files) => upload(files?.[0])}
                >
                    <Button
                        isPending={isUploading}
                        data-test="import-choose-file"
                    >
                        <Upload className="size-4" />
                        {t('Choose file')}
                    </Button>
                </FileTrigger>
            </DropZone>

            {error && (
                <Alert status="danger" data-test="import-error">
                    <Alert.Indicator />
                    <Alert.Content>
                        <Alert.Description>{error}</Alert.Description>
                    </Alert.Content>
                </Alert>
            )}
        </section>
    );
}

function PreviewStep({
    slug,
    preview,
    platform,
    memberOptions,
    projectOptions,
}: {
    slug: string;
    preview: ImportPreview;
    platform: ImportPlatform;
    memberOptions: SelectOption[];
    projectOptions: SelectOption[];
}) {
    const { t, tc, intlLocale, numberFormat } = useTranslation();
    const { errors } = usePage<{ errors: Record<string, string> }>().props;
    const [members, setMembers] = useState<Record<string, string>>(() =>
        Object.fromEntries(
            preview.members.map((member) => [
                member.key,
                member.memberId === null ? SKIP : String(member.memberId),
            ]),
        ),
    );
    const [billable, setBillable] = useState<Record<string, boolean>>(() =>
        Object.fromEntries(
            preview.projects.map((project) => [project.key, project.billable]),
        ),
    );
    // Drafts for the rates the importer edited, by "project key|member id".
    const [rates, setRates] = useState<Record<string, string>>({});
    const [updateExisting, setUpdateExisting] = useState(false);
    const [projectForRowsWithoutProject, setProjectForRowsWithoutProject] =
        useState(
            preview.projectForRowsWithoutProject === null
                ? SKIP
                : String(preview.projectForRowsWithoutProject),
        );
    const noProjectChoice = (value: string) =>
        value === SKIP ? null : Number(value);
    const [isImporting, setImporting] = useState(false);
    const hours = (seconds: number) =>
        formatDecimalHours(seconds, numberFormat);
    const params = { organization: slug, import: preview.token };
    const rateUnit = `${
        new Intl.NumberFormat(intlLocale, {
            style: 'currency',
            currency: preview.currency,
            currencyDisplay: 'narrowSymbol',
        })
            .formatToParts(0)
            .find((part) => part.type === 'currency')?.value ?? preview.currency
    }/h`;
    const rateKey = (projectKey: string, memberId: number) =>
        `${projectKey}|${memberId}`;
    const rateOf = (projectKey: string, rate: ImportRate) => {
        const key = rateKey(projectKey, rate.memberId);

        return (
            rates[key] ??
            numberInputValue(
                rate.rate === null ? null : rate.rate / 100,
                numberFormat,
            )
        );
    };
    const showsRates = preview.projects.some(
        (project) => billable[project.key] && (project.rates?.length ?? 0) > 0,
    );
    // Projects grouped by client, in the order they appear in the file.
    const clientGroups: {
        client: string | null;
        projects: ImportPreview['projects'];
    }[] = [];

    for (const project of preview.projects) {
        const group = clientGroups.find(
            (candidate) => candidate.client === project.client,
        );

        if (group) {
            group.projects.push(project);
        } else {
            clientGroups.push({ client: project.client, projects: [project] });
        }
    }

    const ratesToImport = preview.projects
        .filter((project) => billable[project.key])
        .flatMap((project) =>
            (project.rates ?? []).map((rate) => ({
                project: project.key,
                member: rate.memberId,
                rate: numberForSubmit(
                    rateOf(project.key, rate),
                    numberFormat,
                    100,
                ),
            })),
        );
    const canRun =
        (preview.importable > 0 ||
            (updateExisting && preview.alreadyImported > 0)) &&
        ratesToImport.every(({ rate }) => typeof rate !== 'string');

    const memberChoices = (next: Record<string, string>) =>
        Object.entries(next).map(([key, member]) => ({ key, member }));

    // Re-plan on the server, so the counts follow the chosen members and project.
    const replan = (nextMembers: Record<string, string>, noProject: string) =>
        router.get(
            show.url(params),
            {
                members: memberChoices(nextMembers),
                project_for_rows_without_project: noProjectChoice(noProject),
            },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                only: ['preview'],
                // Keep each source key with the chosen member when PHP reads the query.
                queryStringArrayFormat: 'indices',
            },
        );

    const chooseMember = (key: string, member: string) => {
        const next = { ...members, [key]: member };
        setMembers(next);
        replan(next, projectForRowsWithoutProject);
    };

    const chooseProjectForRowsWithoutProject = (value: string) => {
        setProjectForRowsWithoutProject(value);
        replan(members, value);
    };

    const runImport = () =>
        router.post(
            run.url(params),
            {
                members: memberChoices(members),
                projects: preview.projects
                    .filter((project) => project.isNew)
                    .map((project) => ({
                        key: project.key,
                        billable: billable[project.key] ?? true,
                    })),
                rates: ratesToImport,
                update_existing: updateExisting,
                project_for_rows_without_project: noProjectChoice(
                    projectForRowsWithoutProject,
                ),
            },
            {
                onStart: () => setImporting(true),
                onFinish: () => setImporting(false),
            },
        );

    return (
        <div className="grid grid-cols-1 gap-8" data-test="import-preview">
            {platform === 'fortnox-tid' && (
                <div>
                    <Button
                        size="sm"
                        variant="secondary"
                        onPress={() =>
                            router.get(show.url(params), { map_columns: 1 })
                        }
                        data-test="import-fortnox-edit-columns"
                    >
                        {t('Change column mapping')}
                    </Button>
                </div>
            )}
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat
                    label={t('Rows in the file')}
                    value={String(preview.rows)}
                />
                <Stat
                    label={t('To import')}
                    value={String(preview.importable)}
                    hint={hours(preview.importableSeconds)}
                />
                <Stat
                    label={t('Skipped')}
                    value={String(preview.skippedCount)}
                />
                <Stat
                    label={t('Period')}
                    value={
                        preview.from && preview.to
                            ? `${preview.from} – ${preview.to}`
                            : '–'
                    }
                    small
                />
            </dl>
            <p className="-mt-5 text-sm text-muted">
                {t(
                    'Times are read in :timezone and dates as :format. Entries that already exist are skipped, so the same file can be imported again.',
                    { timezone: preview.timezone, format: preview.dateFormat },
                )}
                {preview.splitRows > 0 &&
                    ` ${tc(
                        ':count entry exceeds 24 hours and is split at midnight.|:count entries exceed 24 hours and are split at midnight.',
                        preview.splitRows,
                        { count: preview.splitRows },
                    )}`}
                {preview.dateOnlyRows > 0 &&
                    ` ${tc(
                        ':count entry without clock times starts at midnight on its reported date.|:count entries without clock times start at midnight on their reported dates.',
                        preview.dateOnlyRows,
                        { count: preview.dateOnlyRows },
                    )}`}
                {preview.partiallyBillableRows > 0 &&
                    ` ${tc(
                        ':count worklog will be split into billable and non-billable time.|:count worklogs will be split into billable and non-billable time.',
                        preview.partiallyBillableRows,
                        { count: preview.partiallyBillableRows },
                    )}`}
            </p>

            <section className="grid gap-3">
                <Heading
                    variant="small"
                    title={t('People')}
                    description={t(
                        preview.members.some((member) => member.email === null)
                            ? 'People without an email address are matched only when their name is unique. Check the matches and choose a member or skip their time.'
                            : 'Members are matched on email. Choose a member for anyone else, or skip their time.',
                    )}
                />
                <ul className="grid gap-3">
                    {preview.members.map((member) => (
                        <li
                            key={member.key}
                            className="grid gap-3 rounded-2xl bg-surface p-4 shadow-surface sm:grid-cols-[1fr_minmax(0,18rem)] sm:items-end"
                            data-test="import-member"
                        >
                            <div className="min-w-0">
                                <p className="truncate font-medium">
                                    {member.name}
                                </p>
                                <p className="truncate text-sm text-muted">
                                    {member.email && `${member.email} · `}
                                    {!member.email &&
                                        member.sourceUserId &&
                                        `${t(sourceIdentifierLabels[platform] ?? 'Person ID :id', { id: member.sourceUserId })} · `}
                                    {tc(
                                        ':count entry|:count entries',
                                        member.entries,
                                        { count: member.entries },
                                    )}{' '}
                                    · {hours(member.seconds)}
                                </p>
                            </div>
                            <SelectField
                                name={`member-${member.key}`}
                                label={t('Time goes to')}
                                options={[
                                    { value: SKIP, label: t('Skip') },
                                    ...memberOptions,
                                ]}
                                value={members[member.key] ?? SKIP}
                                onChange={(value) =>
                                    chooseMember(member.key, value)
                                }
                                className="min-w-0"
                                data-test="import-member-select"
                            />
                            {/* Negative ids are pending invitations. */}
                            {Number(members[member.key]) < 0 && (
                                <p
                                    className="text-sm text-muted sm:col-span-2"
                                    data-test="import-member-invited"
                                >
                                    {t(
                                        'The invited person is added to the organization when importing, so the time can be put on them. They sign in with their invitation as usual.',
                                    )}
                                </p>
                            )}
                        </li>
                    ))}
                </ul>
            </section>

            <section className="grid gap-3">
                <Heading
                    variant="small"
                    title={t('Projects')}
                    description={t(
                        "Projects are matched on client and name. New projects are created as public; choose whether their time is billable and each person's hourly rate.",
                    )}
                />
                {clientGroups.map((group) => {
                    const seconds = group.projects.reduce(
                        (sum, project) => sum + project.seconds,
                        0,
                    );

                    return (
                        <section
                            key={group.client ?? ''}
                            className="grid gap-2"
                            data-test="import-client"
                        >
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1">
                                <h3 className="font-semibold">
                                    {group.client ?? t('No client')}
                                </h3>
                                {group.client !== null &&
                                    preview.newClients.includes(
                                        group.client,
                                    ) && (
                                        <Chip
                                            size="sm"
                                            color="accent"
                                            variant="soft"
                                        >
                                            {t('New client')}
                                        </Chip>
                                    )}
                                <span className="text-sm text-muted">
                                    {tc(
                                        ':count project|:count projects',
                                        group.projects.length,
                                        { count: group.projects.length },
                                    )}{' '}
                                    · {hours(seconds)}
                                </span>
                            </div>
                            <ul className="grid gap-2">
                                {group.projects.map((project) => (
                                    <li
                                        key={project.key}
                                        className="grid gap-3 rounded-2xl bg-surface p-4 shadow-surface"
                                        data-test="import-project"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                            <div className="min-w-0">
                                                <p className="flex flex-wrap items-center gap-2">
                                                    <span className="truncate font-medium">
                                                        {project.name}
                                                    </span>
                                                    {project.isNew ? (
                                                        <Chip
                                                            size="sm"
                                                            color="accent"
                                                            variant="soft"
                                                        >
                                                            {t('New')}
                                                        </Chip>
                                                    ) : project.isArchived ? (
                                                        <Chip
                                                            size="sm"
                                                            color="warning"
                                                            variant="soft"
                                                        >
                                                            {t('Archived')}
                                                        </Chip>
                                                    ) : (
                                                        <Chip
                                                            size="sm"
                                                            variant="soft"
                                                        >
                                                            {t('Exists')}
                                                        </Chip>
                                                    )}
                                                </p>
                                                <p className="truncate text-sm text-muted">
                                                    {tc(
                                                        ':count entry|:count entries',
                                                        project.entries,
                                                        {
                                                            count: project.entries,
                                                        },
                                                    )}{' '}
                                                    · {hours(project.seconds)}
                                                </p>
                                            </div>
                                            <Switch
                                                isSelected={
                                                    billable[project.key] ??
                                                    false
                                                }
                                                isDisabled={!project.isNew}
                                                onChange={(value) =>
                                                    setBillable({
                                                        ...billable,
                                                        [project.key]: value,
                                                    })
                                                }
                                                data-test="import-project-billable"
                                            >
                                                <Switch.Content>
                                                    <Switch.Control>
                                                        <Switch.Thumb />
                                                    </Switch.Control>
                                                    <Label className="text-sm">
                                                        {t('Billable')}
                                                    </Label>
                                                </Switch.Content>
                                            </Switch>
                                        </div>
                                        {billable[project.key] &&
                                            project.rates &&
                                            project.rates.length > 0 && (
                                                <div
                                                    className="rounded-xl bg-surface-secondary px-3 pt-2 pb-1"
                                                    data-test="import-rates"
                                                >
                                                    <p className="flex justify-between text-xs font-medium text-muted">
                                                        <span>
                                                            {t('Person')}
                                                        </span>
                                                        <span>
                                                            {t('Hourly rate')}
                                                        </span>
                                                    </p>
                                                    <ul className="divide-y divide-separator dark:divide-field-border">
                                                        {project.rates.map(
                                                            (rate) => (
                                                                <ImportRateRow
                                                                    key={
                                                                        rate.memberId
                                                                    }
                                                                    rate={rate}
                                                                    value={rateOf(
                                                                        project.key,
                                                                        rate,
                                                                    )}
                                                                    unit={
                                                                        rateUnit
                                                                    }
                                                                    onChange={(
                                                                        value,
                                                                    ) =>
                                                                        setRates(
                                                                            {
                                                                                ...rates,
                                                                                [rateKey(
                                                                                    project.key,
                                                                                    rate.memberId,
                                                                                )]:
                                                                                    value,
                                                                            },
                                                                        )
                                                                    }
                                                                />
                                                            ),
                                                        )}
                                                    </ul>
                                                </div>
                                            )}
                                    </li>
                                ))}
                            </ul>
                        </section>
                    );
                })}
            </section>

            {preview.rowsWithoutProject > 0 && (
                <section
                    className="grid gap-3"
                    data-test="import-rows-without-project"
                >
                    <Heading
                        variant="small"
                        title={t('Rows without a project')}
                        description={tc(
                            ':count row in the file has no project. Choose a project to put it on, or skip it.|:count rows in the file have no project. Choose a project to put them on, or skip them.',
                            preview.rowsWithoutProject,
                            { count: preview.rowsWithoutProject },
                        )}
                    />
                    <SelectField
                        name="project_for_rows_without_project"
                        label={t('Put them on')}
                        options={[
                            { value: SKIP, label: t('Skip') },
                            ...projectOptions,
                        ]}
                        value={projectForRowsWithoutProject}
                        onChange={chooseProjectForRowsWithoutProject}
                        className="min-w-0 sm:max-w-sm"
                        data-test="import-rows-without-project-select"
                    />
                </section>
            )}

            {showsRates && (
                <p className="-mt-5 text-sm text-muted">
                    {t(
                        "An empty rate follows the usual order: the person's rate on the project, the project's rate, the person's rate in the organization, then the organization's default. Changed rates are saved as the person's rate on the project, so time reported later gets the same rate.",
                    )}
                </p>
            )}

            {preview.alreadyImported > 0 && (
                <Checkbox
                    isSelected={updateExisting}
                    onChange={setUpdateExisting}
                    className="items-start rounded-2xl bg-surface p-4 shadow-surface"
                    data-test="import-update-existing"
                >
                    <Checkbox.Content className="items-start">
                        <Checkbox.Control className="mt-0.5">
                            <Checkbox.Indicator />
                        </Checkbox.Control>
                        <span className="grid gap-0.5">
                            <Label className="font-medium">
                                {tc(
                                    'Update the rate and billable setting of :count already imported entry|Update the rate and billable setting of :count already imported entries',
                                    preview.alreadyImported,
                                    { count: preview.alreadyImported },
                                )}
                            </Label>
                            <span className="text-sm text-muted">
                                {t(
                                    'Only entries an earlier import created from the same rows. Time reported in the app is never changed.',
                                )}
                            </span>
                        </span>
                    </Checkbox.Content>
                </Checkbox>
            )}

            {preview.skippedCount > 0 && (
                <section className="grid gap-3">
                    <Heading
                        variant="small"
                        title={t('Skipped rows')}
                        description={t(
                            'These rows are not imported. Fix them in Clockify and import again, or add them by hand.',
                        )}
                    />
                    <ul className="grid gap-1 text-sm">
                        {preview.skippedReasons.map(({ reason, count }) => (
                            <li key={reason} className="flex gap-2">
                                <span className="w-10 shrink-0 text-right font-medium tabular-nums">
                                    {formatNumber(count, numberFormat)}
                                </span>
                                <span>{reason}</span>
                            </li>
                        ))}
                    </ul>
                    <SkippedList
                        rows={preview.skipped}
                        total={preview.skippedCount}
                    />
                </section>
            )}

            {errors.import && (
                <Alert status="danger">
                    <Alert.Indicator />
                    <Alert.Content>
                        <Alert.Description>{errors.import}</Alert.Description>
                    </Alert.Content>
                </Alert>
            )}

            <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap justify-end gap-2 border-t border-separator bg-background/90 px-4 py-3 backdrop-blur md:bottom-4 md:mx-0 md:rounded-2xl md:border md:shadow-surface">
                <Button
                    variant="tertiary"
                    onPress={() => router.delete(destroy.url(params))}
                    data-test="import-cancel"
                >
                    {t('Cancel')}
                </Button>
                <Button
                    onPress={runImport}
                    isPending={isImporting}
                    isDisabled={!canRun}
                    data-test="import-run"
                >
                    {preview.importable === 0 && preview.alreadyImported > 0
                        ? tc(
                              'Update :count entry|Update :count entries',
                              preview.alreadyImported,
                              { count: preview.alreadyImported },
                          )
                        : tc(
                              'Import :count entry|Import :count entries',
                              preview.importable,
                              { count: preview.importable },
                          )}
                </Button>
            </div>
        </div>
    );
}

function ImportResultSummary({
    result,
    slug,
}: {
    result: ImportResult;
    slug: string;
}) {
    const { t, tc, numberFormat } = useTranslation();

    return (
        <section className="grid gap-3" data-test="import-result">
            <Alert status="success">
                <Alert.Indicator />
                <Alert.Content>
                    <Alert.Title>
                        {result.created === 0 && result.updated > 0
                            ? tc(
                                  ':count entry updated.|:count entries updated.',
                                  result.updated,
                                  { count: result.updated },
                              )
                            : `${tc(
                                  ':count entry imported.|:count entries imported.',
                                  result.created,
                                  { count: result.created },
                              )} (${formatDecimalHours(result.seconds, numberFormat)})`}
                    </Alert.Title>
                    <Alert.Description>
                        {result.created > 0 &&
                            result.updated > 0 &&
                            `${tc(
                                ':count entry updated.|:count entries updated.',
                                result.updated,
                                { count: result.updated },
                            )} `}
                        {t(':clients new clients and :projects new projects.', {
                            clients: formatNumber(
                                result.clientsCreated,
                                numberFormat,
                            ),
                            projects: formatNumber(
                                result.projectsCreated,
                                numberFormat,
                            ),
                        })}{' '}
                        {result.from && result.to && (
                            <Link
                                href={reportSummary(slug, {
                                    query: {
                                        period: 'custom',
                                        from: result.from,
                                        to: result.to,
                                        group: 'project',
                                        subgroup: 'member',
                                    },
                                })}
                                className="font-medium underline"
                            >
                                {t('See the report for the period')}
                            </Link>
                        )}
                    </Alert.Description>
                </Alert.Content>
            </Alert>
            {result.skippedCount > 0 && (
                <SkippedList
                    rows={result.skipped}
                    total={result.skippedCount}
                />
            )}
            <p className="text-sm">
                <Link href={edit(slug)} className="text-accent underline">
                    {t('Back to the organization')}
                </Link>
            </p>
        </section>
    );
}

/**
 * A member with time on a billable project and their hourly rate, prefilled from the rate order.
 * A changed rate is saved as the member's rate on the project.
 */
function ImportRateRow({
    rate,
    value,
    unit,
    onChange,
}: {
    rate: ImportRate;
    value: string;
    unit: string;
    onChange: (value: string) => void;
}) {
    const { t, tc, numberFormat } = useTranslation();

    const amount = numberForSubmit(value, numberFormat, 100);
    const isChanged = typeof amount === 'number' && amount !== rate.defaultRate;

    return (
        <li className="flex items-center gap-3 py-2" data-test="import-rate">
            <Avatar size="sm" className="shrink-0">
                {rate.avatar && <Avatar.Image src={rate.avatar} alt="" />}
                <PersonAvatarFallback name={rate.name} />
            </Avatar>
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{rate.name}</p>
                <p className="truncate text-xs text-muted">
                    {tc(':count entry|:count entries', rate.entries, {
                        count: rate.entries,
                    })}{' '}
                    · {formatDecimalHours(rate.seconds, numberFormat)}
                </p>
            </div>
            <div className="grid justify-items-end gap-1">
                <NumberInputField
                    hideLabel
                    label={t('Hourly rate for :name', { name: rate.name })}
                    value={value}
                    onChange={onChange}
                    suffix={unit}
                    placeholder="–"
                    className="w-36"
                    inputClassName="min-w-0 text-right"
                    data-test="import-rate-input"
                />
                {isChanged && (
                    <span className="text-xs text-accent-soft-foreground">
                        {t('Saved as the rate on the project')}
                    </span>
                )}
            </div>
        </li>
    );
}

function SkippedList({
    rows,
    total,
}: {
    rows: SkippedImportRow[];
    total: number;
}) {
    const { t, tc } = useTranslation();

    return (
        <details className="rounded-2xl bg-surface p-4 text-sm shadow-surface">
            <summary className="cursor-pointer font-medium">
                {tc('Show :count skipped row|Show :count skipped rows', total, {
                    count: total,
                })}
            </summary>
            <ul className="mt-3 grid gap-2" data-test="import-skipped">
                {rows.map((row) => (
                    <li key={`${row.line}-${row.reason}`} className="grid">
                        <span className="text-muted tabular-nums">
                            {t('Line :line', { line: row.line })}
                            {row.date && ` · ${row.date}`}
                            {row.user && ` · ${row.user}`}
                            {row.project && ` · ${row.project}`}
                        </span>
                        <span>{row.reason}</span>
                    </li>
                ))}
                {total > rows.length && (
                    <li className="text-muted">
                        {t('… and :count more.', {
                            count: total - rows.length,
                        })}
                    </li>
                )}
            </ul>
        </details>
    );
}

function Stat({
    label,
    value,
    hint,
    small = false,
}: {
    label: string;
    value: string;
    hint?: string;
    small?: boolean;
}) {
    return (
        <div className="grid content-start gap-1 rounded-2xl bg-surface p-4 shadow-surface">
            <dt className="text-sm text-muted">{label}</dt>
            <dd
                className={
                    small ? 'text-sm font-semibold' : 'text-xl font-semibold'
                }
            >
                {value}
            </dd>
            {hint && <dd className="text-xs text-muted">{hint}</dd>}
        </div>
    );
}
