import { Head, router } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { MobilePageHeader } from '@/components/app-shell/mobile-page-header';
import Heading from '@/components/heading';
import {
    MobileReportFilters,
    MobileReportFilterSummary,
} from '@/components/reports/mobile-report-filters';
import { ReportPeriodPicker } from '@/components/reports/period-picker';
import { SegmentedControl } from '@/components/segmented-control';
import { useIsDesktop } from '@/hooks/use-media-query';
import type { useReportNavigation } from '@/hooks/use-report-navigation';
import { useTranslation } from '@/lib/i18n';
import { reportQuery } from '@/lib/reports';
import { detailed, summary } from '@/routes/reports';
import type { ReportFilterValues, ReportOptions } from '@/types';

type ReportKind = 'summary' | 'detailed';

type Props = {
    current: ReportKind;
    /** Filters to carry over when switching between summary and detailed. */
    filters: ReportFilterValues;
    actions?: ReactNode;
    mobileControls: {
        navigation: ReturnType<typeof useReportNavigation>;
        options: ReportOptions;
        weekStartsOn: number;
        seconds: number;
    };
    children: ReactNode;
};

/**
 * Title, report type selector and actions shared by all report pages.
 */
export function ReportLayout({
    current,
    filters,
    actions,
    mobileControls,
    children,
}: Props) {
    const { t } = useTranslation();
    const isDesktop = useIsDesktop();

    const titles: Record<ReportKind, string> = {
        summary: t('Summary'),
        detailed: t('Detailed'),
    };

    const options = (['summary', 'detailed'] as const).map((id) => ({
        id,
        label: titles[id],
    }));

    const open = (kind: ReportKind) => {
        const query = reportQuery(mobileControls.navigation.filters);
        const route = kind === 'summary' ? summary : detailed;

        router.get(route.url(undefined, { query }));
    };

    return (
        <>
            <Head title={`${t('Reports')} · ${titles[current]}`} />

            <div className="grid min-w-0 grid-cols-1 md:gap-4">
                {isDesktop ? (
                    <Heading
                        title={t('Reports')}
                        className="items-center max-md:hidden"
                        actions={
                            <div className="flex shrink-0 items-center gap-2">
                                {actions}
                                <SegmentedControl
                                    aria-label={t('Report type')}
                                    className="max-lg:[&_.toggle-button]:px-2"
                                    isAttached
                                    options={options}
                                    value={current}
                                    onChange={open}
                                />
                            </div>
                        }
                    />
                ) : (
                    <MobilePageHeader className="grid grid-cols-1 pb-3! md:hidden">
                        <div className="flex min-h-[38px] min-w-0 items-center gap-2">
                            <div className="min-w-0 flex-1">
                                <h1 className="text-[19px]/[24px] font-semibold">
                                    {t('Reports')}
                                </h1>
                                <MobileReportFilterSummary
                                    filters={mobileControls.navigation.filters}
                                    options={mobileControls.options}
                                />
                            </div>
                            <MobileReportFilters
                                filters={mobileControls.navigation.filters}
                                options={mobileControls.options}
                                seconds={mobileControls.seconds}
                                apply={mobileControls.navigation.apply}
                            />
                            <ReportPeriodPicker
                                mobile
                                className="max-w-[58%] min-w-0"
                                period={filters.period}
                                from={filters.from}
                                to={filters.to}
                                periods={mobileControls.options.periods}
                                weekStartsOn={mobileControls.weekStartsOn}
                                onChange={mobileControls.navigation.apply}
                                onStep={mobileControls.navigation.step}
                            />
                        </div>
                        <SegmentedControl
                            aria-label={t('Report type')}
                            className="[&_.toggle-button]:h-9"
                            fullWidth
                            options={options}
                            value={current}
                            onChange={open}
                        />
                    </MobilePageHeader>
                )}

                <div className="grid min-w-0 grid-cols-1 md:gap-6">
                    {children}
                </div>
            </div>
        </>
    );
}
