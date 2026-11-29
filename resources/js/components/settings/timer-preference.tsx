import { Description, Label, Switch } from '@heroui/react';
import { useForm, usePage } from '@inertiajs/react';
import Heading from '@/components/heading';
import { useTranslation } from '@/lib/i18n';
import { update } from '@/routes/profile/timer';

export function TimerPreference() {
    const { t } = useTranslation();
    const { timerEnabled } = usePage().props;
    const form = useForm({ timer_enabled: timerEnabled });

    return (
        <section className="grid gap-3" data-setting="timer">
            <Heading variant="small" title={t('Timer')} />
            <div className="grid gap-4 rounded-2xl border border-separator bg-surface p-4">
                <Switch
                    aria-label={t('Use the timer')}
                    isSelected={
                        form.processing ? form.data.timer_enabled : timerEnabled
                    }
                    onChange={(enabled) => {
                        form.setData('timer_enabled', enabled);
                        form.submit(update(), { preserveScroll: true });
                    }}
                    isDisabled={form.processing}
                    className="w-full items-start"
                >
                    <Switch.Content className="w-full justify-between gap-4">
                        <span className="grid gap-0.5">
                            <Label>{t('Use the timer')}</Label>
                            <Description>
                                {t('Start and stop a timer to track time.')}
                            </Description>
                        </span>
                        <Switch.Control className="shrink-0">
                            <Switch.Thumb />
                        </Switch.Control>
                    </Switch.Content>
                </Switch>
                {form.errors.timer_enabled && (
                    <p role="alert" className="text-sm text-danger">
                        {form.errors.timer_enabled}
                    </p>
                )}
            </div>
        </section>
    );
}
