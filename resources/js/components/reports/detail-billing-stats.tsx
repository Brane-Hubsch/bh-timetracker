import { formatDecimalHours, formatMoney } from '@/lib/format';
import { useTranslation } from '@/lib/i18n';
import type { ReportTotals } from '@/types';

export function DetailBillingStats({
    totals,
    currency,
}: {
    totals: Pick<ReportTotals, 'billableSeconds' | 'amount'>;
    currency: string;
}) {
    const { t, numberFormat } = useTranslation();

    return (
        <dl className="grid grid-cols-2 gap-3">
            <div className="min-w-0">
                <dt className="text-xs/5 text-muted">{t('Billable hours')}</dt>
                <dd className="text-base/6 font-semibold break-words tabular-nums">
                    {formatDecimalHours(totals.billableSeconds, numberFormat)}
                </dd>
            </div>
            {totals.amount !== null && (
                <div className="min-w-0">
                    <dt className="text-xs/5 text-muted">
                        {t('Billable amount')}
                    </dt>
                    <dd className="text-base/6 font-semibold break-words tabular-nums">
                        {formatMoney(totals.amount, currency, numberFormat)}
                    </dd>
                </div>
            )}
        </dl>
    );
}
