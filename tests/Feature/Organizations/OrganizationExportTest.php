<?php

use App\Actions\Exports\PruneOrganizationExports;
use App\Enums\OrganizationExportStatus;
use App\Enums\OrganizationRole;
use App\Jobs\GenerateOrganizationExport;
use App\Models\Absence;
use App\Models\Client;
use App\Models\Holiday;
use App\Models\Organization;
use App\Models\OrganizationExport;
use App\Models\OrganizationInvitation;
use App\Models\Project;
use App\Models\RunningTimer;
use App\Models\Tag;
use App\Models\TimeEntry;
use App\Models\User;
use App\Services\Exports\OrganizationArchive;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

it('requires an active owner and recent sign-in for the export routes', function () {
    $organization = Organization::factory()->create();
    $url = route('organizations.export.show', $organization);

    $this->get($url)->assertRedirectToRoute('login');

    $user = User::factory()->withoutOrganization()->create();
    $this->actingAs($user)->get($url)->assertForbidden();

    $organization->members()->attach($user, ['role' => OrganizationRole::Admin]);
    $this->get($url)->assertForbidden();
    $this->post($url)->assertForbidden();

    $organization->members()->updateExistingPivot($user, ['role' => OrganizationRole::Owner]);
    $user->switchOrganization($organization);
    $this->get($url)->assertRedirectToRoute('password.confirm');
    $this->post($url)->assertRedirectToRoute('password.confirm');

    $this->withSession(['auth.password_confirmed_at' => now()->unix()])
        ->get($url)
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.component', 'organizations/export')
            ->where('_inertiaui_modal.props.exportRequest', null)
            ->where('_inertiaui_modal.props.permissions.canExportOrganization', true));

    $organization->members()->updateExistingPivot($user, ['deactivated_at' => now()]);
    $this->get($url)->assertForbidden();
    $this->post($url)->assertForbidden();
});

it('coalesces duplicate requests and presents the current state only to the requester', function () {
    Queue::fake();
    $owner = User::factory()->create();
    $organization = $owner->ownedOrganizations()->firstOrFail();
    $url = route('organizations.export.show', $organization);

    $this->actingAs($owner)->withSession(['auth.password_confirmed_at' => now()->unix()]);
    $this->post($url)->assertRedirect($url);
    $this->post($url)->assertRedirect($url);

    $export = OrganizationExport::forOrganization($organization)->sole();
    Queue::assertPushed(GenerateOrganizationExport::class, 1);
    Queue::assertPushed(GenerateOrganizationExport::class, fn ($job) => $job->exportId === $export->id);

    $this->get($url)->assertInertia(fn (Assert $page) => $page
        ->where('_inertiaui_modal.props.exportRequest.status', 'pending')
        ->where('_inertiaui_modal.props.exportRequest.id', $export->id));

    $secondOwner = User::factory()->withoutOrganization()->create();
    $organization->members()->attach($secondOwner, ['role' => OrganizationRole::Owner]);
    $this->actingAs($secondOwner)->get($url)->assertInertia(fn (Assert $page) => $page
        ->where('_inertiaui_modal.props.exportRequest', null));
});

it('exports reusable organization records and only the requesting owner can download them', function () {
    Storage::fake('local');
    Storage::fake('public');
    Queue::fake();

    $owner = User::factory()->create();
    $organization = $owner->ownedOrganizations()->firstOrFail();
    $otherOwner = User::factory()->create();
    $otherOrganization = $otherOwner->ownedOrganizations()->firstOrFail();

    $client = Client::factory()->for($organization)->create(['archived_at' => now(), 'logo_path' => 'images/logos/client']);
    Storage::disk('public')->put('images/logos/client/512.webp', 'client-image');
    $project = Project::factory()->for($organization)->for($client)->create(['archived_at' => now(), 'visibility' => 'private']);
    $formerMember = User::factory()->withoutOrganization()->create(['name' => 'Åsa']);
    $organization->members()->attach($formerMember, ['role' => OrganizationRole::Member, 'deactivated_at' => now(), 'working_days' => [1, 3]]);
    $project->members()->attach($formerMember, ['hourly_rate' => 12500]);

    $entry = TimeEntry::factory()->for($organization)->for($project)->for($formerMember, 'user')->create([
        'description' => ' =1+1',
        'started_at' => '2026-07-01 07:00:00',
        'ended_at' => '2026-07-01 08:00:00',
        'duration_seconds' => 3600,
        'hourly_rate' => 12500,
    ]);
    $tag = Tag::factory()->for($organization)->create(['name' => 'One, two']);
    $entry->tags()->attach($tag);
    TimeEntry::factory()->for($organization)->for($project)->for($owner, 'user')->create()->delete();
    $otherEntry = TimeEntry::factory()->create(['organization_id' => $otherOrganization->id, 'description' => 'Other workspace']);
    $otherTag = Tag::factory()->for($otherOrganization)->create(['name' => 'Other tag']);
    $entry->tags()->attach($otherTag);
    $absence = Absence::factory()->for($organization)->for($formerMember, 'user')->create(['starts_on' => '2026-07-02', 'ends_on' => '2026-07-02']);
    Absence::factory()->for($organization)->for($formerMember, 'user')->create()->delete();
    $holiday = Holiday::factory()->for($organization)->create();
    $invitation = OrganizationInvitation::factory()->for($organization)->create(['invited_by' => $owner->id]);
    $timer = RunningTimer::query()->create(['organization_id' => $organization->id, 'user_id' => $owner->id, 'started_at' => now()]);

    $this->actingAs($owner)->withSession(['auth.password_confirmed_at' => now()->unix()])
        ->post(route('organizations.export.store', $organization))->assertRedirect();

    $export = OrganizationExport::forOrganization($organization)->sole();
    $download = route('organizations.export.download', [$organization, $export->id]);
    $this->get($download)->assertNotFound();

    (new GenerateOrganizationExport($export->id))->handle(app(OrganizationArchive::class));

    $this->get(route('organizations.export.show', $organization))->assertInertia(fn (Assert $page) => $page
        ->where('_inertiaui_modal.props.exportRequest.status', 'ready'));

    $response = $this->get($download)->assertDownload()->assertHeader('Content-Type', 'application/zip');
    expect($response->headers->get('Cache-Control'))->toContain('private', 'no-store');

    $zip = new ZipArchive;
    expect($zip->open(Storage::disk('local')->path($export->archivePath())))->toBeTrue();

    $json = fn (string $name) => json_decode($zip->getFromName($name.'.json'), true, flags: JSON_THROW_ON_ERROR);
    expect($json('manifest')['version'])->toBe(1)
        ->and($json('organization')[0]['id'])->toBe($organization->id)
        ->and(array_column($json('people'), 'id'))->toBe([$owner->id, $formerMember->id])
        ->and($json('people')[0])->toHaveKeys(['id', 'name', 'email'])->not->toHaveKey('password')
        ->and($json('clients')[0]['id'])->toBe($client->id)
        ->and($json('clients')[0]['archived_at'])->not->toBeNull()
        ->and($zip->getFromName($json('clients')[0]['logo']))->toBe('client-image')
        ->and($json('projects')[0]['client_id'])->toBe($client->id)
        ->and($json('project_members')[0]['user_id'])->toBe($formerMember->id)
        ->and($json('memberships')[1]['working_days'])->toBe([1, 3])
        ->and($json('memberships')[1]['deactivated_at'])->not->toBeNull()
        ->and($json('invitations')[0]['email'])->toBe($invitation->email)
        ->and($json('invitations')[0])->not->toHaveKey('code')
        ->and(array_column($json('tags'), 'id'))->toBe([$tag->id])
        ->and(array_column($json('time_entries'), 'id'))->toBe([$entry->id])->not->toContain($otherEntry->id)
        ->and($json('time_entries')[0]['tag_ids'])->toBe([$tag->id])
        ->and($json('time_entries')[0]['description'])->toBe(' =1+1')
        ->and($json('time_entries')[0]['started_at'])->toStartWith('2026-07-01T07:00:00')
        ->and($json('time_entries')[0]['hourly_rate'])->toBe(12500)
        ->and(array_column($json('absences'), 'id'))->toBe([$absence->id])
        ->and($json('absences')[0]['starts_on'])->toBe('2026-07-02')
        ->and($json('holidays')[0]['id'])->toBe($holiday->id)
        ->and($json('running_timers')[0]['id'])->toBe($timer->id)
        ->and($zip->getFromName('time_entries.csv'))->toContain("' =1+1", 'One, two', 'Åsa')->not->toContain('Other workspace', 'Other tag');
    $zip->close();

    $this->actingAs($otherOwner)->get($download)->assertForbidden();
    $organization->members()->attach($otherOwner, ['role' => OrganizationRole::Owner]);
    $this->get($download)->assertNotFound();
    $otherOrganizationDownload = route('organizations.export.download', [$otherOrganization, $export->id]);
    $this->get($otherOrganizationDownload)->assertNotFound();

    $this->actingAs($owner)->withSession(['auth.password_confirmed_at' => 0])
        ->get($download)->assertRedirectToRoute('password.confirm');

    $this->travel(24)->hours();
    $this->withSession(['auth.password_confirmed_at' => now()->unix()])
        ->get($download)
        ->assertRedirectToRoute('organizations.export.show', $organization);
    app(PruneOrganizationExports::class)->handle();
    Storage::disk('local')->assertMissing($export->archivePath());
    expect(OrganizationExport::forOrganization($organization)->find($export->id))->toBeNull();
});

it('fails a queued export when the requester has lost the owner role', function () {
    Queue::fake();
    Storage::fake('local');
    $owner = User::factory()->create();
    $organization = $owner->ownedOrganizations()->firstOrFail();

    $this->actingAs($owner)->withSession(['auth.password_confirmed_at' => now()->unix()])
        ->post(route('organizations.export.store', $organization))->assertRedirect();

    $export = OrganizationExport::forOrganization($organization)->sole();
    $organization->members()->updateExistingPivot($owner, ['role' => OrganizationRole::Admin]);

    (new GenerateOrganizationExport($export->id))->handle(app(OrganizationArchive::class));

    expect($export->refresh()->status)->toBe(OrganizationExportStatus::Failed);
    Storage::disk('local')->assertMissing($export->archivePath());
});

it('lets the owner retry when the export cannot be sent to the queue', function () {
    Exceptions::fake();
    Queue::shouldReceive('connection')->once()->andThrow(new RuntimeException('Queue unavailable'));

    $owner = User::factory()->create();
    $organization = $owner->ownedOrganizations()->firstOrFail();
    $url = route('organizations.export.show', $organization);

    $this->actingAs($owner)->withSession(['auth.password_confirmed_at' => now()->unix()])
        ->post($url)->assertRedirect($url);
    $this->get($url)->assertInertia(fn (Assert $page) => $page
        ->where('_inertiaui_modal.props.exportRequest.status', 'failed'));

    Exceptions::assertReported(RuntimeException::class);
});
