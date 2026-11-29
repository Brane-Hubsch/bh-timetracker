import { Button, Description, Label, Switch } from '@heroui/react';
import { useForm, usePage } from '@inertiajs/react';
import Heading from '@/components/heading';
import { useTranslation } from '@/lib/i18n';
import { update } from '@/routes/profile/timer';

export function TimerPreference() {
    const { t } = useTranslation();
    const { timerEnabled } = usePage().props;
    const form = useForm({ timer_enabled: timerEnabled });

    return (
        <section className="grid gap-4">
            <Heading variant="small" title={t('Timer')} />
            <form
                className="grid gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.submit(update(), { preserveScroll: true });
                }}
            >
                <Switch
                    aria-label={t('Use the timer')}
                    isSelected={form.data.timer_enabled}
                    onChange={(enabled) =>
                        form.setData('timer_enabled', enabled)
                    }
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
                <Button
                    type="submit"
                    isPending={form.processing}
                    className="justify-self-end"
                >
                    {t('Save')}
                </Button>
            </form>
        </section>
    );
}
