import { Button, Drawer, Modal, SearchField, Spinner } from '@heroui/react';
import { Link, router, usePage } from '@inertiajs/react';
import { ChevronRight, Search, X } from 'lucide-react';
import {
    lazy,
    Suspense,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { BottomSheetBackdrop } from '@/components/bottom-sheet-backdrop';
import { LogoImage } from '@/components/logo-image';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useTranslation } from '@/lib/i18n';
import type { SettingsModalPage } from '@/lib/settings-navigation';
import { cn } from '@/lib/utils';
import { home } from '@/routes';
import { settingsCategories } from './settings-categories';

const panels = {
    'settings/profile': lazy(() => import('@/pages/settings/profile')),
    'settings/security': lazy(() => import('@/pages/settings/security')),
    'settings/sidebar': lazy(() => import('@/pages/settings/sidebar')),
    'settings/appearance': lazy(() => import('@/pages/settings/appearance')),
    'settings/ai-connections': lazy(
        () => import('@/pages/settings/ai-connections'),
    ),
    'organizations/index': lazy(() => import('@/pages/organizations/index')),
    'organizations/edit': lazy(() => import('@/pages/organizations/edit')),
    'organizations/export': lazy(() => import('@/pages/organizations/export')),
    'organizations/import': lazy(() => import('@/pages/organizations/import')),
};

export function isSettingsPanel(
    component: string,
): component is keyof typeof panels {
    return Object.hasOwn(panels, component);
}

function SettingsPanel({ page }: { page: SettingsModalPage }) {
    // These props come from the same controller as a direct visit to the page.
    switch (page.component) {
        case 'settings/profile': {
            const Panel = panels['settings/profile'];
            return (
                <Panel
                    {...(page.props as React.ComponentProps<typeof Panel>)}
                />
            );
        }
        case 'settings/security': {
            const Panel = panels['settings/security'];
            return (
                <Panel
                    {...(page.props as React.ComponentProps<typeof Panel>)}
                />
            );
        }
        case 'settings/ai-connections': {
            const Panel = panels['settings/ai-connections'];
            return (
                <Panel
                    {...(page.props as React.ComponentProps<typeof Panel>)}
                />
            );
        }
        case 'organizations/index': {
            const Panel = panels['organizations/index'];
            return (
                <Panel
                    {...(page.props as React.ComponentProps<typeof Panel>)}
                />
            );
        }
        case 'organizations/edit': {
            const Panel = panels['organizations/edit'];
            return (
                <Panel
                    {...(page.props as React.ComponentProps<typeof Panel>)}
                />
            );
        }
        case 'organizations/export': {
            const Panel = panels['organizations/export'];
            return (
                <Panel
                    {...(page.props as React.ComponentProps<typeof Panel>)}
                />
            );
        }
        case 'organizations/import': {
            const Panel = panels['organizations/import'];
            return (
                <Panel
                    {...(page.props as React.ComponentProps<typeof Panel>)}
                />
            );
        }
        case 'settings/sidebar': {
            const Panel = panels['settings/sidebar'];
            return <Panel />;
        }
        case 'settings/appearance': {
            const Panel = panels['settings/appearance'];
            return <Panel />;
        }
    }
}

function revealSetting(root: HTMLElement, selector: string) {
    const match = root.querySelector<HTMLElement>(selector);
    if (!match) return;

    const position = match.getBoundingClientRect();
    const viewport = root.getBoundingClientRect();
    root.scrollTop +=
        position.top - viewport.top - (viewport.height - position.height) / 2;
    const control = match.matches('input,button,select,[role="switch"]')
        ? match
        : match.querySelector<HTMLElement>(
              'button,input:not([type="hidden"]),select,[role="switch"]',
          );

    (control ?? match).focus({ preventScroll: true });
}

function FocusedSetting({ onReady }: { onReady: () => void }) {
    useEffect(onReady, [onReady]);
    return null;
}

export function SettingsOverlay({
    open,
    page,
    fallback,
}: {
    open: boolean;
    page: SettingsModalPage;
    fallback?: ReactNode;
}) {
    const { t, locale } = useTranslation();
    const { can } = usePage().props;
    const { title, organization, categories, activeId } = settingsCategories(
        page,
        can,
    );
    const active = categories.find((category) => category.id === activeId);
    const floating = useMediaQuery(
        '(min-width: 1008px) and (min-height: 688px)',
    );
    const desktop = useMediaQuery('(min-width: 768px)');
    const [query, setQuery] = useState('');
    const [searchOpen, setSearchOpen] = useState(false);
    const [pendingSetting, setPendingSetting] = useState<{
        category: string;
        selector: string;
    } | null>(null);
    const [wasOpen, setWasOpen] = useState(open);
    if (wasOpen !== open) {
        setWasOpen(open);
        if (open) {
            setQuery('');
            setSearchOpen(false);
            setPendingSetting(null);
        }
    }
    const body = useRef<HTMLDivElement>(null);
    const [mobileHeader, setMobileHeader] = useState<HTMLElement | null>(null);
    const navigation = useRef<HTMLElement>(null);
    const searchInput = useRef<HTMLInputElement>(null);
    const displayedSearch = desktop && query.trim() !== '';
    const normalize = (value: string) =>
        value
            .toLocaleLowerCase(locale)
            .normalize('NFD')
            .replace(/\p{Diacritic}/gu, '');
    const words = normalize(query).trim().split(/\s+/);
    const results = query.trim()
        ? categories
              .flatMap((category) => [
                  {
                      category,
                      label: category.label,
                      description: undefined,
                      selector: undefined,
                  },
                  ...(category.fields ?? []).map((field) => ({
                      category,
                      ...field,
                  })),
              ])
              .filter(({ label, category, description }) => {
                  const haystack = normalize(
                      [
                          t(label),
                          t(category.label),
                          description ? t(description) : '',
                      ].join(' '),
                  );
                  return words.every((word) => haystack.includes(word));
              })
        : [];

    useEffect(() => {
        if (!desktop) {
            const strip = navigation.current;
            const tab = strip?.querySelector<HTMLElement>(
                '[aria-current="page"]',
            );
            if (strip && tab) {
                const stripRect = strip.getBoundingClientRect();
                const tabRect = tab.getBoundingClientRect();
                if (
                    tabRect.left < stripRect.left ||
                    tabRect.right > stripRect.right
                ) {
                    strip.scrollLeft += tabRect.left - stripRect.left - 16;
                }
            }
        }
    }, [activeId, desktop]);

    useLayoutEffect(() => {
        if (!mobileHeader) return;

        const rootStyle = document.documentElement.style;
        const measure = () => {
            rootStyle.setProperty(
                '--mobile-settings-header-height',
                `${mobileHeader.getBoundingClientRect().height}px`,
            );
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(mobileHeader, { box: 'border-box' });

        return () => {
            observer.disconnect();
            rootStyle.removeProperty('--mobile-settings-header-height');
        };
    }, [mobileHeader]);

    useLayoutEffect(() => {
        if (!open || !body.current) return;

        body.current.scrollTop = 0;
        body.current.removeAttribute('data-scrolled');
    }, [activeId, displayedSearch, open]);

    const close = () => {
        if (!page.baseUrl) {
            router.visit(home.url());
            return;
        }

        router.replace({
            url: page.baseUrl,
            props: (props) => ({ ...props, _inertiaui_modal: null }),
            preserveScroll: true,
            preserveState: true,
        });
    };

    const clearSearch = () => {
        setQuery('');
        setSearchOpen(false);
    };

    const openSearch = () => {
        // iOS needs the input focused during the tap to show the keyboard.
        flushSync(() => setSearchOpen(true));
        searchInput.current?.focus({ preventScroll: true });
    };

    const selectResult = (result: (typeof results)[number]) => {
        clearSearch();
        if (result.selector) {
            setPendingSetting({
                category: result.category.id,
                selector: result.selector,
            });
        }
        if (result.category.id !== activeId) {
            router.visit(result.category.href, { replace: true });
        }
    };

    const searchField = (autoFocus = false) => (
        <SearchField
            aria-label={t('Search settings')}
            autoFocus={autoFocus}
            value={query}
            onChange={setQuery}
            onSubmit={() => {
                if (results[0]) selectResult(results[0]);
            }}
        >
            <SearchField.Group>
                <SearchField.SearchIcon />
                <SearchField.Input
                    placeholder={t('Search settings')}
                    ref={autoFocus ? searchInput : undefined}
                    enterKeyHint="search"
                />
                <SearchField.ClearButton />
            </SearchField.Group>
        </SearchField>
    );

    const searchResults = () => (
        <div className="grid gap-2" aria-live="polite">
            {query.trim() && results.length === 0 && (
                <p className="px-1 py-3 text-sm text-muted">
                    {t('No settings found')}
                </p>
            )}
            {results.map((result) => (
                <button
                    type="button"
                    key={result.category.id + ':' + result.label}
                    className="flex w-full items-center gap-3 rounded-2xl border border-separator bg-surface p-4 text-left transition-colors hover:bg-default focus-visible:outline-focus"
                    onClick={() => selectResult(result)}
                >
                    <span className="grid flex-1 gap-1">
                        {result.selector && (
                            <span className="text-xs text-muted">
                                {t(result.category.label)}
                            </span>
                        )}
                        <span className="text-sm font-semibold">
                            {t(result.label)}
                        </span>
                        {result.description && (
                            <span className="text-sm text-muted">
                                {t(result.description)}
                            </span>
                        )}
                    </span>
                    <ChevronRight
                        aria-hidden="true"
                        className="size-4 text-muted"
                    />
                </button>
            ))}
        </div>
    );

    const navigationLinks = () =>
        categories.map((category) => (
            <Link
                key={category.id}
                href={category.href}
                replace
                aria-current={activeId === category.id ? 'page' : undefined}
                onClick={clearSearch}
                className={cn(
                    'flex min-w-0 shrink-0 items-center gap-3 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-focus md:rounded-xl md:text-[13px] md:whitespace-normal',
                    'border-b-2 border-transparent aria-[current=page]:border-accent aria-[current=page]:text-accent md:border-0 md:hover:bg-default md:aria-[current=page]:bg-accent-soft md:aria-[current=page]:text-accent-soft-foreground',
                )}
            >
                <category.icon
                    aria-hidden="true"
                    className="hidden size-4 shrink-0 md:block"
                />
                {t(category.label)}
            </Link>
        ));

    return (
        <Modal.Backdrop
            isOpen={open}
            onOpenChange={(isOpen) => open && !isOpen && close()}
            variant={desktop ? 'opaque' : 'transparent'}
            isDismissable={floating}
            className="settings-overlay-backdrop"
        >
            <Modal.Container
                className="settings-overlay-container"
                placement={desktop ? 'auto' : 'bottom'}
            >
                <Modal.Dialog
                    className="settings-overlay-dialog"
                    data-test="settings-overlay"
                >
                    <Modal.Heading className="sr-only">
                        {t(title)}
                    </Modal.Heading>

                    <header
                        ref={
                            categories.length > 1 ? setMobileHeader : undefined
                        }
                        className="shrink-0 border-b border-separator pt-[env(safe-area-inset-top)] md:hidden dark:border-field-border"
                    >
                        <div className="flex min-h-13 items-center gap-1 px-4 py-1">
                            {organization && (
                                <LogoImage
                                    src={organization.logo}
                                    name={organization.name}
                                    size={28}
                                    fit="cover"
                                />
                            )}
                            <div className="min-w-0 flex-1">
                                <div className="text-[19px]/[24px] font-semibold wrap-anywhere">
                                    {t(title)}
                                </div>
                                {organization && (
                                    <div className="truncate text-xs text-muted">
                                        {organization.name}
                                    </div>
                                )}
                            </div>
                            {categories.length > 1 && (
                                <Button
                                    isIconOnly
                                    variant="ghost"
                                    className="size-9 shrink-0"
                                    aria-label={t('Search settings')}
                                    onPress={openSearch}
                                >
                                    <Search
                                        aria-hidden="true"
                                        className="size-5"
                                    />
                                </Button>
                            )}
                            <Modal.CloseTrigger
                                className="static size-9 shrink-0"
                                aria-label={t('Close')}
                            >
                                <X className="size-4" aria-hidden />
                            </Modal.CloseTrigger>
                        </div>
                        {categories.length > 1 && (
                            <nav
                                ref={navigation}
                                aria-label={t(title)}
                                className="settings-tabs flex overflow-x-auto px-3"
                            >
                                {navigationLinks()}
                            </nav>
                        )}
                    </header>

                    {categories.length > 1 && (
                        <aside className="hidden h-full min-h-0 w-[264px] shrink-0 flex-col gap-4 overflow-y-auto border-r border-separator bg-surface-secondary p-4 pt-6 md:flex dark:border-field-border">
                            {organization ? (
                                <div className="flex items-center gap-3">
                                    <LogoImage
                                        src={organization.logo}
                                        name={organization.name}
                                        size={36}
                                        fit="cover"
                                    />
                                    <div className="min-w-0">
                                        <div className="truncate text-sm font-semibold">
                                            {organization.name}
                                        </div>
                                        <div className="text-xs text-muted">
                                            {t(title)}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-lg font-semibold">
                                    {t(title)}
                                </div>
                            )}
                            {searchField()}
                            <nav aria-label={t(title)} className="grid gap-1">
                                {navigationLinks()}
                            </nav>
                        </aside>
                    )}

                    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                        <header className="hidden h-(--settings-overlay-header-height) shrink-0 items-center justify-between gap-3 px-8 pt-7 pb-4 md:flex">
                            <h2 className="text-2xl font-semibold tracking-tight">
                                {t(
                                    displayedSearch
                                        ? 'Search results'
                                        : (active?.label ?? title),
                                )}
                            </h2>
                            <Modal.CloseTrigger
                                className="settings-overlay-close static size-9"
                                aria-label={t('Close')}
                            />
                        </header>
                        <div
                            ref={body}
                            onScroll={({ currentTarget }) =>
                                currentTarget.toggleAttribute(
                                    'data-scrolled',
                                    currentTarget.scrollTop > 0,
                                )
                            }
                            className="settings-overlay-body scroll-fade-y min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pt-4 max-md:animate-none max-md:scrollbar-none max-md:mask-none md:px-8 md:pt-1"
                        >
                            <div className="settings-overlay-content [&>*]:min-w-0">
                                {displayedSearch ? (
                                    searchResults()
                                ) : (
                                    <Suspense
                                        fallback={
                                            <Spinner
                                                aria-label={t('Loading…')}
                                                className="settings-panel-centered"
                                            />
                                        }
                                    >
                                        {fallback ?? (
                                            <SettingsPanel
                                                key={activeId}
                                                page={page}
                                            />
                                        )}
                                        <FocusedSetting
                                            onReady={() => {
                                                const root = body.current;
                                                if (
                                                    root &&
                                                    pendingSetting?.category ===
                                                        activeId
                                                ) {
                                                    revealSetting(
                                                        root,
                                                        pendingSetting.selector,
                                                    );
                                                    setPendingSetting(null);
                                                }
                                            }}
                                        />
                                    </Suspense>
                                )}
                            </div>
                        </div>
                    </div>

                    <BottomSheetBackdrop
                        isOpen={open && searchOpen && !desktop}
                        onOpenChange={(isOpen) => !isOpen && clearSearch()}
                    >
                        <Drawer.Content placement="bottom">
                            <Drawer.Dialog
                                className="max-h-[80dvh]"
                                data-test="settings-search-sheet"
                            >
                                <Drawer.Handle />
                                <Drawer.Header className="flex-row items-center justify-between">
                                    <Drawer.Heading>
                                        {t('Search settings')}
                                    </Drawer.Heading>
                                    <Drawer.CloseTrigger
                                        className="static shrink-0"
                                        aria-label={t('Close')}
                                    >
                                        <X className="size-4" aria-hidden />
                                    </Drawer.CloseTrigger>
                                </Drawer.Header>
                                <Drawer.Body className="grid content-start gap-3">
                                    {searchField(true)}
                                    {searchResults()}
                                </Drawer.Body>
                            </Drawer.Dialog>
                        </Drawer.Content>
                    </BottomSheetBackdrop>
                </Modal.Dialog>
            </Modal.Container>
        </Modal.Backdrop>
    );
}
