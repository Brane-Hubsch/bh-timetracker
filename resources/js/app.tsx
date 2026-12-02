import { createInertiaApp, router } from '@inertiajs/react';
import { AppProviders } from '@/components/providers/app-providers';
import { initializeTheme } from '@/hooks/use-appearance';
import { createFaviconAnimation } from '@/lib/favicon-animation';
import { detailBackHistoryKey } from '@/lib/detail-navigation';
import {
    settingsVisitOptions,
    syncSettingsBaseUrl,
} from '@/lib/settings-navigation';
import {
    applyThemePreferences,
    DEFAULT_THEME_PREFERENCES,
    watchSystemContrast,
} from '@/lib/theme';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import { setUrlDefaults } from '@/wayfinder';

/**
 * Tenant routes are prefixed with the organization slug; Wayfinder fills it in from the current page.
 */
let currentOrganizationSlug: string | undefined;
const favicon = createFaviconAnimation();
setUrlDefaults(() => ({ current_organization: currentOrganizationSlug }));
// Form posts and partial reloads do not fire "navigate", but can change the theme (e.g. the brand colour).
router.on('success', ({ detail: { page } }) => {
    syncSettingsBaseUrl(page.props._inertiaui_modal);
    applyThemePreferences(page.props.theme ?? DEFAULT_THEME_PREFERENCES);
    favicon.setTimerRunning(Boolean(page.props.timer));
});
router.on('navigate', ({ detail: { page, type } }) => {
    syncSettingsBaseUrl(page.props._inertiaui_modal);
    applyThemePreferences(page.props.theme ?? DEFAULT_THEME_PREFERENCES);
    favicon.setTimerRunning(Boolean(page.props.timer));
    const slug = page.props.currentOrganization?.slug;
    if (
        type === 'visit' &&
        slug &&
        slug === currentOrganizationSlug &&
        (page.component === 'projects/show' ||
            page.component === 'clients/show')
    ) {
        router.remember(true, detailBackHistoryKey);
    }
    if (slug !== currentOrganizationSlug) {
        router.flushAll();
    }
    currentOrganizationSlug = slug;
});

router.on('flash', ({ detail: { flash } }) => {
    if (flash.faviconSpin) {
        favicon.playSave();
    }
});

router.on('start', ({ detail: { visit } }) => {
    if (visit.method !== 'get' && visit.method !== 'query') {
        router.flushAll();
    }
});
router.on('finish', ({ detail: { visit } }) => {
    // Discard any prefetches that started while the write was in flight.
    if (visit.method !== 'get' && visit.method !== 'query') {
        router.flushAll();
    }
});

void createInertiaApp({
    title: (title, page) =>
        [page.props.name, title].filter(Boolean).join(' | '),
    layout: (name) => {
        switch (true) {
            case name.startsWith('auth/'):
            case name === 'onboarding':
            case name === 'error':
                return AuthLayout;
            case name === 'welcome':
                return undefined;
            default:
                return AppLayout;
        }
    },
    strictMode: true,
    withApp(app, { page }) {
        syncSettingsBaseUrl(page.props._inertiaui_modal);
        currentOrganizationSlug = page.props.currentOrganization?.slug;
        favicon.setTimerRunning(Boolean(page.props.timer));

        return <AppProviders locale={page.props.locale}>{app}</AppProviders>;
    },
    progress: {
        color: '#7c3aed',
        delay: 200,
    },
    defaults: {
        // Apply the desktop transition to full page visits. Filters, pagination and writes update directly.
        visitOptions: (href, options) =>
            settingsVisitOptions(href, options) ?? {
                viewTransition:
                    (options.method ?? 'get') === 'get' &&
                    !options.preserveState &&
                    !options.async &&
                    (options.only ?? []).length === 0 &&
                    (options.except ?? []).length === 0 &&
                    window.matchMedia(
                        '(width >= 48rem) and (prefers-reduced-motion: no-preference)',
                    ).matches,
            },
    },
});

// This will set light / dark mode on load...
initializeTheme();
watchSystemContrast();
