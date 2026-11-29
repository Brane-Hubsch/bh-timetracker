<?php

use App\Actions\Auth\RenamePasskey;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Inertia\Testing\AssertableInertia as Assert;

function passkeyFor(User $user, string $name = 'MacBook')
{
    return $user->passkeys()->create([
        'name' => $name,
        'credential_id' => fake()->uuid(),
        'credential' => ['x' => 1],
    ]);
}

it('shows confirmation inside settings without exposing passkeys when confirmation has expired', function () {
    $user = User::factory()->create();
    passkeyFor($user);

    $this->actingAs($user)
        ->withSession(['auth.password_confirmed_at' => now()->subSeconds(config('auth.password_timeout') + 1)->timestamp])
        ->get(route('security.edit'))
        ->assertSessionHas('url.intended', route('security.edit'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.component', 'settings/security')
            ->where('_inertiaui_modal.props.confirmation.hasPasskeys', true)
            ->missing('_inertiaui_modal.props.passkeys'));
});

it('opens the security settings after confirming access', function () {
    $user = User::factory()->create();
    passkeyFor($user, 'Mine');
    $this->actingAs($user)->get(route('security.edit'));

    $this->from(route('security.edit'))
        ->post(route('password.confirm.store'), ['password' => 'password'])
        ->assertRedirect(route('security.edit'));

    $this->get(route('security.edit'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.component', 'settings/security')
            ->missing('_inertiaui_modal.props.confirmation')
            ->where('_inertiaui_modal.props.passkeys.0.name', 'Mine'));
});

it('lists the user\'s own passkeys only', function () {
    $user = User::factory()->create();
    passkeyFor($user, 'Mine');
    passkeyFor(User::factory()->create(), 'Not mine');

    $this->actingAs($user)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->get(route('security.edit'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.component', 'settings/security')
            ->has('_inertiaui_modal.props.passkeys', 1)
            ->where('_inertiaui_modal.props.passkeys.0.name', 'Mine'));
});

it('renames a passkey', function () {
    $user = User::factory()->create();
    $passkey = passkeyFor($user);

    $this->actingAs($user)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->patch(route('passkeys.rename', $passkey), ['name' => 'Jobbdator'])
        ->assertRedirect();

    expect($passkey->fresh()->name)->toBe('Jobbdator');
});

it('cannot rename someone else\'s passkey', function () {
    $user = User::factory()->create();
    $passkey = passkeyFor(User::factory()->create());

    $this->actingAs($user)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->patch(route('passkeys.rename', $passkey), ['name' => 'Hijacked'])
        ->assertForbidden();

    expect($passkey->fresh()->name)->toBe('MacBook');
});

it('refuses to rename other users\' passkeys in the action', function () {
    app(RenamePasskey::class)->handle(User::factory()->create(), passkeyFor(User::factory()->create()), 'x');
})->throws(AuthorizationException::class);

it('requires a confirmation to rename', function () {
    $user = User::factory()->create();
    $passkey = passkeyFor($user);

    $this->actingAs($user)
        ->patch(route('passkeys.rename', $passkey), ['name' => 'X'])
        ->assertRedirect(route('password.confirm'));
});

it('validates the name', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->patch(route('passkeys.rename', passkeyFor($user)), ['name' => ''])
        ->assertSessionHasErrors('name');
});

it('offers the access confirmation methods the user has', function () {
    $user = User::factory()->passwordless()->create();

    $this->actingAs($user)
        ->get(route('password.confirm'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('auth/confirm-access')
            ->where('hasPasskeys', false)
            ->where('passwordLogin', true));
});

it('shows the passkey setup page after sign-up', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('passkey-setup'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('auth/passkey-setup')
            ->where('continueTo', '/'.$user->currentOrganization->slug.'/calendar'));
});
