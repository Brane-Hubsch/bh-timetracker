<?php

namespace App\Http\Controllers\Settings;

use App\Actions\Settings\UpdateTimerPreference;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\TimerPreferenceUpdateRequest;
use App\Models\User;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class TimerPreferenceController extends Controller
{
    public function __invoke(TimerPreferenceUpdateRequest $request, #[CurrentUser] User $user, UpdateTimerPreference $update): RedirectResponse
    {
        $update->handle($user, $request->boolean('timer_enabled'));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Saved'), 'timeout' => 2400]);

        return to_route('profile.edit');
    }
}
