<?php

namespace App\Enums;

enum OrganizationExportStatus: string
{
    case Pending = 'pending';
    case Ready = 'ready';
    case Failed = 'failed';
}
