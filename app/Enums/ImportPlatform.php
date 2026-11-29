<?php

namespace App\Enums;

enum ImportPlatform: string
{
    case Clockify = 'clockify';
    case Harvest = 'harvest';
    case TogglTrack = 'toggl-track';
}
