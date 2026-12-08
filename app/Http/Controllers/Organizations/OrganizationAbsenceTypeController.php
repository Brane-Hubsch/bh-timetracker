<?php

namespace App\Http\Controllers\Organizations;

use App\Actions\Organizations\SaveAbsenceType;
use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Support\AbsenceTypes;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;

class OrganizationAbsenceTypeController extends Controller
{
    public function store(Request $request, Organization $organization, SaveAbsenceType $save): RedirectResponse
    {
        Gate::authorize('update', $organization);
        $request->validate(['name' => ['required', 'string', 'max:'.AbsenceTypes::MAX_NAME_LENGTH]]);

        $save->handle($organization, $request->string('name')->value());

        return $this->saved($organization);
    }

    public function update(Request $request, Organization $organization, string $type, SaveAbsenceType $save): RedirectResponse
    {
        Gate::authorize('update', $organization);
        $request->validate([
            'name' => ['required', 'string', 'max:'.AbsenceTypes::MAX_NAME_LENGTH],
            'active' => ['required', 'boolean'],
        ]);

        $save->handle($organization, $request->string('name')->value(), $request->boolean('active'), $type);

        return $this->saved($organization);
    }

    private function saved(Organization $organization): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'success', 'message' => __('Absence type saved.')]);

        return to_route('organizations.edit', ['organization' => $organization->slug, 'section' => 'absence-types']);
    }
}
