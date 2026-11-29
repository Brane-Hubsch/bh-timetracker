<?php

namespace App\Enums;

enum ImportPlatform: string
{
    case Clockify = 'clockify';
    case Harvest = 'harvest';
    case TogglTrack = 'toggl-track';
    case FortnoxTid = 'fortnox-tid';
    case TempoTimesheets = 'tempo-timesheets';
    case QuickBooksTime = 'quickbooks-time';
}
