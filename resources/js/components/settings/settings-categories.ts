import {
    Archive,
    Building2,
    CalendarDays,
    Clock3,
    Download,
    KeyRound,
    Link2,
    Palette,
    PanelLeft,
    Settings2,
    ShieldCheck,
    UserRound,
    UsersRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { SettingsModalPage } from '@/lib/settings-navigation';
import { edit as editAiConnections } from '@/routes/ai-connections';
import { edit as editAppearance } from '@/routes/appearance';
import {
    edit as editOrganization,
    index as organizations,
} from '@/routes/organizations';
import { show as exportOrganization } from '@/routes/organizations/export';
import { create as importOrganization } from '@/routes/organizations/import';
import { edit as editProfile } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import { edit as editSidebar } from '@/routes/sidebar';
import type { Organization, OrganizationPermissions } from '@/types';

type Field = { label: string; selector: string; description?: string };
export type SettingsCategory = {
    id: string;
    label: string;
    href: string;
    icon: LucideIcon;
    fields?: Field[];
};

const personal: SettingsCategory[] = [
    {
        id: 'settings/profile',
        label: 'Profile',
        href: editProfile.url(),
        icon: UserRound,
        fields: [
            {
                label: 'Profile picture',
                selector: '[data-test="profile-avatar"]',
            },
            { label: 'Name', selector: 'input[name="name"]' },
            { label: 'Email address', selector: 'input[name="email"]' },
            {
                label: 'Use the timer',
                selector: '[data-setting="timer"]',
                description: 'Start and stop a timer to track time.',
            },
            {
                label: 'Number format',
                selector: '[data-setting="number-format"]',
            },
            {
                label: 'Delete account',
                selector: '[data-setting="delete-account"]',
            },
        ],
    },
    {
        id: 'settings/security',
        label: 'Security',
        href: editSecurity.url(),
        icon: KeyRound,
        fields: [{ label: 'Passkeys', selector: '[data-setting="passkeys"]' }],
    },
    {
        id: 'settings/appearance',
        label: 'Appearance',
        href: editAppearance.url(),
        icon: Palette,
        fields: [
            { label: 'Theme', selector: '[data-setting="theme"]' },
            {
                label: 'Accent colour',
                selector: '[data-setting="accent-colour"]',
            },
            { label: 'Contrast', selector: '[data-setting="contrast"]' },
        ],
    },
    {
        id: 'settings/sidebar',
        label: 'Sidebar',
        href: editSidebar.url(),
        icon: PanelLeft,
        fields: [
            { label: 'Search', selector: '[data-setting="sidebar-search"]' },
            { label: 'Add', selector: '[data-setting="sidebar-add"]' },
        ],
    },
    {
        id: 'settings/ai-connections',
        label: 'AI connections',
        href: editAiConnections.url(),
        icon: Link2,
        fields: [
            { label: 'MCP address', selector: '[data-test="mcp-url"]' },
            {
                label: 'Connected assistants',
                selector: '[data-setting="connected-assistants"]',
            },
        ],
    },
    {
        id: 'organizations/index',
        label: 'Organizations',
        href: organizations.url(),
        icon: Building2,
    },
];

export function isPersonalSettings(component: string) {
    return (
        component.startsWith('settings/') || component === 'organizations/index'
    );
}

export function settingsCategories(
    page: SettingsModalPage,
    currentPermissions: OrganizationPermissions | null,
) {
    if (isPersonalSettings(page.component)) {
        return {
            title: 'Settings',
            categories: personal,
            activeId: page.component,
        };
    }

    const organization = page.props.organization as Organization;
    const { slug } = organization;
    const permissions =
        (page.props.permissions as OrganizationPermissions | undefined) ??
        currentPermissions;
    const canUpdate = permissions?.canUpdateOrganization;
    const edit = (section: string) =>
        editOrganization.url(slug, { query: { section } });
    const categories: SettingsCategory[] = [
        {
            id: 'general',
            label: 'General',
            href: editOrganization.url(slug),
            icon: Settings2,
            fields: canUpdate
                ? [
                      {
                          label: 'Logo',
                          selector: '[data-test="organization-logo"]',
                      },
                      {
                          label: 'Organization name',
                          selector: '[data-test="organization-name-input"]',
                      },
                      {
                          label: 'Brand colour',
                          selector: '[data-test="organization-accent"]',
                      },
                  ]
                : [],
        },
        ...(canUpdate
            ? [
                  {
                      id: 'time',
                      label: 'Time and billing',
                      href: edit('time'),
                      icon: Clock3,
                      fields: [
                          {
                              label: 'Currency',
                              selector: '[data-setting="currency"]',
                          },
                          {
                              label: 'Default hourly rate',
                              selector: 'input[name="default_hourly_rate"]',
                          },
                          {
                              label: 'Workday length (hours)',
                              selector:
                                  '[data-test="organization-workday-hours"]',
                          },
                          {
                              label: 'Time zone',
                              selector: '[data-setting="timezone"]',
                          },
                          {
                              label: 'Week starts on',
                              selector: '[data-setting="week-start"]',
                          },
                      ],
                  },
              ]
            : []),
        {
            id: 'members',
            label: 'Members',
            href: edit('members'),
            icon: UsersRound,
            fields:
                permissions?.canCreateInvitation ||
                permissions?.canCancelInvitation
                    ? [
                          {
                              label: 'Invitations',
                              selector: '[data-setting="invitations"]',
                          },
                      ]
                    : [],
        },
        ...(canUpdate
            ? [
                  {
                      id: 'holidays',
                      label: 'Holidays',
                      href: edit('holidays'),
                      icon: CalendarDays,
                  },
                  {
                      id: 'absence-types',
                      label: 'Absence types',
                      href: edit('absence-types'),
                      icon: CalendarDays,
                  },
              ]
            : []),
        ...(permissions?.canManageClients &&
        permissions.canManageProjects &&
        permissions.canManageTeamTime
            ? [
                  {
                      id: 'import',
                      label: 'Import',
                      href: importOrganization.url(slug),
                      icon: Download,
                      fields: [
                          {
                              label: 'Import time',
                              selector: '[data-setting="time-import"]',
                          },
                      ],
                  },
              ]
            : []),
        ...(permissions?.canExportOrganization
            ? [
                  {
                      id: 'export',
                      label: 'organization-settings.export',
                      href: exportOrganization.url(slug),
                      icon: Archive,
                      fields: [
                          {
                              label: 'Organization data',
                              selector: '[data-setting="organization-export"]',
                          },
                      ],
                  },
              ]
            : []),
        ...(permissions?.canDeleteOrganization
            ? [
                  {
                      id: 'manage',
                      label: 'Manage organization',
                      href: edit('manage'),
                      icon: ShieldCheck,
                  },
              ]
            : []),
    ];

    return {
        title: 'Organization settings',
        organization,
        categories,
        activeId:
            page.component === 'organizations/edit'
                ? typeof page.props.section === 'string'
                    ? page.props.section
                    : 'general'
                : page.component.split('/')[1],
    };
}
