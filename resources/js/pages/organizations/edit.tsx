import {
    Avatar,
    Button,
    Chip,
    Description,
    ComboBox,
    Dropdown,
    Input,
    Label,
    ListBox,
    Separator,
} from '@heroui/react';
import { Form, Head, router, usePage } from '@inertiajs/react';
import { EllipsisVertical, Mail, UserPlus, X } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import DeleteOrganizationModal from '@/components/delete-organization-modal';
import { ImageUploadField } from '@/components/form/image-upload-field';
import { NumberInputField } from '@/components/form/number-input-field';
import { SelectField } from '@/components/form/select-field';
import { TextInputField } from '@/components/form/text-input-field';
import Heading from '@/components/heading';
import { HolidayManager } from '@/components/organizations/holiday-manager';
import type { OrganizationHoliday } from '@/components/organizations/holiday-manager';
import InviteMemberModal from '@/components/invite-member-modal';
import { RateField } from '@/components/rate-field';
import { AccentPicker } from '@/components/theme-pickers';
import { useInitials } from '@/hooks/use-initials';
import { useOpenFromQuery } from '@/hooks/use-open-from-query';
import { useOverlayData } from '@/hooks/use-overlay-data';
import { useTranslation } from '@/lib/i18n';
import { numberForSubmit, numberInputValue } from '@/lib/number-format';
import type { AccentName } from '@/lib/theme';
import { index, update } from '@/routes/organizations';
import {
    destroy as destroyLogo,
    update as updateLogo,
} from '@/routes/organizations/logo';
import { destroy as destroyInvitation } from '@/routes/organizations/invitations';
import {
    deactivate as deactivateMember,
    destroy as destroyMember,
    rate as updateMemberRate,
    reactivate as reactivateMember,
    update as updateMember,
} from '@/routes/organizations/members';
import type {
    OrganizationInvitation,
    OrganizationMember,
    OrganizationPermissions,
    OrganizationSettings,
    RoleOption,
} from '@/types';

type Props = {
    section: 'general' | 'time' | 'members' | 'holidays' | 'manage';
    organization: OrganizationSettings;
    members: OrganizationMember[];
    invitations: OrganizationInvitation[];
    permissions: OrganizationPermissions;
    availableRoles: RoleOption[];
    /** From this year on; for owners and admins only. */
    holidays: OrganizationHoliday[] | null;
    holidayYears: number[];
};

const currencies = ['SEK', 'EUR', 'NOK', 'DKK', 'USD', 'GBP'];

export default function OrganizationEdit({
    section,
    organization,
    members,
    invitations,
    permissions,
    availableRoles,
    holidays,
    holidayYears,
}: Props) {
    const { t, numberFormat } = useTranslation();
    const general = section === 'general';
    const people = section === 'members';
    const getInitials = useInitials();
    const [isInviteOpen, setInviteOpen] = useState(false);
    const [pendingAccent, setPendingAccent] = useState<{
        value: AccentName | null;
    } | null>(null);
    const accent = pendingAccent ? pendingAccent.value : organization.accent;
    const accentDescriptionId = useId();
    useOpenFromQuery('invite', () =>
        setInviteOpen(people && permissions.canCreateInvitation),
    );
    const [isDeleteOpen, setDeleteOpen] = useState(false);
    const [memberToRemove, setMemberToRemove] =
        useState<OrganizationMember | null>(null);
    const [invitationToCancel, setInvitationToCancel] =
        useState<OrganizationInvitation | null>(null);
    const removeTarget = useOverlayData(memberToRemove);
    const cancelTarget = useOverlayData(invitationToCancel);
    const [isProcessing, setProcessing] = useState(false);
    const [isUploadingLogo, setUploadingLogo] = useState(false);
    const { errors } = usePage<{ errors: Record<string, string> }>().props;
    const logoVisit = {
        preserveScroll: true,
        onStart: () => setUploadingLogo(true),
        onFinish: () => setUploadingLogo(false),
    };

    const timezones = useMemo(() => Intl.supportedValuesOf('timeZone'), []);

    const visitAndClose = (
        url: Parameters<typeof router.visit>[0],
        close: () => void,
    ) => {
        router.visit(url, {
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onFinish: () => {
                setProcessing(false);
                close();
            },
        });
    };

    function saveAccent(value: AccentName | null) {
        const next = value === 'violet' ? null : value;
        if (pendingAccent || next === accent) return;

        setPendingAccent({ value: next });
        router.patch(
            update.url(organization.slug),
            { section: 'accent', accent: next },
            {
                preserveScroll: true,
                onFinish: () => setPendingAccent(null),
            },
        );
    }

    const changeRole = (member: OrganizationMember, role: string) => {
        router.visit(updateMember([organization.slug, member.id]), {
            data: { role },
            preserveScroll: true,
        });
    };

    return (
        <>
            <Head title={organization.name} />

            {general && permissions.canUpdateOrganization && (
                <section className="grid gap-3" data-test="organization-logo">
                    <Heading
                        variant="small"
                        title={t('Logo')}
                        description={t(
                            'Shown in the organization switcher and on PDF reports.',
                        )}
                    />
                    <div className="rounded-2xl border border-separator bg-surface p-4">
                        <ImageUploadField
                            label={t('Logo')}
                            shape="square"
                            fit="cover"
                            src={organization.logo}
                            name={organization.name}
                            canRemove={organization.logo !== null}
                            onSelect={(image) =>
                                router.post(
                                    updateLogo.url(organization.slug),
                                    { image },
                                    {
                                        ...logoVisit,
                                        forceFormData: true,
                                    },
                                )
                            }
                            onRemove={() =>
                                router.delete(
                                    destroyLogo.url(organization.slug),
                                    logoVisit,
                                )
                            }
                            isPending={isUploadingLogo}
                            error={errors.image}
                        />
                    </div>
                </section>
            )}

            {(general || section === 'time') &&
                permissions.canUpdateOrganization && (
                    <section className="grid gap-3">
                        {general && (
                            <Heading
                                variant="small"
                                title={t('Organization details')}
                            />
                        )}
                        <div className="grid gap-4 rounded-2xl border border-separator bg-surface p-4">
                            <Form
                                {...update.form(organization.slug)}
                                options={{ preserveScroll: true }}
                                transform={(data) =>
                                    general
                                        ? data
                                        : {
                                              ...data,
                                              default_hourly_rate:
                                                  numberForSubmit(
                                                      String(
                                                          data.default_hourly_rate ??
                                                              '',
                                                      ),
                                                      numberFormat,
                                                      100,
                                                  ),
                                              workday_hours: numberForSubmit(
                                                  String(
                                                      data.workday_hours ?? '',
                                                  ),
                                                  numberFormat,
                                              ),
                                          }
                                }
                                className="grid gap-4"
                            >
                                {({ errors, processing }) => (
                                    <>
                                        <input
                                            type="hidden"
                                            name="section"
                                            value={general ? 'general' : 'time'}
                                        />
                                        {general ? (
                                            <TextInputField
                                                name="name"
                                                label={t('Organization name')}
                                                defaultValue={organization.name}
                                                error={errors.name}
                                                isRequired
                                                data-test="organization-name-input"
                                            />
                                        ) : (
                                            <div className="grid gap-4">
                                                <div
                                                    role="group"
                                                    aria-label={t('Billing')}
                                                    className="grid min-w-0 items-start gap-3 sm:grid-cols-2 sm:gap-x-4"
                                                >
                                                    <h3 className="text-sm font-semibold sm:col-span-2">
                                                        {t('Billing')}
                                                    </h3>
                                                    <div
                                                        data-setting="currency"
                                                        className="min-w-0"
                                                    >
                                                        <SelectField
                                                            name="currency"
                                                            label={t(
                                                                'Currency',
                                                            )}
                                                            defaultValue={
                                                                organization.currency
                                                            }
                                                            options={currencies.map(
                                                                (code) => ({
                                                                    value: code,
                                                                    label: code,
                                                                }),
                                                            )}
                                                            error={
                                                                errors.currency
                                                            }
                                                        />
                                                    </div>
                                                    <NumberInputField
                                                        name="default_hourly_rate"
                                                        label={`${t('Default hourly rate')} (${organization.currency}/h)`}
                                                        defaultValue={numberInputValue(
                                                            organization.defaultHourlyRate ===
                                                                null
                                                                ? null
                                                                : organization.defaultHourlyRate /
                                                                      100,
                                                            numberFormat,
                                                        )}
                                                        error={
                                                            errors.default_hourly_rate
                                                        }
                                                    />
                                                </div>
                                                <div
                                                    aria-hidden="true"
                                                    className="h-px bg-separator dark:bg-field-border"
                                                />
                                                <div
                                                    role="group"
                                                    aria-label={t('Time')}
                                                    className="grid min-w-0 items-start gap-3 sm:grid-cols-2 sm:gap-x-4"
                                                >
                                                    <h3 className="text-sm font-semibold sm:col-span-2">
                                                        {t('Time')}
                                                    </h3>
                                                    <NumberInputField
                                                        name="workday_hours"
                                                        label={t(
                                                            'Workday length (hours)',
                                                        )}
                                                        defaultValue={numberInputValue(
                                                            organization.workdayHours,
                                                            numberFormat,
                                                        )}
                                                        error={
                                                            errors.workday_hours
                                                        }
                                                        description={t(
                                                            'A full day of absence counts as this many hours.',
                                                        )}
                                                        data-test="organization-workday-hours"
                                                    />
                                                    <div
                                                        data-setting="week-start"
                                                        className="min-w-0"
                                                    >
                                                        <SelectField
                                                            name="week_starts_on"
                                                            label={t(
                                                                'Week starts on',
                                                            )}
                                                            defaultValue={String(
                                                                organization.weekStartsOn,
                                                            )}
                                                            options={[
                                                                {
                                                                    value: '1',
                                                                    label: t(
                                                                        'Monday',
                                                                    ),
                                                                },
                                                                {
                                                                    value: '7',
                                                                    label: t(
                                                                        'Sunday',
                                                                    ),
                                                                },
                                                            ]}
                                                            error={
                                                                errors.week_starts_on
                                                            }
                                                        />
                                                    </div>
                                                    <ComboBox
                                                        data-setting="timezone"
                                                        name="timezone"
                                                        defaultSelectedKey={
                                                            organization.timezone
                                                        }
                                                        isInvalid={Boolean(
                                                            errors.timezone,
                                                        )}
                                                        validationBehavior="aria"
                                                        className="w-full"
                                                    >
                                                        <Label>
                                                            {t('Time zone')}
                                                        </Label>
                                                        <ComboBox.InputGroup>
                                                            <Input />
                                                            <ComboBox.Trigger />
                                                        </ComboBox.InputGroup>
                                                        {errors.timezone && (
                                                            <p className="text-sm text-danger">
                                                                {
                                                                    errors.timezone
                                                                }
                                                            </p>
                                                        )}
                                                        <ComboBox.Popover>
                                                            <ListBox>
                                                                {timezones.map(
                                                                    (
                                                                        timezone,
                                                                    ) => (
                                                                        <ListBox.Item
                                                                            key={
                                                                                timezone
                                                                            }
                                                                            id={
                                                                                timezone
                                                                            }
                                                                            textValue={
                                                                                timezone
                                                                            }
                                                                        >
                                                                            <Label>
                                                                                {
                                                                                    timezone
                                                                                }
                                                                            </Label>
                                                                            <ListBox.ItemIndicator />
                                                                        </ListBox.Item>
                                                                    ),
                                                                )}
                                                            </ListBox>
                                                        </ComboBox.Popover>
                                                    </ComboBox>
                                                </div>
                                            </div>
                                        )}
                                        <div className="flex justify-end">
                                            <Button
                                                type="submit"
                                                isPending={processing}
                                                data-test="organization-save-button"
                                            >
                                                {t('Save')}
                                            </Button>
                                        </div>
                                    </>
                                )}
                            </Form>
                            {general && (
                                <>
                                    <Separator />
                                    <div className="grid gap-2">
                                        <div className="grid gap-0.5">
                                            <Label>{t('Brand colour')}</Label>
                                            <Description
                                                id={accentDescriptionId}
                                            >
                                                {t(
                                                    'Accent colour for everyone in the organization who has not chosen their own under Appearance.',
                                                )}
                                            </Description>
                                        </div>
                                        <AccentPicker
                                            aria-label={t('Brand colour')}
                                            aria-describedby={
                                                accentDescriptionId
                                            }
                                            value={accent ?? 'violet'}
                                            onChange={saveAccent}
                                            isDisabled={pendingAccent !== null}
                                            data-test="organization-accent"
                                        />
                                        {errors.accent && (
                                            <p
                                                role="alert"
                                                className="text-xs text-danger"
                                            >
                                                {errors.accent}
                                            </p>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    </section>
                )}

            {general && !permissions.canUpdateOrganization && (
                <p className="text-sm text-muted">
                    {t('You are a member of this organization.')}
                </p>
            )}

            {people && (
                <section className="grid gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm text-muted">
                            {t('People who can report time here.')}
                        </p>
                        {permissions.canCreateInvitation && (
                            <Button
                                variant="secondary"
                                onPress={() => setInviteOpen(true)}
                                data-test="invite-member-button"
                            >
                                <UserPlus className="size-4" />
                                {t('Invite')}
                            </Button>
                        )}
                    </div>

                    <ul className="divide-y divide-separator rounded-2xl bg-surface shadow-surface">
                        {members.map((member) => (
                            <li
                                key={member.id}
                                data-test="member-row"
                                className="flex flex-wrap items-center justify-between gap-3 p-4"
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    <Avatar size="sm">
                                        {member.avatar && (
                                            <Avatar.Image
                                                src={member.avatar}
                                                alt={member.name}
                                            />
                                        )}
                                        <Avatar.Fallback>
                                            {getInitials(member.name)}
                                        </Avatar.Fallback>
                                    </Avatar>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 truncate font-medium">
                                            {member.name}
                                            {member.is_deactivated && (
                                                <Chip
                                                    size="sm"
                                                    variant="soft"
                                                    color="warning"
                                                >
                                                    {t('Deactivated')}
                                                </Chip>
                                            )}
                                        </div>
                                        <div className="truncate text-sm text-muted">
                                            {member.email}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    {member.role !== 'owner' &&
                                    permissions.canUpdateMember ? (
                                        <SelectField
                                            name={`role-${member.id}`}
                                            label={
                                                <span className="sr-only">
                                                    {t('Role')}
                                                </span>
                                            }
                                            value={member.role}
                                            onChange={(role) =>
                                                changeRole(member, role)
                                            }
                                            options={availableRoles}
                                            className="w-36"
                                            data-test="member-role-trigger"
                                        />
                                    ) : (
                                        <span className="text-sm text-muted">
                                            {member.role_label}
                                        </span>
                                    )}
                                    {permissions.canViewRates &&
                                        permissions.canUpdateMember && (
                                            <RateField
                                                aria-label={t(
                                                    'Hourly rate for :name',
                                                    {
                                                        name: member.name,
                                                    },
                                                )}
                                                rate={member.hourly_rate}
                                                onSave={(rate) =>
                                                    router.visit(
                                                        updateMemberRate([
                                                            organization.slug,
                                                            member.id,
                                                        ]),
                                                        {
                                                            data: {
                                                                hourly_rate:
                                                                    rate,
                                                            },
                                                            preserveScroll: true,
                                                        },
                                                    )
                                                }
                                                className="w-28"
                                            />
                                        )}
                                    {member.role !== 'owner' &&
                                        (permissions.canUpdateMember ||
                                            permissions.canRemoveMember) && (
                                            <Dropdown>
                                                <Button
                                                    isIconOnly
                                                    variant="ghost"
                                                    size="sm"
                                                    aria-label={t(
                                                        'Member actions',
                                                    )}
                                                    data-test="member-actions"
                                                >
                                                    <EllipsisVertical className="size-4" />
                                                </Button>
                                                <Dropdown.Popover placement="bottom end">
                                                    <Dropdown.Menu
                                                        onAction={(key) => {
                                                            if (
                                                                key === 'remove'
                                                            ) {
                                                                setMemberToRemove(
                                                                    member,
                                                                );

                                                                return;
                                                            }

                                                            router.visit(
                                                                (key ===
                                                                    'deactivate'
                                                                    ? deactivateMember
                                                                    : reactivateMember)(
                                                                    [
                                                                        organization.slug,
                                                                        member.id,
                                                                    ],
                                                                ),
                                                                {
                                                                    preserveScroll: true,
                                                                },
                                                            );
                                                        }}
                                                    >
                                                        {permissions.canUpdateMember ? (
                                                            <Dropdown.Item
                                                                id={
                                                                    member.is_deactivated
                                                                        ? 'reactivate'
                                                                        : 'deactivate'
                                                                }
                                                                textValue={t(
                                                                    'Deactivate',
                                                                )}
                                                            >
                                                                <Label>
                                                                    {member.is_deactivated
                                                                        ? t(
                                                                              'Reactivate',
                                                                          )
                                                                        : t(
                                                                              'Deactivate',
                                                                          )}
                                                                </Label>
                                                            </Dropdown.Item>
                                                        ) : null}
                                                        {permissions.canRemoveMember ? (
                                                            <Dropdown.Item
                                                                id="remove"
                                                                textValue={t(
                                                                    'Remove member',
                                                                )}
                                                                variant="danger"
                                                            >
                                                                <Label>
                                                                    {t(
                                                                        'Remove member',
                                                                    )}
                                                                </Label>
                                                            </Dropdown.Item>
                                                        ) : null}
                                                    </Dropdown.Menu>
                                                </Dropdown.Popover>
                                            </Dropdown>
                                        )}
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {people &&
                (permissions.canCreateInvitation ||
                    permissions.canCancelInvitation) && (
                    <section
                        className="grid gap-4"
                        data-setting="invitations"
                        tabIndex={-1}
                    >
                        <Heading
                            variant="small"
                            title={t('Invitations')}
                            description={t(
                                'People who have yet to accept their invitation.',
                            )}
                        />
                        <ul className="divide-y divide-separator rounded-2xl bg-surface shadow-surface">
                            {invitations.length === 0 && (
                                <li className="p-4 text-sm text-muted">
                                    {t('No pending invitations.')}
                                </li>
                            )}
                            {invitations.map((invitation) => (
                                <li
                                    key={invitation.code}
                                    data-test="invitation-row"
                                    className="flex items-center justify-between gap-3 p-4"
                                >
                                    <div className="flex min-w-0 items-center gap-3">
                                        <Mail className="size-4 shrink-0 text-muted" />
                                        <div className="min-w-0">
                                            <div className="truncate font-medium">
                                                {invitation.email}
                                            </div>
                                            <div className="text-sm text-muted">
                                                {invitation.role_label}
                                            </div>
                                        </div>
                                    </div>
                                    {permissions.canCancelInvitation && (
                                        <Button
                                            isIconOnly
                                            variant="ghost"
                                            size="sm"
                                            aria-label={t('Cancel invitation')}
                                            onPress={() =>
                                                setInvitationToCancel(
                                                    invitation,
                                                )
                                            }
                                            data-test="invitation-cancel-button"
                                        >
                                            <X className="size-4" />
                                        </Button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

            {section === 'holidays' && holidays && (
                <HolidayManager
                    organizationSlug={organization.slug}
                    holidays={holidays}
                    years={holidayYears}
                />
            )}

            {section === 'manage' && permissions.canDeleteOrganization && (
                <>
                    <section className="grid gap-4 rounded-2xl border border-danger/30 p-4">
                        <Heading
                            variant="small"
                            title={t('Delete organization')}
                            description={t(
                                'Deletes the organization and all of its data for every member.',
                            )}
                        />
                        <div>
                            <Button
                                variant="danger-soft"
                                onPress={() => setDeleteOpen(true)}
                                data-test="delete-organization-button"
                            >
                                {t('Delete organization')}
                            </Button>
                        </div>
                    </section>
                    <DeleteOrganizationModal
                        organization={organization}
                        isOpen={isDeleteOpen}
                        onOpenChange={setDeleteOpen}
                    />
                </>
            )}

            {people && permissions.canCreateInvitation && (
                <InviteMemberModal
                    organization={organization}
                    availableRoles={availableRoles}
                    isOpen={isInviteOpen}
                    onOpenChange={setInviteOpen}
                />
            )}

            <ConfirmDialog
                isOpen={memberToRemove !== null}
                onOpenChange={(isOpen) => !isOpen && setMemberToRemove(null)}
                title={t('Remove member')}
                confirmLabel={t('Remove member')}
                isPending={isProcessing}
                onConfirm={() =>
                    memberToRemove &&
                    visitAndClose(
                        destroyMember([organization.slug, memberToRemove.id]),
                        () => setMemberToRemove(null),
                    )
                }
                data-test="remove-member-confirm"
            >
                <p className="text-sm">
                    {t(':name will lose access to this organization.', {
                        name: removeTarget?.name ?? '',
                    })}
                </p>
            </ConfirmDialog>

            <ConfirmDialog
                isOpen={invitationToCancel !== null}
                onOpenChange={(isOpen) =>
                    !isOpen && setInvitationToCancel(null)
                }
                title={t('Cancel invitation')}
                confirmLabel={t('Cancel invitation')}
                isPending={isProcessing}
                onConfirm={() =>
                    invitationToCancel &&
                    visitAndClose(
                        destroyInvitation([
                            organization.slug,
                            invitationToCancel.code,
                        ]),
                        () => setInvitationToCancel(null),
                    )
                }
                data-test="cancel-invitation-confirm"
            >
                <p className="text-sm">
                    {t('The invitation to :email will no longer work.', {
                        email: cancelTarget?.email ?? '',
                    })}
                </p>
            </ConfirmDialog>
        </>
    );
}

OrganizationEdit.layout = {
    breadcrumbs: [
        {
            title: 'Organizations',
            href: index(),
        },
    ],
};
