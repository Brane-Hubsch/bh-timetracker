import { Breadcrumbs } from '@heroui/react';
import { AppSidebar } from '@/components/app-shell/app-sidebar';
import { InstallPrompt } from '@/components/app-shell/install-prompt';
import { MobilePageHeaderHost } from '@/components/app-shell/mobile-page-header';
import { SidebarResizeHandle } from '@/components/app-shell/sidebar-resize-handle';
import { CommandPaletteProvider } from '@/components/command-palette';
import { SeasonalEffects } from '@/components/seasonal-effects';
import {
    SettingsOverlay,
    isSettingsPanel,
} from '@/components/settings/settings-overlay';
import { MobileBottomNav } from '@/components/app-shell/mobile-navigation';
import { isPersonalSettings } from '@/components/settings/settings-categories';
import { usePage } from '@inertiajs/react';
import { useLayoutEffect, useMemo, useState, type CSSProperties } from 'react';
import {
    RunningTimerCard,
    useTimerTitle,
} from '@/components/time/running-timer';
import {
    KeyboardShortcutsDialog,
    useKeyboardShortcuts,
} from '@/components/keyboard-shortcuts';
import { useRefreshOnReturn } from '@/hooks/use-refresh-on-return';
import { useOverlayData } from '@/hooks/use-overlay-data';
import { useSyncSidebarSettings } from '@/hooks/use-sidebar-settings';
import { useTranslation } from '@/lib/i18n';
import { cn, toUrl } from '@/lib/utils';
import type { AppLayoutProps, ContentWidth } from '@/types';

const WIDTHS: Record<ContentWidth, string> = {
    default: 'max-w-7xl',
    wide: 'max-w-none',
};

/**
 * Authenticated app shell: sidebar on desktop, bottom navigation on mobile, and the ⌘K
 * command palette. Pages that benefit from wide screens (calendar, reports) set the `wide` width
 * through layout props. The page's data is reloaded when the user comes back after a while.
 */
export default function AppLayout({
    breadcrumbs = [],
    width = 'default',
    compact = false,
    hideMobileNavigation = false,
    children,
}: AppLayoutProps) {
    const { t } = useTranslation();
    const [sidebarWidth, setSidebarWidth] = useState(256);
    const [mobileHeaderHost, setMobileHeaderHost] =
        useState<HTMLDivElement | null>(null);
    // Show time reported elsewhere when the user comes back to the app.
    useRefreshOnReturn();
    useSyncSidebarSettings();
    useTimerTitle();
    useKeyboardShortcuts();
    const page = usePage();
    const hasTimer = Boolean(page.props.timer);
    const standaloneSettings = isSettingsPanel(page.component);
    const standalonePage = useMemo(
        () =>
            standaloneSettings
                ? {
                      baseUrl: '',
                      component: page.component,
                      url: page.url,
                      props: page.props,
                  }
                : null,
        [page.component, page.props, page.url, standaloneSettings],
    );
    const settings = page.props._inertiaui_modal ?? standalonePage;
    const displayedSettings = useOverlayData(settings);

    useLayoutEffect(() => {
        if (!mobileHeaderHost) {
            return;
        }

        const rootStyle = document.documentElement.style;
        const measure = () => {
            rootStyle.setProperty(
                '--mobile-page-header-visible-height',
                `${mobileHeaderHost.getBoundingClientRect().height}px`,
            );
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(mobileHeaderHost, { box: 'border-box' });

        return () => {
            observer.disconnect();
            rootStyle.removeProperty('--mobile-page-header-visible-height');
        };
    }, [mobileHeaderHost]);

    return (
        <CommandPaletteProvider>
            <div
                className={cn(
                    'bg-background max-md:flex max-md:h-dvh max-md:flex-col max-md:overflow-clip md:min-h-svh dark:max-md:bg-(--mobile-scroll-background)',
                    hideMobileNavigation &&
                        'max-md:bg-surface dark:max-md:bg-surface',
                )}
                style={
                    { '--sidebar-width': `${sidebarWidth}px` } as CSSProperties
                }
            >
                <AppSidebar className="fixed inset-y-0 left-0 z-20 hidden w-(--sidebar-width) md:flex" />
                <SidebarResizeHandle
                    width={sidebarWidth}
                    onResize={setSidebarWidth}
                />

                <div className="group/page max-md:flex max-md:min-h-0 max-md:flex-1 max-md:flex-col md:pl-(--sidebar-width)">
                    {/* iOS needs a viewport-attached surface to keep its status-bar blur off the header. */}
                    <div
                        ref={setMobileHeaderHost}
                        className="sticky top-0 z-20 shrink-0 bg-surface md:hidden"
                    />
                    <main
                        scroll-region=""
                        className={cn(
                            'app-page-scroll mx-auto w-full px-4 pt-[calc(1rem+env(safe-area-inset-top))] max-md:min-h-0 max-md:flex-1 max-md:overflow-y-auto md:px-8',
                            WIDTHS[width],
                            compact ? 'md:pt-5 md:pb-4' : 'md:pt-8 md:pb-12',
                            'max-md:group-has-[.mobile-page-header]/page:bg-surface max-md:group-has-[.mobile-page-header]/page:px-0 max-md:group-has-[.mobile-page-header]/page:pt-0 dark:max-md:group-has-[.mobile-page-header]/page:bg-(--mobile-scroll-background)',
                            hideMobileNavigation
                                ? cn(
                                      'dark:max-md:group-has-[.mobile-page-header]/page:bg-surface',
                                      hasTimer
                                          ? 'max-md:pb-[calc(var(--mobile-bottom-inset)+var(--mobile-timer-space)+0.6875rem)]'
                                          : 'max-md:pb-(--mobile-bottom-inset)',
                                  )
                                : hasTimer
                                  ? 'max-md:pb-[6.4375rem] max-md:group-has-[.mobile-page-header]/page:pb-(--mobile-timer-space)'
                                  : 'max-md:pb-[3.4375rem] max-md:group-has-[.mobile-page-header]/page:pb-0',
                        )}
                    >
                        {breadcrumbs.length > 1 && (
                            <Breadcrumbs className="mb-6 hidden md:flex">
                                {breadcrumbs.map((item, index) => (
                                    <Breadcrumbs.Item
                                        key={toUrl(item.href)}
                                        href={
                                            index < breadcrumbs.length - 1
                                                ? toUrl(item.href)
                                                : undefined
                                        }
                                    >
                                        {t(item.title)}
                                    </Breadcrumbs.Item>
                                ))}
                            </Breadcrumbs>
                        )}
                        <MobilePageHeaderHost value={mobileHeaderHost}>
                            {!standaloneSettings && children}
                        </MobilePageHeaderHost>
                    </main>
                </div>

                <RunningTimerCard
                    variant="bar"
                    className={cn(
                        'fixed inset-x-3 bottom-[calc(var(--mobile-bottom-chrome-height)+0.6875rem)] z-30 md:hidden',
                        settings && 'max-md:hidden',
                    )}
                />
                {!hideMobileNavigation && (
                    <MobileBottomNav
                        className={cn('md:hidden', settings && 'max-md:hidden')}
                    />
                )}
                <InstallPrompt />
                <KeyboardShortcutsDialog />
                {displayedSettings && (
                    <SettingsOverlay
                        key={
                            isPersonalSettings(displayedSettings.component)
                                ? 'personal'
                                : 'organization'
                        }
                        open={settings !== null}
                        page={displayedSettings}
                        fallback={standaloneSettings ? children : undefined}
                    />
                )}
                <SeasonalEffects />
            </div>
        </CommandPaletteProvider>
    );
}
