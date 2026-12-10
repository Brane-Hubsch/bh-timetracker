<?php

use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

it('shows guests the landing page', function () {
    $this->get(route('home'))
        ->assertOk()
        ->assertDontSee('id="splash"', false)
        ->assertInertia(fn (Assert $page) => $page
            ->component('welcome')
            ->where('canRegister', false));
});

it('offers registration on the landing page when it is open', function () {
    config(['auth.open_registration' => true]);

    $this->get(route('home'))
        ->assertInertia(fn (Assert $page) => $page->where('canRegister', true));
});

it('sends guests opening the installed app to the login page', function () {
    $this->get('/calendar')->assertRedirect(route('login'));
});

it('sends members to their current organization\'s calendar', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('home'))
        ->assertRedirect(route('time.index', ['current_organization' => $user->currentOrganization->slug], absolute: false));
});

it('sends members opening the installed app to their calendar', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get('/calendar')
        ->assertRedirect(route('time.index', ['current_organization' => $user->currentOrganization->slug], absolute: false));
});

it('sends users without an organization to onboarding', function () {
    $user = User::factory()->withoutOrganization()->create();

    $this->actingAs($user)
        ->get(route('home'))
        ->assertRedirect(route('onboarding', absolute: false));
});
