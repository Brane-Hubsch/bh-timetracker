import { router } from '@inertiajs/react';

export const detailBackHistoryKey = 'detail:has-previous-page';

type NavigationHistory = {
    currentEntry: { index: number } | null;
    entries: () => { url: string | null }[];
};

export function goBackFromDetail(fallback: string) {
    const { navigation } = window as Window & {
        navigation?: NavigationHistory;
    };
    const previousUrl =
        navigation?.entries()[(navigation.currentEntry?.index ?? 0) - 1]?.url;
    const previous = previousUrl ? new URL(previousUrl) : null;
    const organizationPath = new URL(fallback, window.location.origin).pathname
        .split('/')
        .slice(0, 2)
        .join('/');
    const hasPreviousPage =
        (previous?.origin === window.location.origin &&
            (previous.pathname === organizationPath ||
                previous.pathname.startsWith(`${organizationPath}/`))) ||
        router.restore<boolean>(detailBackHistoryKey);

    if (hasPreviousPage) {
        window.history.back();
    } else {
        router.visit(fallback, { replace: true });
    }
}
