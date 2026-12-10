<?php

namespace App\Http\Controllers;

use App\Http\Responses\Concerns\RedirectsToCurrentOrganization;
use App\Support\SignInOptions;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    use RedirectsToCurrentOrganization;

    /**
     * Guests see the public landing page; members go to their organization.
     */
    public function __invoke(Request $request, SignInOptions $signInOptions): RedirectResponse|Response
    {
        if (! $request->user()) {
            return Inertia::render('welcome', [
                'canRegister' => $signInOptions->openRegistration(),
            ]);
        }

        return redirect($this->redirectPathForCurrentOrganization($request, config()->string('fortify.home')));
    }
}
