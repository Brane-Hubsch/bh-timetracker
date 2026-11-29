<?php

namespace App\Http\Middleware;

use App\Http\Responses\SettingsOverlayResponse;
use App\Models\User;
use App\Support\SignInOptions;
use Closure;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class ConfirmSecurityAccess
{
    public function __construct(
        private readonly RequirePassword $confirmation,
        private readonly SignInOptions $signInOptions,
    ) {}

    public function handle(Request $request, Closure $next): mixed
    {
        // Keep Laravel's confirmation timeout and intended return URL.
        $response = $this->confirmation->handle($request, $next);

        if (! $response instanceof RedirectResponse || $response->getTargetUrl() !== route('password.confirm')) {
            return $response;
        }

        $user = $request->user();

        return (new SettingsOverlayResponse('settings/security', [
            'confirmation' => [
                'hasPasskeys' => $user instanceof User && $user->hasPasskeys(),
                'passwordLogin' => $this->signInOptions->passwordLogin(),
                'status' => $request->session()->get('status'),
            ],
        ]))->toResponse($request);
    }
}
