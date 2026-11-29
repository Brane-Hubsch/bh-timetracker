<?php

namespace App\Http\Controllers\Settings;

use App\Actions\Settings\UpdateAppearance;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\AppearanceUpdateRequest;
use App\Models\User;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class AppearanceController extends Controller
{
    public function update(AppearanceUpdateRequest $request, #[CurrentUser] User $user, UpdateAppearance $update): RedirectResponse
    {
        $update->handle($user, $request->preferences());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Saved'), 'timeout' => 2400]);

        return back();
    }
}
