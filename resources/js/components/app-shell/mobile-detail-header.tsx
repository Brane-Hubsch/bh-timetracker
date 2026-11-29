import { Button, Dropdown, Label } from '@heroui/react';
import {
    Archive,
    ArchiveRestore,
    ArrowLeft,
    Ellipsis,
    Pencil,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { MobilePageHeader } from '@/components/app-shell/mobile-page-header';
import { goBackFromDetail } from '@/lib/detail-navigation';
import { useTranslation } from '@/lib/i18n';

type Props = {
    title: string;
    leading?: ReactNode;
    subtitle?: string;
    fallback: string;
    isArchived: boolean;
    actions?: {
        edit: () => void;
        toggleArchived: () => void;
        editTestId: string;
        archiveTestId: string;
    };
};

export function MobileDetailHeader({
    title,
    leading,
    subtitle,
    fallback,
    isArchived,
    actions,
}: Props) {
    const { t } = useTranslation();
    const ArchiveIcon = isArchived ? ArchiveRestore : Archive;
    const details = [subtitle, isArchived && t('Archived')]
        .filter(Boolean)
        .join(' · ');

    return (
        <MobilePageHeader className="mobile-detail-header flex items-center max-md:pt-[calc(0.25rem+env(safe-area-inset-top))] max-md:pr-3 max-md:pb-1 max-md:pl-2 max-md:shadow-none md:hidden">
            <Button
                isIconOnly
                variant="ghost"
                aria-label={t('Go back')}
                className="size-11 min-w-0 shrink-0 rounded-full p-0"
                onPress={() => goBackFromDetail(fallback)}
            >
                <ArrowLeft aria-hidden="true" className="size-5" />
            </Button>
            <div className="flex min-w-0 flex-1 items-start gap-2 py-0.5">
                {leading && (
                    <span className="flex h-6 shrink-0 items-center">
                        {leading}
                    </span>
                )}
                <div className="min-w-0 flex-1">
                    <h1 className="truncate text-lg/6 font-semibold">
                        {title}
                    </h1>
                    {details && (
                        <p className="truncate text-xs/5 text-muted">
                            {details}
                        </p>
                    )}
                </div>
            </div>
            {actions && (
                <Dropdown>
                    <Button
                        isIconOnly
                        variant="outline"
                        aria-label={t('More actions')}
                        className="relative size-10 min-w-0 shrink-0 overflow-visible rounded-full border-border bg-surface p-0 before:absolute before:-inset-0.5 before:content-['']"
                    >
                        <Ellipsis aria-hidden="true" className="size-4" />
                    </Button>
                    <Dropdown.Popover placement="bottom end">
                        <Dropdown.Menu aria-label={t('More actions')}>
                            <Dropdown.Item
                                id="edit"
                                onAction={actions.edit}
                                data-test={actions.editTestId}
                            >
                                <Pencil aria-hidden="true" className="size-4" />
                                <Label>{t('Edit')}</Label>
                            </Dropdown.Item>
                            <Dropdown.Item
                                id="archive"
                                onAction={actions.toggleArchived}
                                data-test={actions.archiveTestId}
                            >
                                <ArchiveIcon
                                    aria-hidden="true"
                                    className="size-4"
                                />
                                <Label>
                                    {t(isArchived ? 'Restore' : 'Archive')}
                                </Label>
                            </Dropdown.Item>
                        </Dropdown.Menu>
                    </Dropdown.Popover>
                </Dropdown>
            )}
        </MobilePageHeader>
    );
}
