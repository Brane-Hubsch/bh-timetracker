import { buttonVariants } from '@heroui/react';
import { Head, Link } from '@inertiajs/react';
import { AccessConfirmationMethods } from '@/components/auth/access-confirmation-methods';
import type { AccessConfirmationProps } from '@/components/auth/access-confirmation-methods';
import { useTranslation } from '@/lib/i18n';
import { edit as editProfile } from '@/routes/profile';

export default function ConfirmAccess(props: AccessConfirmationProps) {
    const { t } = useTranslation();

    return (
        <>
            <Head title={t('Confirm it is you')} />
            <AccessConfirmationMethods {...props} />

            <Link
                href={editProfile()}
                replace
                className={buttonVariants({
                    variant: 'ghost',
                    fullWidth: true,
                })}
            >
                {t('Back to settings')}
            </Link>
        </>
    );
}

ConfirmAccess.layout = {
    title: 'Confirm it is you',
    description: 'This action needs a recent sign-in.',
};
