import { Label, Switch, toast } from '@heroui/react';
import { Head, router, usePage } from '@inertiajs/react';
import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import AppearanceTabs from '@/components/appearance-tabs';
import {
    CustomColorPanel,
    CustomColorSwatch,
} from '@/components/custom-color-picker';
import {
    AccentPicker,
    accentLabel,
    ContrastPicker,
    ThemePicker,
} from '@/components/theme-pickers';
import { useAppearance } from '@/hooks/use-appearance';
import { useTranslation } from '@/lib/i18n';
import {
    setSeasonalEffectsEnabled,
    useSeasonalEffectsEnabled,
} from '@/lib/seasonal-effects';
import {
    accentColorsFor,
    applyThemePreferences,
    isCustomAccent,
    themeFor,
} from '@/lib/theme';
import type { ThemePreferences } from '@/lib/theme';
import {
    edit as editAppearance,
    update as updateAppearance,
} from '@/routes/appearance';

function Setting({
    title,
    description,
    children,
    setting,
}: {
    setting?: string;
    title: string;
    description: string;
    children: (descriptionId: string) => ReactNode;
}) {
    const descriptionId = useId();

    return (
        <section
            className="grid gap-3 rounded-2xl border border-separator bg-surface p-4"
            data-setting={setting}
        >
            <div className="grid gap-0.5">
                <h3 className="text-sm font-medium text-foreground">{title}</h3>
                <p id={descriptionId} className="text-xs text-muted">
                    {description}
                </p>
            </div>
            {children(descriptionId)}
        </section>
    );
}

export default function Appearance() {
    const { t } = useTranslation();
    const { theme: saved, currentOrganization } = usePage().props;
    const [preferences, setPreferences] = useState<ThemePreferences>(saved);
    const [isCustomExpanded, setIsCustomExpanded] = useState(false);
    const customPanelId = useId();
    const { resolvedAppearance } = useAppearance();
    const theme = themeFor(preferences.theme);
    const seasonalEffects = useSeasonalEffectsEnabled();
    const customPanelVisible = isCustomExpanded && !theme.accent;
    const accentColor = accentColorsFor(preferences.accent)[resolvedAppearance];

    const save = (changes: Partial<ThemePreferences>) => {
        const next = { ...preferences, ...changes };
        next.accent = next.ownAccent ?? next.organizationAccent;
        setPreferences(next);
        // Show the change at once; the saved values come back with the response.
        applyThemePreferences(next);

        const data: Record<string, string | null> = {};
        if ('theme' in changes) {
            data.theme = next.theme;
        }
        if ('ownAccent' in changes) {
            data.accent = next.ownAccent;
        }
        if ('contrast' in changes) {
            data.contrast = next.contrast;
        }

        router.patch(updateAppearance.url(), data, {
            preserveScroll: true,
            preserveState: true,
            onError: () => {
                setPreferences(saved);
                applyThemePreferences(saved);
            },
        });
    };

    return (
        <>
            <Head title={t('Appearance')} />

            <section className="grid gap-4">
                <p className="text-sm text-muted">
                    {t(
                        'Choose mode, theme and colours. The theme, colour and contrast follow your account.',
                    )}
                </p>

                <Setting
                    title={t('Mode')}
                    description={
                        theme.alwaysDark
                            ? t(
                                  'Saved on this device. :theme is always dark.',
                                  {
                                      theme: t(theme.label),
                                  },
                              )
                            : t('Saved on this device.')
                    }
                >
                    {() => (
                        <AppearanceTabs
                            onChange={() =>
                                toast.success(t('Saved'), { timeout: 2400 })
                            }
                        />
                    )}
                </Setting>

                <Setting
                    setting="theme"
                    title={t('Theme')}
                    description={t('Colours of the background and surfaces.')}
                >
                    {(descriptionId) => (
                        <ThemePicker
                            value={preferences.theme}
                            accent={preferences.accent}
                            onChange={(theme) => {
                                setIsCustomExpanded(false);
                                save({ theme });
                            }}
                            aria-describedby={descriptionId}
                        />
                    )}
                </Setting>

                <Setting
                    setting="accent-colour"
                    title={t('Accent colour')}
                    description={
                        currentOrganization
                            ? t(
                                  "Buttons, selections and links. The organization's colour unless you choose your own.",
                              )
                            : t('Buttons, selections and links.')
                    }
                >
                    {(descriptionId) => (
                        <div className="grid gap-2">
                            <div className="flex items-start gap-2">
                                <AccentPicker
                                    aria-label={t('Accent colour')}
                                    aria-describedby={descriptionId}
                                    value={preferences.ownAccent}
                                    organizationAccent={
                                        currentOrganization
                                            ? preferences.organizationAccent
                                            : undefined
                                    }
                                    onChange={(ownAccent) => {
                                        setIsCustomExpanded(false);
                                        save({ ownAccent });
                                    }}
                                    isDisabled={Boolean(theme.accent)}
                                    data-test="accent-picker"
                                />
                                <CustomColorSwatch
                                    value={accentColor}
                                    panelId={customPanelId}
                                    isSelected={isCustomAccent(
                                        preferences.ownAccent,
                                    )}
                                    isExpanded={customPanelVisible}
                                    isDisabled={Boolean(theme.accent)}
                                    className="size-10 shrink-0 rounded-full p-[3px] data-[selected=true]:border-accent"
                                    onPress={() =>
                                        setIsCustomExpanded(!isCustomExpanded)
                                    }
                                />
                            </div>
                            {customPanelVisible && (
                                <CustomColorPanel
                                    id={customPanelId}
                                    initialValue={accentColor}
                                    onCommit={(ownAccent) => {
                                        if (
                                            ownAccent !== preferences.ownAccent
                                        ) {
                                            save({ ownAccent });
                                        }
                                    }}
                                />
                            )}
                            <p
                                className="text-xs text-muted"
                                aria-live="polite"
                            >
                                {theme.accent
                                    ? t(':theme has its own accent colour.', {
                                          theme: t(theme.label),
                                      })
                                    : preferences.ownAccent === null &&
                                        currentOrganization
                                      ? t("Organization's colour · :color", {
                                            color: t(
                                                accentLabel(
                                                    preferences.organizationAccent,
                                                ),
                                            ),
                                        })
                                      : isCustomAccent(preferences.accent)
                                        ? t('Custom colour · :color', {
                                              color: preferences.accent,
                                          })
                                        : t(accentLabel(preferences.accent))}
                            </p>
                        </div>
                    )}
                </Setting>

                <Setting
                    title={t('Seasonal effects')}
                    description={t(
                        "Snow in December and fireworks from New Year's Eve until 7 January. Saved in this browser and not shown if your device asks for reduced motion.",
                    )}
                >
                    {(descriptionId) => (
                        <Switch
                            isSelected={seasonalEffects}
                            onChange={(enabled) => {
                                setSeasonalEffectsEnabled(enabled);
                                toast.success(t('Saved'), { timeout: 2400 });
                            }}
                            aria-describedby={descriptionId}
                            className="w-fit"
                            data-test="seasonal-effects-switch"
                        >
                            <Switch.Content>
                                <Switch.Control>
                                    <Switch.Thumb />
                                </Switch.Control>
                                <Label>{t('Show seasonal effects')}</Label>
                            </Switch.Content>
                        </Switch>
                    )}
                </Setting>

                <Setting
                    setting="contrast"
                    title={t('Contrast')}
                    description={t(
                        'High contrast gives clearer borders and darker text. The device setting follows your system.',
                    )}
                >
                    {(descriptionId) => (
                        <ContrastPicker
                            value={preferences.contrast}
                            onChange={(contrast) => save({ contrast })}
                            aria-describedby={descriptionId}
                        />
                    )}
                </Setting>
            </section>
        </>
    );
}

Appearance.layout = {
    breadcrumbs: [
        {
            title: 'Appearance',
            href: editAppearance(),
        },
    ],
};
