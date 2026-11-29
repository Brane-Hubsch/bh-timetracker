<?php

namespace App\Http\Controllers\Settings;

use App\Actions\Auth\DeleteAccount;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileDeleteRequest;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Http\Responses\SettingsOverlayResponse;
use App\Models\User;
use App\Services\Images\ImageStorage;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

class ProfileController extends Controller
{
    /**
     * Show the user's profile settings page.
     */
    public function edit(Request $request, #[CurrentUser] User $user, ImageStorage $images): SettingsOverlayResponse
    {
        return new SettingsOverlayResponse('settings/profile', [
            'mustVerifyEmail' => $request->user() instanceof MustVerifyEmail,
            // The uploaded picture in preview size, and the one shown without it (from Google).
            'avatar' => [
                'uploaded' => $images->url($user->avatar_path, 256),
                'fallback' => $user->avatar_url,
            ],
            'status' => $request->session()->get('status'),
        ]);
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request, #[CurrentUser] User $user): RedirectResponse
    {
        $user->fill($request->validated());

        if ($user->isDirty('email')) {
            $user->email_verified_at = null;
        }

        $user->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Profile updated.')]);

        return to_route('profile.edit');
    }

    /**
     * Delete the user's profile.
     */
    public function destroy(ProfileDeleteRequest $request, #[CurrentUser] User $user, DeleteAccount $deleteAccount): RedirectResponse
    {
        $deleteAccount->ensureDeletable($user);

        // Log out first: logging out saves the remember token, which would re-create a deleted user.
        Auth::logout();

        $deleteAccount->handle($user);

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }
}
