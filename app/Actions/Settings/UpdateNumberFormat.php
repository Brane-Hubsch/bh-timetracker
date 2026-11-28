<?php

namespace App\Actions\Settings;

use App\Models\User;

class UpdateNumberFormat
{
    /** @param array{decimal: 'comma'|'period', grouping: 'comma'|'period'|'space'|'none'}|null $format */
    public function handle(User $user, ?array $format): void
    {
        $user->number_format = $format;
        $user->save();
    }
}
