import { Button, Table } from '@heroui/react';
import type { SortDescriptor } from '@heroui/react';
import { usePage } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import {
    ColumnOrderStatus,
    ReorderableColumnHeader,
    columnOrderHeaderClassName,
    useColumnOrder,
} from '@/components/reorderable-column-header';
import { ProjectDot } from '@/components/project-dot';
import { ExportMenu } from '@/components/reports/export-menu';
import { MobileReportEntries } from '@/components/reports/mobile-report-entries';
import { TimeEntryTags } from '@/components/time/time-entry-tags';
import { ReportFilterBar } from '@/components/reports/report-filter-bar';
import { ReportLayout } from '@/components/reports/report-layout';
import { ReportMemberName } from '@/components/reports/report-member-name';
import { ReportStats } from '@/components/reports/report-stats';
import { useReportNavigation } from '@/hooks/use-report-navigation';
import { formatMoney } from '@/lib/format';
import { useTranslation } from '@/lib/i18n';
import { formatNumber } from '@/lib/number-format';
import { reportMemberAvatars } from '@/lib/reports';
import { formatDate, formatDuration, timeOf } from '@/lib/time';
import type {
    Paginated,
    ReportAbilities,
    ReportFilterValues,
    ReportOptions,
    ReportRow,
    ReportTotals,
} from '@/types';

type Props = {
    filters: ReportFilterValues;
    options: ReportOptions;
    abilities: ReportAbilities;
    currency: string;
    weekStartsOn: number;
    entries: Paginated<ReportRow>;
    totals: ReportTotals;
};

type SortKey = ReportFilterValues['sort'];

const defaultColumnOrder = [
    'member',
    'project',
    'description',
    'duration',
    'amount',
] as const;
type DetailedColumn = (typeof defaultColumnOrder)[number];

const columnLabels: Record<DetailedColumn, string> = {
    member: 'Member',
    project: 'Project',
    description: 'Description',
    duration: 'Hours',
    amount: 'Amount',
};

const paginationRowClassName =
    'grid grid-cols-[minmax(2.25rem,1fr)_auto_minmax(2.25rem,1fr)] items-center gap-3';

function DetailedReportPagination({
    entries,
    onPageChange,
}: {
    entries: Paginated<ReportRow>;
    onPageChange: (page: number) => void;
}) {
    const { t, numberFormat } = useTranslation();
    const rowRef = useRef<HTMLDivElement>(null);
    const labeledRowRef = useRef<HTMLDivElement>(null);
    const [iconOnly, setIconOnly] = useState(true);

    useLayoutEffect(() => {
        const row = rowRef.current;
        const labeledRow = labeledRowRef.current;

        if (!row || !labeledRow) {
            return;
        }

        // Compare with the full row so both labels fit around the centered count.
        const update = () => {
            setIconOnly(
                row.getBoundingClientRect().width <
                    labeledRow.getBoundingClientRect().width,
            );
        };
        const observer = new ResizeObserver(update);
        observer.observe(row);
        observer.observe(labeledRow);
        update();

        return () => observer.disconnect();
    }, []);

    const previous = t('Previous');
    const next = t('Next');
    const range = t(':first–:last of :count entries', {
        first: formatNumber(entries.from ?? 0, numberFormat),
        last: formatNumber(entries.to ?? 0, numberFormat),
        count: entries.total,
    });

    const renderControls = (compact: boolean) => (
        <>
            <Button
                variant="secondary"
                size="sm"
                className="justify-self-start"
                aria-label={previous}
                isIconOnly={compact}
                isDisabled={entries.current_page <= 1}
                onPress={() => onPageChange(entries.current_page - 1)}
            >
                <ChevronLeft className="size-4" aria-hidden />
                {!compact && previous}
            </Button>
            <span className="text-center [overflow-wrap:anywhere] text-muted">
                {range}
            </span>
            <Button
                variant="secondary"
                size="sm"
                className="justify-self-end"
                aria-label={next}
                isIconOnly={compact}
                isDisabled={entries.current_page >= entries.last_page}
                onPress={() => onPageChange(entries.current_page + 1)}
            >
                {!compact && next}
                <ChevronRight className="size-4" aria-hidden />
            </Button>
        </>
    );

    return (
        <nav
            className="relative text-sm max-md:px-4 max-md:pt-4"
            aria-label={t('Pagination')}
        >
            <div ref={rowRef} className={paginationRowClassName}>
                {renderControls(iconOnly)}
            </div>
            <div
                className="invisible absolute inset-x-0 top-0 h-0 overflow-hidden"
                aria-hidden
                inert
            >
                <div
                    ref={labeledRowRef}
                    className={`${paginationRowClassName} w-max`}
                >
                    {renderControls(false)}
                </div>
            </div>
        </nav>
    );
}

export default function ReportsDetailed({
    filters,
    options,
    abilities,
    currency,
    weekStartsOn,
    entries,
    totals,
}: Props) {
    const { t, intlLocale, numberFormat } = useTranslation();
    const { user } = usePage().props.auth;
    const avatars = reportMemberAvatars(options.members, user);
    const order = useColumnOrder({
        storageKey: `timereport:report-detailed-column-order:${user.id}`,
        defaultOrder: defaultColumnOrder,
        isVisible: (column) =>
            (column !== 'member' || abilities.canViewTeam) &&
            (column !== 'amount' || abilities.canViewAmounts),
    });

    const navigation = useReportNavigation('detailed', filters);
    const visit = navigation.apply;

    const sortDescriptor: SortDescriptor = {
        column: filters.sort,
        direction: filters.direction === 'asc' ? 'ascending' : 'descending',
    };

    const renderCell = (column: DetailedColumn, entry: ReportRow) => {
        switch (column) {
            case 'member':
                return (
                    <ReportMemberName
                        name={entry.memberName}
                        avatar={avatars.get(String(entry.userId))}
                    />
                );
            case 'project':
                return (
                    <span className="flex items-center gap-2">
                        <ProjectDot color={entry.project.color} />
                        <span>
                            {entry.project.name}
                            {entry.project.clientName && (
                                <span className="block text-xs text-muted">
                                    {entry.project.clientName}
                                </span>
                            )}
                        </span>
                    </span>
                );
            case 'description':
                return (
                    <>
                        <span className="line-clamp-2">
                            {entry.description}
                        </span>
                        <TimeEntryTags tags={entry.tags} />
                    </>
                );
            case 'duration':
                return (
                    <>
                        {formatDuration(entry.durationSeconds)}
                        {!entry.isBillable && (
                            <span className="block text-xs text-muted">
                                {t('Non-billable')}
                            </span>
                        )}
                    </>
                );
            case 'amount':
                return entry.amount !== null && entry.amount > 0
                    ? formatMoney(entry.amount, currency, numberFormat)
                    : '–';
        }
    };

    return (
        <ReportLayout
            current="detailed"
            filters={filters}
            actions={<ExportMenu type="detailed" filters={filters} />}
            mobileControls={{
                navigation,
                options,
                weekStartsOn,
                seconds: totals.seconds,
            }}
        >
            <ReportFilterBar
                filters={filters}
                options={options}
                weekStartsOn={weekStartsOn}
                apply={visit}
            />

            <ReportStats totals={totals} currency={currency} />

            <MobileReportEntries
                filters={filters}
                entries={entries}
                abilities={abilities}
                avatars={avatars}
                currency={currency}
                onSort={visit}
            />

            <Table className="max-md:hidden">
                <ColumnOrderStatus announcement={order.announcement} />
                <Table.ScrollContainer>
                    <Table.Content
                        aria-label={t('Detailed')}
                        className="min-w-[760px]"
                        sortDescriptor={sortDescriptor}
                        onSortChange={(descriptor) =>
                            visit({
                                sort: descriptor.column as SortKey,
                                direction:
                                    descriptor.direction === 'ascending'
                                        ? 'asc'
                                        : 'desc',
                            })
                        }
                        data-test="report-entries"
                    >
                        <Table.Header className={columnOrderHeaderClassName}>
                            <Table.Column
                                allowsSorting
                                id="date"
                                isRowHeader
                                className="text-sm font-medium whitespace-nowrap"
                            >
                                {({ sortDirection }) => (
                                    <Table.SortableColumnHeader
                                        className="gap-1"
                                        sortDirection={sortDirection}
                                    >
                                        {t('Date')}
                                    </Table.SortableColumnHeader>
                                )}
                            </Table.Column>
                            {order.columns.map((column) => {
                                const label = t(columnLabels[column]);
                                const sortable =
                                    column !== 'description' &&
                                    column !== 'amount';

                                return (
                                    <Table.Column
                                        key={column}
                                        id={column}
                                        textValue={label}
                                        aria-label={label}
                                        allowsSorting={sortable}
                                    >
                                        {(header) => (
                                            <ReorderableColumnHeader
                                                order={order}
                                                column={column}
                                                label={label}
                                            >
                                                {sortable ? (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-7 min-w-0 justify-start bg-transparent px-0 text-sm font-medium text-inherit"
                                                        onPress={() =>
                                                            header.sort(
                                                                header.sortDirection ===
                                                                    'ascending'
                                                                    ? 'descending'
                                                                    : 'ascending',
                                                            )
                                                        }
                                                    >
                                                        <Table.SortableColumnHeader
                                                            className="gap-1"
                                                            sortDirection={
                                                                header.sortDirection
                                                            }
                                                        >
                                                            {label}
                                                        </Table.SortableColumnHeader>
                                                    </Button>
                                                ) : undefined}
                                            </ReorderableColumnHeader>
                                        )}
                                    </Table.Column>
                                );
                            })}
                        </Table.Header>
                        <Table.Body
                            renderEmptyState={() => (
                                <p className="p-6 text-center text-sm text-muted">
                                    {t('No time in this period.')}
                                </p>
                            )}
                        >
                            {entries.data.map((entry) => (
                                <Table.Row key={entry.id} id={entry.id}>
                                    <Table.Cell>
                                        <span className="whitespace-nowrap first-letter:uppercase">
                                            {formatDate(entry.date, intlLocale)}
                                        </span>
                                        <span className="block text-xs text-muted tabular-nums">
                                            {timeOf(entry.start)}–
                                            {timeOf(entry.end)}
                                        </span>
                                    </Table.Cell>
                                    {order.columns.map((column) => (
                                        <Table.Cell
                                            key={column}
                                            className={
                                                column === 'amount' ||
                                                column === 'duration'
                                                    ? 'tabular-nums'
                                                    : undefined
                                            }
                                        >
                                            {renderCell(column, entry)}
                                        </Table.Cell>
                                    ))}
                                </Table.Row>
                            ))}
                        </Table.Body>
                    </Table.Content>
                </Table.ScrollContainer>
            </Table>

            {entries.last_page > 1 && (
                <DetailedReportPagination
                    entries={entries}
                    onPageChange={(page) => visit({}, page)}
                />
            )}
            <div className="px-4 pt-6 pb-6 md:hidden">
                <ExportMenu type="detailed" filters={filters} mobile />
            </div>
        </ReportLayout>
    );
}

ReportsDetailed.layout = { width: 'wide' };
