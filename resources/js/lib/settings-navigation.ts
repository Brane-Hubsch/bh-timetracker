import type { VisitOptions } from '@inertiajs/core';

export type SettingsModalPage = {
    baseUrl: string;
    url: string;
    component: string;
    props: Record<string, unknown>;
};

let settingsBaseUrl: string | undefined;

export function syncSettingsBaseUrl(
    modal: SettingsModalPage | null | undefined,
) {
    settingsBaseUrl = modal?.baseUrl;
}

export function settingsBaseHeaders(baseUrl = settingsBaseUrl) {
    return baseUrl ? { 'X-InertiaUI-Modal-Base-Url': baseUrl } : undefined;
}

export function settingsVisitOptions(
    href: string | URL,
    options: VisitOptions,
): VisitOptions | undefined {
    if (typeof window === 'undefined') return;

    const current = new URL(window.location.href);
    const destination = new URL(href, current);
    if (
        destination.origin !== current.origin ||
        !destination.pathname.startsWith('/settings/')
    ) {
        return;
    }

    const base = settingsBaseUrl ?? current.pathname + current.search;
    const read = (options.method ?? 'get') === 'get';
    return {
        headers: { ...options.headers, ...settingsBaseHeaders(base) },
        ...((settingsBaseUrl && options.only?.length) ||
        (read && !options.except?.length)
            ? {
                  only: [
                      ...new Set([...(options.only ?? []), '_inertiaui_modal']),
                  ],
              }
            : {}),
        // Inertia links explicitly pass false for GETs. Settings visits preserve
        // the workspace page and its scroll while replacing the panel.
        preserveState: read ? true : (options.preserveState ?? true),
        preserveScroll: read ? true : (options.preserveScroll ?? true),
        viewTransition: false,
    };
}
