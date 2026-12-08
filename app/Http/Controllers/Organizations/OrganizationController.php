<?php

namespace App\Http\Controllers\Organizations;

use App\Actions\Organizations\CreateOrganization;
use App\Actions\Organizations\DeleteOrganization;
use App\Actions\Organizations\RemoveOrganizationMember;
use App\Actions\Organizations\UpdateOrganization;
use App\Enums\Accent;
use App\Enums\OrganizationRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Organizations\DeleteOrganizationRequest;
use App\Http\Requests\Organizations\SaveOrganizationRequest;
use App\Http\Requests\Organizations\UpdateOrganizationRequest;
use App\Http\Responses\SettingsOverlayResponse;
use App\Models\Holiday;
use App\Models\Membership;
use App\Models\Organization;
use App\Models\User;
use App\Support\AbsenceTypes;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;

class OrganizationController extends Controller
{
    /**
     * Display a listing of the user's organizations.
     */
    public function index(#[CurrentUser] User $user): SettingsOverlayResponse
    {

        return new SettingsOverlayResponse('organizations/index', [
            'organizations' => $user->toUserOrganizations(includeCurrent: true),
        ]);
    }

    /**
     * Store a newly created organization.
     */
    public function store(SaveOrganizationRequest $request, #[CurrentUser] User $user, CreateOrganization $createOrganization): RedirectResponse
    {
        Gate::authorize('create', Organization::class);

        $organization = $createOrganization->handle($user, $request->organizationName());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Organization created.')]);

        return to_route('organizations.edit', ['organization' => $organization->slug]);
    }

    /**
     * Show the organization edit page.
     */
    public function edit(Request $request, #[CurrentUser] User $user, Organization $organization): SettingsOverlayResponse
    {
        Gate::authorize('view', $organization);

        $permissions = $user->toOrganizationPermissions($organization);
        $accent = $organization->accent;
        $section = $request->string('section', $request->boolean('invite') ? 'members' : 'general')->value();

        abort_unless(in_array($section, ['general', 'time', 'members', 'holidays', 'absence-types', 'manage'], true), 404);
        abort_if(in_array($section, ['time', 'holidays', 'absence-types'], true) && ! $permissions->canUpdateOrganization, 403);
        abort_if($section === 'manage' && ! $permissions->canDeleteOrganization, 403);

        return new SettingsOverlayResponse('organizations/edit', [
            'section' => $section,
            'organization' => [
                'id' => $organization->id,
                'name' => $organization->name,
                'slug' => $organization->slug,
                'currency' => $organization->currency,
                'defaultHourlyRate' => $user->can('update', $organization) ? $organization->default_hourly_rate : null,
                'weekStartsOn' => $organization->week_starts_on,
                'timezone' => $organization->timezone,
                'workdayHours' => $organization->workday_seconds / 3600,
                'accent' => $accent instanceof Accent ? $accent->value : $accent,
                'logo' => $organization->logoUrl(256),
            ],
            'members' => $section === 'members' ? $organization->members()->orderBy('name')->get()->map(function (User $member) use ($permissions) {
                /** @var Membership $membership */
                $membership = $member->getRelation('pivot');

                return [
                    'id' => $member->id,
                    'name' => $member->name,
                    'email' => $member->email,
                    'avatar' => $member->avatarForMembership($membership),
                    'role' => $membership->role->value,
                    'role_label' => $membership->role->label(),
                    'hourly_rate' => $permissions->canViewRates ? $membership->hourly_rate : null,
                    'is_deactivated' => $membership->isDeactivated(),
                ];
            }) : [],
            'invitations' => $section === 'members' && ($permissions->canCreateInvitation || $permissions->canCancelInvitation) ? $organization->invitations()
                ->whereNull('accepted_at')
                ->get()
                ->map(fn ($invitation) => [
                    'code' => $invitation->code,
                    'email' => $invitation->email,
                    'role' => $invitation->role->value,
                    'role_label' => $invitation->role->label(),
                    'created_at' => $invitation->created_at?->toISOString(),
                ]) : [],
            // Holidays from this year on, for those who may change the organization.
            'holidays' => $section === 'holidays'
                ? Holiday::query()->forOrganization($organization)
                    ->whereDate('date', '>=', now($organization->timezone)->startOfYear()->toDateString())
                    ->orderBy('date')
                    ->get()
                    ->map(fn (Holiday $holiday) => ['id' => $holiday->id, 'date' => $holiday->date->toDateString(), 'name' => $holiday->name])
                : null,
            'absenceTypes' => $section === 'absence-types' ? AbsenceTypes::catalog($organization) : null,
            'holidayYears' => range((int) now($organization->timezone)->format('Y'), (int) now($organization->timezone)->format('Y') + 2),
            'permissions' => $permissions,
            'availableRoles' => OrganizationRole::assignable(),
        ]);
    }

    /**
     * Update the specified organization.
     */
    public function update(UpdateOrganizationRequest $request, Organization $organization, UpdateOrganization $updateOrganization): RedirectResponse
    {
        $organization = $updateOrganization->handle($organization, $request->settings());

        Inertia::flash('toast', $request->input('section') === 'accent'
            ? ['type' => 'success', 'message' => __('Saved'), 'timeout' => 2400]
            : ['type' => 'success', 'message' => __('Organization updated.')]);

        return to_route('organizations.edit', [
            'organization' => $organization->slug,
            ...($request->input('section') === 'time' ? ['section' => 'time'] : []),
        ]);
    }

    /**
     * Switch the user's current organization.
     */
    public function switch(Request $request, #[CurrentUser] User $user, Organization $organization): RedirectResponse
    {
        abort_unless($user->belongsToOrganization($organization), 403);

        $user->switchOrganization($organization);

        return $request->boolean('manage')
            ? to_route('organizations.edit', ['organization' => $organization->slug])
            : back();
    }

    /**
     * Leave the specified organization.
     */
    public function leave(#[CurrentUser] User $user, Organization $organization, RemoveOrganizationMember $removeOrganizationMember): RedirectResponse
    {
        Gate::authorize('leave', $organization);

        $removeOrganizationMember->handle($user, $organization);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('You left the organization ":name"', ['name' => $organization->name])]);

        return to_route('organizations.index');
    }

    /**
     * Delete the specified organization.
     */
    public function destroy(DeleteOrganizationRequest $request, Organization $organization, DeleteOrganization $deleteOrganization): RedirectResponse
    {
        $deleteOrganization->handle($organization);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Organization deleted.')]);

        return to_route('organizations.index');
    }
}
