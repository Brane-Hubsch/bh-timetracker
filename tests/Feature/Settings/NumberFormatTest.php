<?php

use App\Actions\Settings\UpdateNumberFormat;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

it('requires sign-in to change the number format', function () {
    $this->patch(route('profile.number-format.update'), ['number_format' => null])
        ->assertRedirect(route('login'));
});

it('shares the saved format across pages and restores the language default', function () {
    $user = User::factory()->create();
    $format = ['decimal' => 'period', 'grouping' => 'comma'];

    $this->actingAs($user)->get(route('profile.edit'))
        ->assertInertia(fn (Assert $page) => $page->where('numberFormat', null));

    $this->patch(route('profile.number-format.update'), ['number_format' => $format])
        ->assertRedirect(route('profile.edit'))
        ->assertSessionHasNoErrors();

    $this->get(route('appearance.edit'))
        ->assertInertia(fn (Assert $page) => $page->where('numberFormat', $format));

    $this->patch(route('profile.number-format.update'), ['number_format' => null])
        ->assertSessionHasNoErrors();

    expect($user->refresh()->number_format)->toBeNull();
});

it('rejects malformed or ambiguous preferences and preserves the existing value', function (mixed $format, string $error) {
    $user = User::factory()->create();
    $previous = ['decimal' => 'comma', 'grouping' => 'space'];
    app(UpdateNumberFormat::class)->handle($user, $previous);

    $this->actingAs($user)
        ->patch(route('profile.number-format.update'), ['number_format' => $format])
        ->assertSessionHasErrors($error);

    expect($user->refresh()->number_format)->toBe($previous);
})->with([
    'ambiguous' => [['decimal' => 'comma', 'grouping' => 'comma'], 'number_format.grouping'],
    'empty' => [[], 'number_format'],
    'incomplete' => [['decimal' => 'comma'], 'number_format.grouping'],
    'unexpected separator' => [['decimal' => 'space', 'grouping' => 'period'], 'number_format.decimal'],
]);

it('updates only the supplied account', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();
    $format = ['decimal' => 'comma', 'grouping' => 'none'];

    app(UpdateNumberFormat::class)->handle($user, $format);

    expect($user->refresh()->number_format)->toBe($format)
        ->and($other->refresh()->number_format)->toBeNull();
});
