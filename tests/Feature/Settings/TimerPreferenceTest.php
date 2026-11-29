<?php

use App\Enums\OrganizationRole;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;

it('updates the signed-in account across organizations and leaves other accounts alone', function () {
    $member = User::factory()->create();
    $first = $member->currentOrganization;
    $second = Organization::factory()->create();
    $second->members()->attach($member, ['role' => OrganizationRole::Member->value]);
    $other = User::factory()->create();

    $this->actingAs($member)
        ->patch(route('profile.timer.update'), ['timer_enabled' => false, 'user_id' => $other->id])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    expect($member->fresh()->timer_enabled)->toBeFalse()
        ->and($other->fresh()->timer_enabled)->toBeTrue();

    foreach ([$first, $second] as $organization) {
        $this->get(route('time.index', $organization->slug))
            ->assertInertia(fn (Assert $page) => $page->where('timerEnabled', false));

        $this->post(route('timer.start', $organization->slug))->assertSessionHasErrors('timer');
    }

    $this->patch(route('profile.timer.update'), ['timer_enabled' => true])->assertSessionHasNoErrors();
    $this->post(route('timer.start', $second->slug))->assertSessionHasNoErrors();
});

it('requires an authenticated account and a boolean preference', function () {
    $this->patch(route('profile.timer.update'), ['timer_enabled' => false])
        ->assertRedirect(route('login'));

    $member = User::factory()->create();
    $this->actingAs($member)->patch(route('profile.timer.update'), ['timer_enabled' => 'sometimes'])
        ->assertSessionHasErrors('timer_enabled');

    expect($member->fresh()->timer_enabled)->toBeTrue();
});

it('migrates the previous setting for active members of their last organization', function () {
    $owner = User::factory()->create();
    $organization = $owner->currentOrganization;
    $inactive = User::factory()->withoutOrganization()->create(['current_organization_id' => $organization->id]);
    $organization->members()->attach($inactive, ['role' => OrganizationRole::Member->value, 'deactivated_at' => now()]);
    $unaffiliated = User::factory()->withoutOrganization()->create();

    DB::table('organizations')->where('id', $organization->id)->update(['timer_enabled' => false]);

    $migration = require database_path('migrations/2026_11_29_120000_move_timer_preference_to_users.php');
    $migration->down();
    $migration->up();

    expect($owner->fresh()->timer_enabled)->toBeFalse()
        ->and($inactive->fresh()->timer_enabled)->toBeTrue()
        ->and($unaffiliated->fresh()->timer_enabled)->toBeTrue();
});
