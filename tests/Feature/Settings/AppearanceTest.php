<?php

use App\Actions\Organizations\CreateOrganization;
use App\Actions\Settings\UpdateAppearance;
use App\Enums\Accent;
use App\Enums\ContrastPreference;
use App\Enums\OrganizationRole;
use App\Enums\Theme;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

it('requires sign-in to change the appearance', function () {
    $this->patch(route('appearance.update'), ['theme' => 'sand'])->assertRedirect(route('login'));
});

it('starts with the standard theme, the organization accent and device contrast', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('appearance.edit'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.component', 'settings/appearance')
            ->where('theme', [
                'theme' => 'standard',
                'accent' => 'violet',
                'ownAccent' => null,
                'organizationAccent' => 'violet',
                'contrast' => 'system',
            ]));
});

it('saves only the preferences that were sent', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->from(route('appearance.edit'))
        ->patch(route('appearance.update'), ['theme' => 'slate', 'accent' => 'teal'])
        ->assertRedirect(route('appearance.edit'));

    $this->patch(route('appearance.update'), ['contrast' => 'more'])->assertSessionHasNoErrors();

    $user->refresh();
    expect($user->theme)->toBe(Theme::Slate)
        ->and($user->accent)->toBe(Accent::Teal)
        ->and($user->contrast)->toBe(ContrastPreference::More);

    $this->patch(route('appearance.update'), ['accent' => null])->assertSessionHasNoErrors();

    expect($user->refresh()->accent)->toBeNull()
        ->and($user->theme)->toBe(Theme::Slate);
});

it('rejects unknown themes, accents and contrast values', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->patch(route('appearance.update'), ['theme' => 'neon', 'accent' => 'gold', 'contrast' => 'max'])
        ->assertSessionHasErrors(['theme', 'accent', 'contrast']);

    expect($user->refresh()->theme)->toBe(Theme::Standard);
});

it('saves a custom accent on the account and uses it before JavaScript loads', function () {
    $user = User::factory()->create();
    $organization = $user->currentOrganization;
    $organization->update(['accent' => Accent::Green]);

    $this->actingAs($user)->from(route('appearance.edit'))
        ->patch(route('appearance.update'), ['accent' => '#3478CC'])
        ->assertRedirect(route('appearance.edit'))
        ->assertSessionHasNoErrors();

    $this->patch(route('appearance.update'), ['contrast' => 'more'])->assertSessionHasNoErrors();

    expect($user->refresh()->accent)->toBe('#3478cc');
    expect($organization->refresh()->accent)->toBe(Accent::Green);

    $this->get(route('appearance.edit'))
        ->assertSee('data-accent="#3478cc"', false)
        ->assertSee('style="--custom-accent: #3478cc"', false)
        ->assertSee('name="theme-color" content="#3478cc"', false)
        ->assertInertia(fn (Assert $page) => $page
            ->where('theme.accent', '#3478cc')
            ->where('theme.ownAccent', '#3478cc')
            ->where('theme.organizationAccent', 'green'));

    $this->patch(route('appearance.update'), ['accent' => null])->assertSessionHasNoErrors();

    $this->get(route('appearance.edit'))
        ->assertDontSee('--custom-accent:', false)
        ->assertInertia(fn (Assert $page) => $page
            ->where('theme.accent', 'green')
            ->where('theme.ownAccent', null));
});

it('rejects malformed custom accents without changing the saved colour', function (mixed $accent) {
    $user = User::factory()->create();
    app(UpdateAppearance::class)->handle($user, ['accent' => '#3478cc']);

    $this->actingAs($user)->patch(route('appearance.update'), ['accent' => $accent])
        ->assertSessionHasErrors('accent');

    expect($user->refresh()->accent)->toBe('#3478cc');
})->with([
    'unexpanded hex' => '#abc',
    'alpha channel' => '#3478ccff',
    'arbitrary CSS' => '#3478cc; color: red',
    'array' => [['#3478cc']],
]);

it('uses the current organization accent unless the user picked their own', function () {
    $user = User::factory()->create();
    $createOrganization = app(CreateOrganization::class);
    $branded = $createOrganization->handle($user, 'Branded');
    $branded->update(['accent' => Accent::Green]);
    $plain = $createOrganization->handle($user, 'Plain');

    $this->actingAs($user)->get(route('time.index', $branded->slug))
        ->assertInertia(fn (Assert $page) => $page
            ->where('theme.accent', 'green')
            ->where('theme.organizationAccent', 'green')
            ->where('theme.ownAccent', null));

    $this->get(route('time.index', $plain->slug))
        ->assertInertia(fn (Assert $page) => $page->where('theme.accent', 'violet'));

    app(UpdateAppearance::class)->handle($user, ['accent' => Accent::Pink]);

    $this->actingAs($user->fresh())->get(route('time.index', $branded->slug))
        ->assertInertia(fn (Assert $page) => $page
            ->where('theme.accent', 'pink')
            ->where('theme.organizationAccent', 'green'));
});

it('renders the theme on the first page load', function () {
    $user = User::factory()->create();
    app(UpdateAppearance::class)->handle($user, ['theme' => Theme::Sand, 'accent' => Accent::Blue, 'contrast' => ContrastPreference::More]);

    $this->actingAs($user->fresh())->get(route('appearance.edit'))
        ->assertSee('data-palette="sand"', false)
        ->assertSee('data-accent="blue"', false)
        ->assertSee('data-contrast="more"', false);
});

it('lets owners and admins set the organization accent, but not members', function () {
    $owner = User::factory()->create();
    $organization = $owner->currentOrganization;
    $member = User::factory()->create();
    $organization->members()->attach($member, ['role' => OrganizationRole::Member->value]);
    $settings = [
        'name' => $organization->name,
        'currency' => 'SEK',
        'week_starts_on' => 1,
        'timezone' => 'Europe/Stockholm',
    ];

    $this->actingAs($member)
        ->patch(route('organizations.update', $organization), [...$settings, 'accent' => 'orange'])
        ->assertForbidden();
    $this->actingAs(User::factory()->create())
        ->patch(route('organizations.update', $organization), [...$settings, 'accent' => 'orange'])
        ->assertForbidden();
    expect($organization->refresh()->accent)->toBeNull();

    $this->actingAs($owner)
        ->patch(route('organizations.update', $organization), [...$settings, 'accent' => 'orange'])
        ->assertSessionHasNoErrors();
    expect($organization->refresh()->accent)->toBe(Accent::Orange);

    $this->patch(route('organizations.update', $organization), [...$settings, 'accent' => 'gold'])
        ->assertSessionHasErrors('accent');
    $this->patch(route('organizations.update', $organization), ['section' => 'accent', 'accent' => '#34zzcc'])
        ->assertSessionHasErrors('accent');

    $this->patch(route('organizations.update', $organization), ['section' => 'accent', 'accent' => '#3478CC'])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('organizations.edit', $organization));
    expect($organization->refresh()->accent)->toBe('#3478cc');

    $this->get(route('organizations.edit', $organization))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.props.organization.accent', '#3478cc'));

    $this->actingAs($member)->get(route('time.index', $organization->slug))
        ->assertInertia(fn (Assert $page) => $page
            ->where('theme.accent', '#3478cc')
            ->where('theme.organizationAccent', '#3478cc'));

    $this->patch(route('organizations.update', $organization), ['section' => 'accent', 'accent' => '#eeeeee'])
        ->assertForbidden();

    $this->actingAs($owner);
    $this->patch(route('organizations.update', $organization), [...$settings, 'accent' => null])
        ->assertSessionHasNoErrors();
    expect($organization->refresh()->accent)->toBeNull();
});

it('renders the terminal theme dark whatever the light or dark setting', function () {
    $user = User::factory()->create();
    app(UpdateAppearance::class)->handle($user, ['theme' => Theme::Terminal]);

    $this->actingAs($user->fresh())->withCookie('appearance', 'light')->get(route('appearance.edit'))
        ->assertSee('class="dark"', false)
        ->assertSee('data-forced-mode="dark"', false)
        ->assertSee('data-palette="terminal"', false);

    $this->patch(route('appearance.update'), ['theme' => 'barbie'])->assertSessionHasNoErrors();

    $this->withCookie('appearance', 'light')->get(route('appearance.edit'))
        ->assertDontSee('data-forced-mode', false)
        ->assertSee('data-palette="barbie"', false);
});
