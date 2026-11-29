<?php

namespace App\Actions\Settings;

use App\Models\User;

class UpdateTimerPreference
{
    public function handle(User $user, bool $enabled): void
    {
        User::query()->whereKey($user->id)->update(['timer_enabled' => $enabled]);

        $user->timer_enabled = $enabled;
        $user->syncOriginalAttribute('timer_enabled');
    }
}
