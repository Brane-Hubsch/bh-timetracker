<?php

use App\Enums\OrganizationRole;
use App\Models\Organization;
use App\Models\OrganizationInvitation;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

it('opens settings over the current workspace and defaults direct links to the calendar', function () {
    $owner = User::factory()->create();
    $organization = $owner->currentOrganization;
    $calendar = route('time.index', $organization->slug, absolute: false);
    $clients = route('clients.index', $organization->slug, absolute: false);

    $profile = $this->actingAs($owner)->get(route('profile.edit'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('time/index')
            ->where('_inertiaui_modal.baseUrl', $calendar)
            ->where('_inertiaui_modal.component', 'settings/profile'));

    $html = $profile->getContent();
    expect(preg_match('#<script data-page="app" type="application/json">(.*?)</script>#s', $html, $match))->toBe(1);
    expect(json_decode($match[1], true, flags: JSON_THROW_ON_ERROR)['url'])
        ->toBe(route('profile.edit', absolute: false));

    $this->get(route('appearance.edit'), ['X-InertiaUI-Modal-Base-Url' => $clients.'?search=Studio'])
        ->assertInertia(fn (Assert $page) => $page
            ->component('clients/index')
            ->where('_inertiaui_modal.baseUrl', $clients.'?search=Studio')
            ->where('_inertiaui_modal.component', 'settings/appearance'));

    $this->get($clients)->assertInertia(fn (Assert $page) => $page
        ->component('clients/index')
        ->where('_inertiaui_modal', null));
});

it('limits the settings background to an authorized workspace page', function () {
    $owner = User::factory()->create();
    $foreign = Organization::factory()->create();
    $calendar = route('time.index', $owner->currentOrganization->slug, absolute: false);

    foreach (['https://example.com'.$calendar, route('time.index', $foreign->slug, absolute: false), '/logout'] as $baseUrl) {
        $this->actingAs($owner)->get(route('profile.edit'), ['X-InertiaUI-Modal-Base-Url' => $baseUrl])
            ->assertInertia(fn (Assert $page) => $page->where('_inertiaui_modal.baseUrl', $calendar));
    }

    $this->get(route('organizations.edit', $foreign))->assertForbidden();
});

it('keeps owner-only settings and pending invitations out of the member overlay', function () {
    $owner = User::factory()->create();
    $organization = $owner->currentOrganization;
    $member = User::factory()->withoutOrganization()->create();
    $organization->members()->attach($member, ['role' => OrganizationRole::Member->value]);
    $member->switchOrganization($organization);
    $invitation = OrganizationInvitation::factory()->for($organization)->create();
    OrganizationInvitation::factory()->for($organization)->accepted()->create();

    $this->actingAs($owner)->get(route('organizations.edit', ['organization' => $organization, 'section' => 'members']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('_inertiaui_modal.props.invitations', 1)
            ->where('_inertiaui_modal.props.invitations.0.email', $invitation->email));

    $this->actingAs($member)->get(route('organizations.edit', ['organization' => $organization, 'section' => 'members']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.props.section', 'members')
            ->has('_inertiaui_modal.props.members', 2)
            ->where('_inertiaui_modal.props.invitations', [])
            ->where('_inertiaui_modal.props.organization.defaultHourlyRate', null));

    foreach (['time', 'holidays', 'manage'] as $section) {
        $this->get(route('organizations.edit', ['organization' => $organization, 'section' => $section]))
            ->assertForbidden();
    }
});

it('saves organization panels independently and returns to the selected panel', function () {
    $owner = User::factory()->create();
    $organization = $owner->currentOrganization;

    $this->actingAs($owner)
        ->patch(route('organizations.update', $organization), [
            'section' => 'general',
            'name' => 'Studio',
            'accent' => 'teal',
            'currency' => 'USD',
        ])
        ->assertSessionHasNoErrors();

    expect($organization->refresh()->currency)->toBe('SEK');

    $this->patch(route('organizations.update', $organization), [
        'section' => 'time',
        'name' => 'Ignored',
        'currency' => 'EUR',
        'default_hourly_rate' => 100000,
        'week_starts_on' => 1,
        'timezone' => 'Europe/Stockholm',
    ])->assertSessionHasNoErrors()
        ->assertRedirect(route('organizations.edit', ['organization' => $organization->fresh(), 'section' => 'time']));

    expect($organization->fresh()->name)->toBe('Studio')
        ->and($organization->fresh()->accent->value)->toBe('teal')
        ->and($organization->fresh()->currency)->toBe('EUR');

    $this->patch(route('organizations.update', $organization), [
        'section' => 'accent',
        'name' => 'Unsaved name',
        'currency' => 'USD',
        'accent' => null,
    ])->assertSessionHasNoErrors();

    expect($organization->refresh()->accent)->toBeNull()
        ->and($organization->name)->toBe('Studio')
        ->and($organization->currency)->toBe('EUR');
});

it('changes the workspace before opening settings from the organization list', function () {
    $owner = User::factory()->create();
    $before = $owner->currentOrganization;
    $target = Organization::factory()->create();
    $target->members()->attach($owner, ['role' => OrganizationRole::Owner->value]);
    $previousCalendar = route('time.index', $before->slug, absolute: false);
    $newCalendar = route('time.index', $target->slug, absolute: false);

    $this->actingAs($owner)
        ->post(route('organizations.switch', $target), ['manage' => true])
        ->assertRedirect(route('organizations.edit', $target));

    expect($owner->fresh()->current_organization_id)->toBe($target->id);

    $this->actingAs($owner->fresh())
        ->get(route('organizations.edit', $target), ['X-InertiaUI-Modal-Base-Url' => $previousCalendar])
        ->assertInertia(fn (Assert $page) => $page
            ->where('currentOrganization.id', $target->id)
            ->where('_inertiaui_modal.baseUrl', $newCalendar)
            ->where('_inertiaui_modal.props.organization.id', $target->id));
});
