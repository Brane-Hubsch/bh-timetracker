import { Button, Input, Label, TextField } from '@heroui/react';
import { useState } from 'react';
import { useTranslation } from '@/lib/i18n';
import { parseDuration } from '@/lib/time';

const EXAMPLES = ['1,5', '1:30', '90m', '2h 15m', '45 min'];

/**
 * Try the same duration parser the time entry form uses: type a duration the way you would say it.
 */
export function DurationPlayground() {
    const { t } = useTranslation();
    const [value, setValue] = useState('1,5');
    const seconds = parseDuration(value);
    const isValid = seconds !== null && seconds > 0 && seconds <= 24 * 3600;
    const minutes = isValid ? Math.round(seconds / 60) : 0;

    return (
        <div className="grid grid-cols-1 gap-8 rounded-3xl border border-border bg-surface p-6 shadow-surface sm:p-10 lg:grid-cols-2 lg:items-center">
            <div className="min-w-0 space-y-4">
                <p className="text-sm font-semibold text-accent">
                    {t('Try it')}
                </p>
                <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                    {t('Write time the way you say it.')}
                </h2>
                <p className="text-pretty text-muted">
                    {t(
                        'One and a half hours, half past one or ninety minutes: the form understands them all. Pick a start time and the end time fills itself in.',
                    )}
                </p>
            </div>

            <div className="min-w-0 space-y-4">
                <TextField
                    value={value}
                    onChange={setValue}
                    className="grid w-full gap-2"
                    aria-describedby="duration-playground-result"
                >
                    <Label>{t('Duration')}</Label>
                    <Input className="h-14 w-full text-2xl font-semibold tabular-nums" />
                </TextField>

                <div className="flex flex-wrap gap-2">
                    {EXAMPLES.map((example) => (
                        <Button
                            key={example}
                            size="sm"
                            variant={
                                example === value ? 'primary' : 'secondary'
                            }
                            onPress={() => setValue(example)}
                        >
                            {example}
                        </Button>
                    ))}
                </div>

                <p
                    id="duration-playground-result"
                    aria-live="polite"
                    className="flex min-h-16 items-center gap-3 rounded-2xl bg-accent-soft px-5 py-4 text-accent-soft-foreground"
                >
                    {isValid ? (
                        <>
                            <span className="text-3xl font-semibold tabular-nums">
                                {t(':hours h :minutes min', {
                                    hours: Math.floor(minutes / 60),
                                    minutes: minutes % 60,
                                })}
                            </span>
                            <span className="text-sm">
                                {t('ready to save.')}
                            </span>
                        </>
                    ) : (
                        <span className="text-sm">
                            {t('Hmm, try something like 1,5 or 1:30.')}
                        </span>
                    )}
                </p>
            </div>
        </div>
    );
}
