import { Head } from '@inertiajs/react';
import { AccessConfirmationMethods } from '@/components/auth/access-confirmation-methods';
import type { AccessConfirmationProps } from '@/components/auth/access-confirmation-methods';
import Heading from '@/components/heading';
import ManagePasskeys from '@/components/manage-passkeys';
import { useTranslation } from '@/lib/i18n';
import { edit } from '@/routes/security';
import type { Passkey } from '@/types/auth';

type Props =
    | { confirmation: AccessConfirmationProps; passkeys?: never }
    | { confirmation?: never; passkeys: Passkey[] };

export default function Security({ confirmation, passkeys }: Props) {
    const { t } = useTranslation();

    return (
        <>
            <Head title={t('Security')} />

            {confirmation ? (
                <section
                    className="settings-panel-centered grid w-full max-w-sm gap-4 rounded-2xl border border-separator bg-surface p-4 max-md:place-self-start dark:[&_.separator]:bg-field-border"
                    data-test="security-confirmation"
                >
                    <Heading
                        variant="small"
                        title={t('Confirm it is you')}
                        description={t('This action needs a recent sign-in.')}
                    />
                    <AccessConfirmationMethods {...confirmation} />
                </section>
            ) : (
                <>
                    <ManagePasskeys passkeys={passkeys} />

                    <p className="text-sm text-muted">
                        {t(
                            'Lost all your passkeys? You can always sign in with an email link and add a new one.',
                        )}
                    </p>
                </>
            )}
        </>
    );
}

Security.layout = {
    breadcrumbs: [
        {
            title: 'Security',
            href: edit(),
        },
    ],
};
