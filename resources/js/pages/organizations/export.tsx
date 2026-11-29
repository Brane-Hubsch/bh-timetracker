import { Button, buttonVariants, Card, Spinner } from '@heroui/react';
import { Form, Head, usePoll } from '@inertiajs/react';
import { Download } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from '@/lib/i18n';
import { index } from '@/routes/organizations';
import { download, store } from '@/routes/organizations/export';

type Props = {
    organization: { name: string; slug: string };
    exportRequest: {
        id: string;
        status: 'pending' | 'ready' | 'failed';
        expiresAt: string;
    } | null;
    exportError?: string | null;
};

export default function OrganizationExport({
    organization,
    exportRequest,
    exportError,
}: Props) {
    const { t, intlLocale } = useTranslation();
    const { start, stop } = usePoll(
        3000,
        { only: ['_inertiaui_modal'] },
        { autoStart: false },
    );
    const pending = exportRequest?.status === 'pending';
    const ready = !exportError && exportRequest?.status === 'ready';
    const failed = exportRequest?.status === 'failed';

    useEffect(() => {
        if (pending) start();

        return stop;
    }, [pending, start, stop]);

    const expiresAt = ready
        ? new Intl.DateTimeFormat(intlLocale, {
              dateStyle: 'medium',
              timeStyle: 'short',
          }).format(new Date(exportRequest.expiresAt))
        : null;

    return (
        <>
            <Head title={t('organization-settings.export')} />

            <Card data-setting="organization-export" tabIndex={-1}>
                <Card.Header className="gap-1">
                    <Card.Title>{t('Organization data')}</Card.Title>
                    <Card.Description>
                        {t(
                            'Export your organization’s history and settings in a ZIP file with JSON, a time entry CSV and uploaded organization images.',
                        )}
                    </Card.Description>
                    <Card.Description>
                        {t(
                            'The file may contain personal data and hourly rates.',
                        )}
                    </Card.Description>
                </Card.Header>

                <Card.Content>
                    <div
                        aria-live="polite"
                        aria-atomic="true"
                        className={
                            ready || failed || exportError ? 'mb-4' : undefined
                        }
                    >
                        {pending && (
                            <div className="flex items-start gap-3">
                                <Spinner
                                    size="sm"
                                    className="mt-0.5"
                                    aria-hidden
                                />
                                <div className="text-sm">
                                    <p className="font-medium">
                                        {t('Preparing your export…')}
                                    </p>
                                    <p className="text-muted">
                                        {t(
                                            'You can leave this page and come back when the file is ready.',
                                        )}
                                    </p>
                                </div>
                            </div>
                        )}

                        {ready && (
                            <div className="text-sm">
                                <p className="font-medium">
                                    {t('Your export is ready')}
                                </p>
                                <p className="text-muted">
                                    {t('Available to download until :date.', {
                                        date: expiresAt ?? '',
                                    })}
                                </p>
                            </div>
                        )}

                        {(failed || exportError) && (
                            <p className="text-sm text-danger">
                                {exportError ??
                                    t('The export failed. Please try again.')}
                            </p>
                        )}
                    </div>

                    {!pending && (
                        <div className="flex flex-wrap items-center gap-2">
                            {ready && (
                                <a
                                    href={download.url({
                                        organization: organization.slug,
                                        export: exportRequest.id,
                                    })}
                                    className={buttonVariants({
                                        variant: 'primary',
                                    })}
                                >
                                    <Download
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    {t('Download ZIP')}
                                </a>
                            )}
                            <Form {...store.form(organization.slug)}>
                                {({ processing }) => (
                                    <Button
                                        type="submit"
                                        variant={
                                            ready ? 'secondary' : 'primary'
                                        }
                                        isPending={processing}
                                    >
                                        {t(
                                            ready
                                                ? 'Create a new export'
                                                : 'Create export',
                                        )}
                                    </Button>
                                )}
                            </Form>
                        </div>
                    )}
                </Card.Content>
            </Card>
        </>
    );
}

OrganizationExport.layout = {
    breadcrumbs: [{ title: 'Organizations', href: index() }],
};
