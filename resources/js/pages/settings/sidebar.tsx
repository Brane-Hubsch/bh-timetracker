import { Label, Switch } from '@heroui/react';
import { Head, usePage } from '@inertiajs/react';
import { Plus, Search } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { ReorderableList } from '@/components/reorderable-list';
import {
    useSidebarOrder,
    useSidebarSettings,
} from '@/hooks/use-sidebar-settings';
import { useTranslation } from '@/lib/i18n';
import { useMainNavigation } from '@/lib/navigation';
import { cn } from '@/lib/utils';

const cardClass =
    'divide-y divide-separator rounded-xl border border-separator bg-surface dark:divide-field-border';

function SidebarSetting({
    title,
    icon: Icon,
    visible,
    onChange,
    grip,
    available = true,
}: {
    title: string;
    icon: LucideIcon;
    visible: boolean;
    onChange: (visible: boolean) => void;
    grip?: ReactNode;
    available?: boolean;
}) {
    const { t } = useTranslation();

    return (
        <div
            className={cn(
                'flex items-center gap-3 pe-4',
                grip ? 'ps-3' : 'ps-4',
            )}
        >
            {grip && (
                <div className={cn(!visible && '[&_svg]:opacity-65')}>
                    {grip}
                </div>
            )}
            <Switch
                className="min-w-0 flex-1"
                isSelected={available && visible}
                isDisabled={!available}
                onChange={onChange}
            >
                <Switch.Content className="min-h-14 w-full justify-between gap-3">
                    <Label
                        className={cn(
                            'flex min-w-0 items-center gap-3 text-sm font-medium',
                            visible ? 'text-foreground' : 'text-muted',
                        )}
                    >
                        <Icon aria-hidden="true" className="size-4 shrink-0" />
                        <span className="truncate">{t(title)}</span>
                    </Label>
                    <Switch.Control className="shrink-0">
                        <Switch.Thumb />
                    </Switch.Control>
                </Switch.Content>
            </Switch>
        </div>
    );
}

export default function Sidebar() {
    const { t } = useTranslation();
    const { currentOrganization } = usePage().props;
    const items = useMainNavigation();
    const { isVisible, setVisible } = useSidebarSettings();
    const { order, byTitle, move } = useSidebarOrder(items);

    return (
        <>
            <Head title={t('Sidebar')} />

            <section className="grid gap-6">
                <p className="text-sm text-muted">
                    {t(
                        'Choose which links appear in your sidebar and in what order.',
                    )}
                </p>

                <div className={cardClass} data-setting="sidebar-search">
                    <SidebarSetting
                        title="Search"
                        icon={Search}
                        visible={isVisible('Search')}
                        onChange={(visible) => setVisible('Search', visible)}
                    />
                </div>

                {order.length > 0 && (
                    <ReorderableList
                        key={JSON.stringify([
                            currentOrganization?.id,
                            items.map(({ title }) => title),
                        ])}
                        items={order}
                        move={move}
                        label={t('Menu links')}
                        showGrips
                        className={cardClass}
                        rowClassName="first:rounded-t-xl last:rounded-b-xl data-[lifted=true]:rounded-xl data-[lifted=true]:bg-surface"
                        renderItem={(title, grip) => (
                            <SidebarSetting
                                title={title}
                                icon={byTitle.get(title)!.icon}
                                visible={isVisible(title)}
                                onChange={(visible) =>
                                    setVisible(title, visible)
                                }
                                grip={grip}
                            />
                        )}
                    />
                )}

                <div className={cardClass} data-setting="sidebar-add">
                    <SidebarSetting
                        title="Add"
                        icon={Plus}
                        available={Boolean(currentOrganization)}
                        visible={isVisible('Add')}
                        onChange={(visible) => setVisible('Add', visible)}
                    />
                </div>
            </section>
        </>
    );
}
