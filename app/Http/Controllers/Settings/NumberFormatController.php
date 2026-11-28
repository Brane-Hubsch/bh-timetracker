<?php

namespace App\Http\Controllers\Settings;

use App\Actions\Settings\UpdateNumberFormat;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\NumberFormatUpdateRequest;
use App\Models\User;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class NumberFormatController extends Controller
{
    public function __invoke(NumberFormatUpdateRequest $request, #[CurrentUser] User $user, UpdateNumberFormat $update): RedirectResponse
    {
        $update->handle($user, $request->numberFormat());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Number format saved.')]);

        return to_route('profile.edit');
    }
}
