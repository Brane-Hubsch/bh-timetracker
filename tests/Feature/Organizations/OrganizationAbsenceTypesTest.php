<?php

use App\Actions\Organizations\SaveAbsenceType;
use App\Enums\OrganizationRole;
use App\Models\Absence;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->travelTo('2026-12-08 10:00');
    $this->owner = User::factory()->create();
    $this->organization = $this->owner->currentOrganization;
    $this->member = User::factory()->withoutOrganization()->create(['current_organization_id' => $this->organization->id]);
    $this->organization->members()->attach($this->member, ['role' => OrganizationRole::Member]);
    $this->settings = route('organizations.edit', [$this->organization->slug, 'section' => 'absence-types']);
    $this->store = route('organizations.absence-types.store', $this->organization->slug);
    $this->update = fn (string $type) => route('organizations.absence-types.update', [$this->organization->slug, $type]);
    $this->reportAbsence = fn (string $type) => [
        'type' => $type,
        'starts_on' => '2026-12-08',
        'ends_on' => '2026-12-08',
    ];
});

it('lets an owner and an admin manage the organization’s absence types', function () {
    $this->actingAs($this->owner)->get($this->settings)
        ->assertInertia(fn (Assert $page) => $page->has('_inertiaui_modal.props.absenceTypes', 6));

    $this->post($this->store, ['name' => 'Studieledighet'])->assertRedirect($this->settings);
    $type = array_key_first($this->organization->refresh()->absence_type_overrides);

    $this->post($this->store, ['name' => 'studieledighet'])->assertSessionHasErrors('name');

    $admin = User::factory()->withoutOrganization()->create();
    $this->organization->members()->attach($admin, ['role' => OrganizationRole::Admin]);
    $this->actingAs($admin)->patch(($this->update)($type), ['name' => 'Studier', 'active' => false])
        ->assertSessionHasNoErrors()
        ->assertRedirect($this->settings);
    $this->get($this->settings)->assertInertia(fn (Assert $page) => $page
        ->where('_inertiaui_modal.props.absenceTypes.6', ['value' => $type, 'label' => 'Studier', 'active' => false]));

    $this->patch(($this->update)($type), ['name' => 'Studier', 'active' => true])->assertSessionHasNoErrors();
    expect($this->organization->refresh()->absence_type_overrides[$type]['active'])->toBeTrue();
});

it('scopes management and new absence records to the active organization', function () {
    $this->actingAs($this->member);
    $this->get($this->settings)->assertForbidden();
    $this->post($this->store, ['name' => 'Studier'])->assertForbidden();
    $this->patch(($this->update)('vacation'), ['name' => 'Ledigt', 'active' => true])->assertForbidden();

    $outsider = User::factory()->create();
    $foreign = $outsider->currentOrganization;
    app(SaveAbsenceType::class)->handle($foreign, 'Hemlig typ');
    $foreignType = array_key_first($foreign->refresh()->absence_type_overrides);

    $this->actingAs($this->owner)->get(route('organizations.edit', [$foreign->slug, 'section' => 'absence-types']))->assertForbidden();
    $this->patch(($this->update)($foreignType), ['name' => 'Ledigt', 'active' => true])->assertNotFound();
    $this->post(route('absences.store', $this->organization->slug), ($this->reportAbsence)($foreignType))
        ->assertSessionHasErrors('type');
    expect($foreign->refresh()->absence_type_overrides[$foreignType]['name'])->toBe('Hemlig typ');
});

it('keeps inactive types in the calendar and reports and allows edits and undo on their existing records', function () {
    $save = app(SaveAbsenceType::class);
    $save->handle($this->organization, 'Studieledighet');
    $type = array_key_first($this->organization->refresh()->absence_type_overrides);
    $slug = $this->organization->slug;
    $payload = ($this->reportAbsence)($type);

    $this->actingAs($this->member)->post(route('absences.store', $slug), $payload)->assertSessionHasNoErrors();
    $absence = Absence::query()->forOrganization($this->organization)->sole();

    $save->handle($this->organization, 'Studier', false, $type);

    $this->get(route('time.index', [$slug, 'date' => '2026-12-08']))->assertInertia(fn (Assert $page) => $page
        ->has('absenceTypes', 6)
        ->where('recentAbsenceTypes', [])
        ->where('absences.0.type', $type)
        ->where('absences.0.label', 'Studier'));
    $this->get(route('reports.summary', [$slug, 'period' => 'custom', 'from' => '2026-12-08', 'to' => '2026-12-08']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('absence.types.6', ['value' => $type, 'label' => 'Studier'])
            ->where('absence.members.0.types.'.$type, 28800));

    $this->post(route('absences.store', $slug), [...$payload, 'starts_on' => '2026-12-09', 'ends_on' => '2026-12-09'])
        ->assertSessionHasErrors('type');
    $this->patch(route('absences.update', [$slug, $absence]), [...$payload, 'note' => 'Uppdaterad'])
        ->assertSessionHasNoErrors();
    $this->delete(route('absences.destroy', [$slug, $absence]))->assertRedirect();
    $this->post(route('absences.restore', [$slug, $absence]))->assertRedirect();
    expect($absence->refresh())->type->toBe($type)->note->toBe('Uppdaterad')->deleted_at->toBeNull();
});
