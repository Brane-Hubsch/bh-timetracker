<?php

namespace App\Http\Responses;

use App\Models\User;
use App\Support\CurrentOrganization;
use Illuminate\Http\Request;
use Illuminate\Http\Response as ViewResponse;
use Illuminate\Support\Facades\Route;
use Illuminate\View\View;
use Inertia\Inertia;
use Inertia\Ssr\SsrState;
use InertiaUI\Modal\Modal;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class SettingsOverlayResponse extends Modal
{
    private const array BACKGROUND_ROUTES = [
        'dashboard', 'time.index', 'time.list', 'reports.summary',
        'reports.detailed', 'reports.projects', 'team.index', 'tags.index',
        'clients.index', 'clients.show', 'projects.index', 'projects.show',
    ];

    public function resolveBaseUrl(Request $request): ?string
    {
        $user = $request->user();
        if (! $user instanceof User || ! $user->hasVerifiedEmail()) {
            return null;
        }

        $organization = app(CurrentOrganization::class)->get();
        if (! $organization || ! $user->belongsToOrganization($organization)) {
            return null;
        }

        foreach ([$request->header(self::HEADER_BASE_URL), $request->header('referer')] as $candidate) {
            if ($candidate && ($url = $this->backgroundUrl($request, $candidate, $organization->slug))) {
                return $url;
            }
        }

        return route('time.index', ['current_organization' => $organization->slug], absolute: false);
    }

    /** @param Request $request */
    public function toResponse($request): Response
    {
        try {
            return parent::toResponse($request);
        } finally {
            // The package shares the modal during the background request. The
            // response factory may outlive this request in a worker.
            Inertia::share('_inertiaui_modal', null);
        }
    }

    protected function toViewResponse(Request $request, ViewResponse $response, string $url): ViewResponse
    {
        $view = $response->getOriginalContent();
        if ($view instanceof View && is_array($page = $view->getData()['page'] ?? null)) {
            // Inertia's Blade components read the initial page from SsrState.
            // The modal package only updates the view data when it sets the URL.
            app(SsrState::class)->setPage([...$page, 'url' => $url]);
        }

        return parent::toViewResponse($request, $response, $url);
    }

    private function backgroundUrl(Request $request, string $url, string $organization): ?string
    {
        $origin = $request->getSchemeAndHttpHost();
        if (str_starts_with($url, $origin.'/')) {
            $url = substr($url, strlen($origin));
        }

        if (! str_starts_with($url, '/') || str_starts_with($url, '//') || str_contains($url, '\\')) {
            return null;
        }

        $url = strtok($url, '#') ?: '/';

        try {
            $route = Route::getRoutes()->match(Request::create($url));
        } catch (HttpExceptionInterface) {
            return null;
        }

        return $route->parameter('current_organization') === $organization
            && in_array($route->getName(), self::BACKGROUND_ROUTES, true)
            ? $url
            : null;
    }
}
