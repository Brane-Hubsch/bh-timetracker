import { Button, Drawer, Label, Switch } from '@heroui/react';
import { useForm } from '@inertiajs/react';
import { X } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { TextInputField } from '@/components/form/text-input-field';
import {
    SideDrawer,
    SideDrawerBody,
    SideDrawerFooter,
    sideDrawerFormClass,
} from '@/components/side-drawer';
import { useOverlayData } from '@/hooks/use-overlay-data';
import { useTranslation } from '@/lib/i18n';
import { store, update } from '@/routes/organizations/absence-types';
import type { AbsenceTypeOption } from '@/types';

export type OrganizationAbsenceType = AbsenceTypeOption & { active: boolean };
type Editor = 'new' | OrganizationAbsenceType;

const description =
    'Choose which absence types can be reported in this organization. Inactive types remain in the history.';

export function AbsenceTypeManager({
    organizationSlug,
    types,
}: {
    organizationSlug: string;
    types: OrganizationAbsenceType[];
}) {
    const { t } = useTranslation();
    const [editor, setEditor] = useState<Editor | null>(null);
    const displayedEditor = useOverlayData(editor);

    return (
        <section className="grid gap-4" aria-label={t('Absence types')}>
            <h2 className="text-xl font-semibold tracking-tight md:hidden">
                {t('Absence types')}
            </h2>
            <p className="text-sm text-muted">{t(description)}</p>
            <div>
                <Button size="sm" onPress={() => setEditor('new')}>
                    {t('Add absence type')}
                </Button>
            </div>
            <ul className="divide-y divide-separator overflow-hidden rounded-2xl bg-surface shadow-surface dark:divide-field-border dark:bg-surface-secondary">
                {types.map((type) => (
                    <li
                        key={type.value}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                    >
                        <div className="min-w-0 wrap-break-word">
                            <span>{type.label}</span>
                            {!type.active && (
                                <span className="block text-xs text-muted">
                                    {t('Inactive')}
                                </span>
                            )}
                        </div>
                        <Button
                            size="sm"
                            variant="ghost"
                            className="shrink-0"
                            aria-label={t('Edit absence type :name', {
                                name: type.label,
                            })}
                            onPress={() => setEditor(type)}
                        >
                            {t('Edit')}
                        </Button>
                    </li>
                ))}
            </ul>
            <SideDrawer
                isOpen={editor !== null}
                onOpenChange={(open) => !open && setEditor(null)}
                title={
                    displayedEditor === 'new'
                        ? t('Add absence type')
                        : t('Edit absence type')
                }
                headerActions={
                    <Drawer.CloseTrigger
                        className="static shrink-0 md:hidden"
                        aria-label={t('Close')}
                    >
                        <X className="size-4" aria-hidden />
                    </Drawer.CloseTrigger>
                }
            >
                {displayedEditor && (
                    <AbsenceTypeForm
                        key={
                            displayedEditor === 'new'
                                ? displayedEditor
                                : displayedEditor.value
                        }
                        editor={displayedEditor}
                        organizationSlug={organizationSlug}
                        onSaved={() => setEditor(null)}
                    />
                )}
            </SideDrawer>
        </section>
    );
}

function AbsenceTypeForm({
    editor,
    organizationSlug,
    onSaved,
}: {
    editor: Editor;
    organizationSlug: string;
    onSaved: () => void;
}) {
    const { t } = useTranslation();
    const editing = editor !== 'new';
    const form = useForm({
        name: editing ? editor.label : '',
        active: editing ? editor.active : true,
    });

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (form.processing) return;

        const route = editing
            ? update({ organization: organizationSlug, type: editor.value })
            : store({ organization: organizationSlug });

        form.submit(route, { preserveScroll: true, onSuccess: onSaved });
    };

    return (
        <form className={sideDrawerFormClass} onSubmit={submit}>
            <SideDrawerBody>
                <TextInputField
                    name="name"
                    label={t('Name')}
                    value={form.data.name}
                    onChange={(name) => {
                        form.setData('name', name);
                        form.clearErrors('name');
                    }}
                    error={form.errors.name}
                    isRequired
                />
                {editing && (
                    <div className="grid gap-1">
                        <Switch
                            isSelected={form.data.active}
                            onChange={(active) =>
                                form.setData('active', active)
                            }
                        >
                            <Switch.Content>
                                <Switch.Control>
                                    <Switch.Thumb />
                                </Switch.Control>
                                <Label>{t('Available when reporting')}</Label>
                            </Switch.Content>
                        </Switch>
                        <p className="text-sm text-muted">
                            {t('Inactive types remain in the history.')}
                        </p>
                    </div>
                )}
            </SideDrawerBody>
            <SideDrawerFooter>
                <Button
                    type="submit"
                    className="max-md:w-full"
                    isDisabled={!form.data.name.trim()}
                    isPending={form.processing}
                >
                    {editing ? t('Save') : t('Add')}
                </Button>
            </SideDrawerFooter>
        </form>
    );
}
