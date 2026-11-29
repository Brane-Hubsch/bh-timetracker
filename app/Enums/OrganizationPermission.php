<?php

namespace App\Enums;

enum OrganizationPermission: string
{
    case UpdateOrganization = 'organization:update';
    case DeleteOrganization = 'organization:delete';
    case ExportOrganization = 'organization:export';

    case AddMember = 'member:add';
    case UpdateMember = 'member:update';
    case RemoveMember = 'member:remove';

    case CreateInvitation = 'invitation:create';
    case CancelInvitation = 'invitation:cancel';

    case ManageClients = 'client:manage';
    case ManageProjects = 'project:manage';

    /** Rename, merge and delete tags. Everyone can create tags when tagging time. */
    case ManageTags = 'tag:manage';

    /** See, report and change other members' time. */
    case ManageTeamTime = 'time:manage-team';

    /** See hourly rates and amounts. */
    case ViewRates = 'rate:view';
}
