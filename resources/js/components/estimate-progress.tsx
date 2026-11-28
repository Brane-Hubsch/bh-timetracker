import { ProgressBar } from '@heroui/react';
import { formatHours } from '@/lib/format';
import { useTranslation } from '@/lib/i18n';
import { formatNumber } from '@/lib/number-format';

type Props = {
    consumedSeconds: number;
    estimateSeconds: number;
    display?: 'comparison' | 'budget' | 'inline-budget' | 'detail';
};

/**
 * Consumed vs estimate, warning at 80 % and danger at 100 %.
 */
export function EstimateProgress({
    consumedSeconds,
    estimateSeconds,
    display = 'comparison',
}: Props) {
    const { t, numberFormat } = useTranslation();
    const ratio = estimateSeconds > 0 ? consumedSeconds / estimateSeconds : 0;
    const color = ratio >= 1 ? 'danger' : ratio >= 0.8 ? 'warning' : 'accent';
    const estimate = formatHours(estimateSeconds, numberFormat);
    const percent = formatNumber(ratio, numberFormat, {
        style: 'percent',
        maximumFractionDigits: 1,
    });
    const isBudget = display === 'budget';
    const isInlineBudget = display === 'inline-budget';
    const isDetail = display === 'detail';
    const inlineLabel = t(':consumed of :estimate', {
        consumed: percent,
        estimate,
    });
    const labelColor =
        isInlineBudget && color === 'danger'
            ? 'font-medium text-danger'
            : ratio >= 0.8
              ? 'font-medium text-warning'
              : 'text-muted';
    const difference = estimateSeconds - consumedSeconds;

    return (
        <ProgressBar
            aria-label={t(isBudget || isInlineBudget ? 'Budget' : 'Estimate')}
            value={Math.min(ratio * 100, 100)}
            valueLabel={
                isInlineBudget
                    ? inlineLabel
                    : isBudget
                      ? `${estimate}, ${percent}`
                      : undefined
            }
            color={color}
            className={
                isInlineBudget
                    ? 'flex w-full flex-row items-center gap-2.5'
                    : isDetail
                      ? 'flex w-full flex-col items-stretch gap-1'
                      : 'w-full'
            }
        >
            {isDetail ? (
                <div className="flex items-baseline justify-between gap-2 tabular-nums">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="text-3xl/9 font-semibold">
                            {formatHours(consumedSeconds, numberFormat)}
                        </span>
                        <span className="text-sm text-muted">
                            {t('of :estimate', { estimate })}
                        </span>
                    </div>
                    <span className={`shrink-0 text-sm ${labelColor}`}>
                        {percent}
                    </span>
                </div>
            ) : (
                !isInlineBudget && (
                    <div
                        className={`flex justify-between text-xs ${isBudget ? 'gap-1 tabular-nums' : ''}`}
                    >
                        <span>
                            {isBudget
                                ? estimate
                                : t(':consumed of :estimate', {
                                      consumed: formatHours(
                                          consumedSeconds,
                                          numberFormat,
                                      ),
                                      estimate,
                                  })}
                        </span>
                        <span className={labelColor}>{percent}</span>
                    </div>
                )
            )}
            <ProgressBar.Track
                className={
                    isInlineBudget
                        ? 'h-1 min-w-0 flex-1'
                        : isBudget || isDetail
                          ? 'h-1.5'
                          : undefined
                }
            >
                <ProgressBar.Fill />
            </ProgressBar.Track>
            {isInlineBudget && (
                <span className={`shrink-0 text-xs tabular-nums ${labelColor}`}>
                    {inlineLabel}
                </span>
            )}
            {isDetail && (
                <span className="text-xs text-muted">
                    {t(
                        difference < 0
                            ? ':hours over the estimate'
                            : ':hours left in the estimate',
                        {
                            hours: formatHours(
                                Math.abs(difference),
                                numberFormat,
                            ),
                        },
                    )}
                </span>
            )}
        </ProgressBar>
    );
}
