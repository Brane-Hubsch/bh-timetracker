import type { Auth } from '@/types/auth';
import type {
    Organization,
    OrganizationPermissions,
} from '@/types/organizations';

declare global {
    interface Window {
        /** Fades out the startup splash once it has shown for its minimum time (splash.blade.php). */
        hideSplash?: () => void;
        /** Mobile browser installation event retained by the initial HTML. */
        pwaInstallPrompt?: Event & {
            prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
        };
    }
}

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            locale: string;
            numberFormat:
                | import('@/lib/number-format').NumberFormatPreference
                | null;
            auth: Auth;
            sidebarOpen: boolean;
            sidebarHiddenItems: string[] | null;
            sidebarOrder: string[] | null;
            currentOrganization: Organization | null;
            timerEnabled: boolean;
            _inertiaui_modal?:
                | import('@/lib/settings-navigation').SettingsModalPage
                | null;
            organizations: Organization[];
            /** Permissions in the current organization. */
            can: OrganizationPermissions | null;
            /** The signed-in person's running timer, in any of their organizations. */
            timer: import('@/types/time').RunningTimer | null;
            /** Theme, accent colour and contrast to render with. */
            theme: import('@/lib/theme').ThemePreferences;
            [key: string]: unknown;
        };
        flashDataType: {
            toast?: import('@/types/ui').FlashToast;
            faviconSpin?: boolean;
            importResult?: import('@/types/imports').ImportResult;
            projectImportResult?: import('@/types/imports').ProjectImportResult;
        };
        layoutProps: {
            width: import('@/types/ui').ContentWidth;
            compact: boolean;
        };
    }
}

declare module 'react-aria-components' {
    interface RouterConfig {
        routerOptions: import('@inertiajs/core').VisitOptions;
    }
}
