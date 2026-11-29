<?php

use App\Enums\OrganizationRole;
use App\Enums\TimeEntrySource;
use App\Models\Client;
use App\Models\OrganizationInvitation;
use App\Models\Project;
use App\Models\TimeEntry;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->owner = User::factory()->create(['email' => 'olivia@example.com']);
    $this->organization = $this->owner->currentOrganization;
    $this->member = User::factory()->withoutOrganization()->create(['email' => 'anna@example.com', 'current_organization_id' => $this->organization->id]);
    $this->organization->members()->attach($this->member, ['role' => OrganizationRole::Member->value]);
    $this->slug = $this->organization->slug;

    $this->csv = clockifyCsv([
        clockifyRow('Webbshop', 'Acme', 'anna@example.com', '11-30-2026', '9:00', '11-30-2026', '17:00', 'installer app', 'Utveckling'),
        clockifyRow('Kontoret', '', 'olivia@example.com', '11-27-2026', '9:00', '11-27-2026', '12:00'),
        clockifyRow('Webbshop', 'Acme', 'dennis@example.com', '11-26-2026', '9:00', '11-26-2026', '10:00', user: 'Dennis'),
    ]);

    $this->upload = fn (User $user, ?string $csv = null) => $this->actingAs($user)->post(
        route('organizations.import.store', $this->slug),
        ['file' => UploadedFile::fake()->createWithContent('Clockify_Time_Report.csv', $csv ?? $this->csv)],
    );

    $this->uploadExample = fn (string $platform, string $filename) => $this->actingAs($this->owner)->post(
        route('organizations.import.store', $this->slug),
        ['platform' => $platform, 'file' => new UploadedFile(base_path('tests/Fixtures/Imports/'.$filename), $filename, test: true)],
    );
});

function importToken(string $location): string
{
    return basename((string) parse_url($location, PHP_URL_PATH));
}

it('shows the upload step to owners and admins only', function () {
    $this->actingAs($this->owner)
        ->get(route('organizations.import.create', $this->slug))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('_inertiaui_modal.component', 'organizations/import')->where('_inertiaui_modal.props.preview', null));

    $this->actingAs($this->member)->get(route('organizations.import.create', $this->slug))->assertForbidden();
    ($this->upload)($this->member)->assertForbidden();
});

it('uploads an export and previews what will be imported', function () {
    $response = ($this->upload)($this->owner)->assertRedirect();
    $token = importToken((string) $response->headers->get('Location'));

    $this->get(route('organizations.import.show', [$this->slug, $token]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.component', 'organizations/import')
            ->where('_inertiaui_modal.props.preview.rows', 3)
            ->where('_inertiaui_modal.props.preview.importable', 2)
            ->where('_inertiaui_modal.props.preview.skippedCount', 1)
            ->where('_inertiaui_modal.props.preview.skippedReasons.0.count', 1)
            ->where('_inertiaui_modal.props.preview.from', '2026-11-26')
            ->where('_inertiaui_modal.props.preview.newClients', ['Acme'])
            ->where('_inertiaui_modal.props.preview.members.2.email', 'dennis@example.com')
            ->where('_inertiaui_modal.props.preview.members.2.memberId', null)
            ->where('_inertiaui_modal.props.preview.projects.0.isNew', true)
            ->has('_inertiaui_modal.props.memberOptions', 2));

    // Nothing is saved before the import.
    expect(TimeEntry::query()->count())->toBe(0)
        ->and(Project::query()->count())->toBe(0);
});

it('recomputes the preview with the chosen members', function () {
    $token = importToken((string) ($this->upload)($this->owner)->headers->get('Location'));

    $this->get(route('organizations.import.show', [$this->slug, $token, 'members' => [
        ['email' => 'dennis@example.com', 'member' => (string) $this->member->id],
        ['email' => 'olivia@example.com', 'member' => 'skip'],
    ]]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.props.preview.importable', 2)
            ->where('_inertiaui_modal.props.preview.members.2.memberId', $this->member->id)
            ->where('_inertiaui_modal.props.preview.members.1.memberId', null));
});

it('imports with the chosen members and billable settings and reports the result', function () {
    $token = importToken((string) ($this->upload)($this->owner)->headers->get('Location'));

    $this->post(route('organizations.import.run', [$this->slug, $token]), [
        'members' => [['email' => 'dennis@example.com', 'member' => (string) $this->member->id]],
        'projects' => [['key' => '|kontoret', 'billable' => false]],
    ])
        ->assertRedirect(route('organizations.import.create', $this->slug))
        ->assertInertiaFlash('importResult.created', 3)
        ->assertInertiaFlash('importResult.projectsCreated', 2)
        ->assertInertiaFlash('importResult.skippedCount', 0);

    expect(TimeEntry::query()->where('user_id', $this->member->id)->count())->toBe(2)
        ->and(Project::query()->where('name', 'Kontoret')->sole()->is_billable)->toBeFalse();

    // The upload is gone after the import.
    $this->get(route('organizations.import.show', [$this->slug, $token]))
        ->assertRedirect(route('organizations.import.create', $this->slug))
        ->assertInertiaFlash('toast.type', 'warning');
});

it('rejects files that are not Clockify exports', function () {
    ($this->upload)($this->owner, "Name,Hours\nAnna,8\n")->assertSessionHasErrors('file');
});

it('imports Harvest clocks and date-only rows with equal durations without creating duplicates on reupload', function () {
    $this->owner->update(['timezone' => 'Europe/Stockholm']);
    $this->member->update(['name' => 'Åsa Lind']);
    $token = importToken((string) ($this->uploadExample)('harvest', 'harvest-detailed-time.csv')->assertRedirect()->headers->get('Location'));
    $previewRoute = route('organizations.import.show', [$this->slug, $token]);

    $response = $this->get($previewRoute)
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.props.platform', 'harvest')
            ->where('_inertiaui_modal.props.preview.rows', 4)
            ->where('_inertiaui_modal.props.preview.dateOnlyRows', 2)
            ->where('_inertiaui_modal.props.preview.importable', 3)
            ->where('_inertiaui_modal.props.preview.members.0.email', null)
            ->where('_inertiaui_modal.props.preview.members.0.memberId', $this->member->id)
            ->where('_inertiaui_modal.props.preview.members.1.memberId', null));
    expect(TimeEntry::query()->count())->toBe(0);
    $robin = $response->viewData('page')['props']['_inertiaui_modal']['props']['preview']['members'][1]['key'];
    $choices = ['members' => [['key' => $robin, 'member' => (string) $this->owner->id]]];

    $this->get(route('organizations.import.show', [$this->slug, $token, ...$choices]))
        ->assertInertia(fn (Assert $page) => $page->where('_inertiaui_modal.props.preview.importable', 4));
    $this->post(route('organizations.import.run', [$this->slug, $token]), $choices)
        ->assertRedirect(route('organizations.import.create', [$this->slug, 'platform' => 'harvest']))
        ->assertInertiaFlash('importResult.created', 4);

    $entries = TimeEntry::query()->orderBy('id')->get();
    expect($entries->pluck('duration_seconds')->all())->toBe([2700, 2700, 3900, 3660])
        ->and($entries[0]->started_at->setTimezone('Europe/Stockholm')->format('Y-m-d H:i'))->toBe('2026-09-14 00:00')
        ->and($entries[1]->started_at->equalTo($entries[0]->started_at))->toBeTrue()
        ->and($entries[0]->description)->toBe('Design – Startsidan, första utkastet')
        ->and($entries[0]->is_billable)->toBeTrue()
        ->and($entries[1]->is_billable)->toBeFalse()
        ->and($entries[2]->user_id)->toBe($this->owner->id)
        ->and($entries[2]->ended_at->setTimezone('Europe/Stockholm')->format('Y-m-d H:i'))->toBe('2026-09-16 00:35');

    $token = importToken((string) ($this->uploadExample)('harvest', 'harvest-detailed-time.csv')->headers->get('Location'));
    $this->get(route('organizations.import.show', [$this->slug, $token, ...$choices]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.props.preview.importable', 0)
            ->where('_inertiaui_modal.props.preview.alreadyImported', 4));
    expect(TimeEntry::query()->count())->toBe(4);
});

it('keeps same-name Harvest employees separate and requires a choice for each', function () {
    $this->member->update(['name' => 'Åsa Lind']);
    $csv = "Date,Project,Hours,First Name,Last Name,Employee Id\n"
        ."2026-09-14,Webb,1,Åsa,Lind,E-104\n"
        ."2026-09-14,Webb,1,Åsa,Lind,E-105\n";

    $response = $this->actingAs($this->owner)->post(route('organizations.import.store', $this->slug), [
        'platform' => 'harvest',
        'file' => UploadedFile::fake()->createWithContent('harvest.csv', $csv),
    ])->assertRedirect();

    $this->get((string) $response->headers->get('Location'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('_inertiaui_modal.props.preview.members', 2)
            ->where('_inertiaui_modal.props.preview.importable', 0)
            ->where('_inertiaui_modal.props.preview.members.0.sourceUserId', 'E-104')
            ->where('_inertiaui_modal.props.preview.members.1.sourceUserId', 'E-105')
            ->where('_inertiaui_modal.props.preview.members.0.memberId', null)
            ->where('_inertiaui_modal.props.preview.members.1.memberId', null));
});

it('imports Toggl Track detailed and yearly CSV exports through the same preview', function (string $filename, array $durations) {
    $this->member->update(['email' => 'mira@example.com', 'name' => 'A different display name']);
    $fallback = Project::factory()->for($this->organization)->create();
    $choices = ['project_for_rows_without_project' => $fallback->id];
    $token = importToken((string) ($this->uploadExample)('toggl-track', $filename)->assertRedirect()->headers->get('Location'));

    $this->get(route('organizations.import.show', [$this->slug, $token, ...$choices]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.props.platform', 'toggl-track')
            ->where('_inertiaui_modal.props.preview.importable', count($durations))
            ->where('_inertiaui_modal.props.preview.members.0.memberId', $this->member->id));
    $this->post(route('organizations.import.run', [$this->slug, $token]), $choices)
        ->assertRedirect(route('organizations.import.create', [$this->slug, 'platform' => 'toggl-track']))
        ->assertInertiaFlash('importResult.created', count($durations));

    $entries = TimeEntry::query()->with('tags')->orderBy('id')->get();
    expect($entries->pluck('duration_seconds')->all())->toBe($durations)
        ->and($entries->pluck('source')->unique()->all())->toBe([TimeEntrySource::Import]);

    if (count($durations) === 2) {
        expect($entries[0]->tagNames())->toBe(['Möte', 'Release'])
            ->and($entries[0]->description)->toBe('Utveckling – Byggde "kassan", steg 1');
    } else {
        expect($entries[0]->project_id)->toBe($fallback->id)
            ->and($entries[0]->is_billable)->toBeFalse();
    }
})->with([
    'detailed' => ['toggl-track-detailed.csv', [2705, 909]],
    'yearly' => ['toggl-track-time-entries.csv', [1800]],
]);

it('validates the platform and rejects exports from a different platform', function () {
    ($this->uploadExample)('unknown', 'harvest-detailed-time.csv')->assertSessionHasErrors('platform');
    ($this->uploadExample)('toggl-track', 'harvest-detailed-time.csv')->assertSessionHasErrors('file');
    ($this->uploadExample)('harvest', 'toggl-track-detailed.csv')->assertSessionHasErrors('file');
    ($this->uploadExample)('clockify', 'toggl-track-detailed.csv')->assertSessionHasErrors('file');
});

it('confirms Fortnox columns before preview and imports worked time while skipping absence', function () {
    $this->owner->update(['name' => 'Robin Test', 'timezone' => 'Europe/Stockholm']);
    $this->member->update(['name' => 'Åsa Test']);
    $fallback = Project::factory()->for($this->organization)->create();
    $token = importToken((string) ($this->uploadExample)('fortnox-tid', 'fortnox-tid-detailed.csv')->assertRedirect()->headers->get('Location'));
    $params = [$this->slug, $token];
    $mapping = [
        'date' => 'datum', 'person' => 'användare', 'client' => 'kund', 'project' => 'projekt',
        'worked_hours' => 'arbetade h', 'start_time' => 'starttid', 'end_time' => 'stopptid',
        'registration_code' => 'registreringskod', 'registration_id' => 'registrerings-id',
    ];

    $this->get(route('organizations.import.show', $params))->assertInertia(fn (Assert $page) => $page
        ->where('_inertiaui_modal.props.preview', null)
        ->where('_inertiaui_modal.props.fortnoxMapping.headers.0.label', 'Datum')
        ->where('_inertiaui_modal.props.fortnoxMapping.columns.date', 'datum'));
    $this->post(route('organizations.import.run', $params))->assertRedirect(route('organizations.import.show', $params));
    $this->post(route('organizations.import.configure-fortnox', $params), ['columns' => ['date' => 'datum', 'person' => 'not a header']])
        ->assertSessionHasErrors('columns');

    $admin = User::factory()->withoutOrganization()->create(['current_organization_id' => $this->organization->id]);
    $this->organization->members()->attach($admin, ['role' => OrganizationRole::Admin->value]);
    $this->actingAs($admin)->post(route('organizations.import.configure-fortnox', $params), ['columns' => $mapping])
        ->assertRedirect(route('organizations.import.create', $this->slug));

    $configured = $this->actingAs($this->owner)->post(route('organizations.import.configure-fortnox', $params), ['columns' => $mapping])
        ->assertRedirect();
    $newToken = importToken((string) $configured->headers->get('Location'));
    $params = [$this->slug, $newToken];
    $choices = ['project_for_rows_without_project' => $fallback->id];
    $this->get(route('organizations.import.show', [...$params, 'map_columns' => 1]))
        ->assertInertia(fn (Assert $page) => $page->where('_inertiaui_modal.props.fortnoxMapping.columns.registration_id', 'registrerings-id'));
    $this->get(route('organizations.import.show', [...$params, ...$choices]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.props.preview.importable', 3)
            ->where('_inertiaui_modal.props.preview.dateOnlyRows', 2)
            ->where('_inertiaui_modal.props.preview.skippedCount', 1));
    expect(TimeEntry::query()->count())->toBe(0);

    $this->post(route('organizations.import.run', $params), $choices)
        ->assertInertiaFlash('importResult.created', 3)
        ->assertInertiaFlash('importResult.seconds', 12600)
        ->assertRedirect(route('organizations.import.create', [$this->slug, 'platform' => 'fortnox-tid']));
    expect(TimeEntry::query()->where('project_id', $fallback->id)->sole()->duration_seconds)->toBe(1800);
});

it('imports Tempo worklogs with exact logged and billable seconds and recognizes their source IDs', function () {
    $this->owner->update(['name' => 'Robin Berg', 'timezone' => 'Europe/Stockholm']);
    $this->member->update(['name' => 'Åsa Lind']);
    $upload = fn () => importToken((string) ($this->uploadExample)('tempo-timesheets', 'tempo-timesheets-logged-time.csv')
        ->assertRedirect()->headers->get('Location'));
    $token = $upload();

    $this->get(route('organizations.import.show', [$this->slug, $token]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.props.preview.rows', 3)
            ->where('_inertiaui_modal.props.preview.importable', 4)
            ->where('_inertiaui_modal.props.preview.partiallyBillableRows', 1)
            ->where('_inertiaui_modal.props.preview.importableSeconds', 14401));
    $this->post(route('organizations.import.run', [$this->slug, $token]))
        ->assertInertiaFlash('importResult.created', 4);
    $entries = TimeEntry::query()->orderBy('id')->get();
    expect($entries->pluck('duration_seconds')->all())->toBe([3600, 1801, 1800, 7200])
        ->and($entries->pluck('is_billable')->all())->toBe([true, false, false, true])
        ->and($entries[0]->ended_at->equalTo($entries[1]->started_at))->toBeTrue();
    $this->get(route('organizations.import.show', [$this->slug, $upload()]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.props.preview.importable', 0)
            ->where('_inertiaui_modal.props.preview.alreadyImported', 4));

    $contents = str_replace('1.00,3600,8701', '1.50,5401,8701', (string) file_get_contents(base_path('tests/Fixtures/Imports/tempo-timesheets-logged-time.csv')));
    $response = $this->post(route('organizations.import.store', $this->slug), [
        'platform' => 'tempo-timesheets',
        'file' => UploadedFile::fake()->createWithContent('tempo-edited.csv', $contents),
    ])->assertRedirect();
    $this->get((string) $response->headers->get('Location'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.props.preview.importable', 0)
            ->where('_inertiaui_modal.props.preview.skippedCount', 1));
    expect(TimeEntry::query()->count())->toBe(4);
});

it('imports QuickBooks Time clocked and manual time with member and job mapping', function () {
    $this->owner->update(['name' => 'Noah Sund', 'timezone' => 'Europe/Stockholm']);
    $this->member->update(['email' => 'alva@example.com']);
    $token = importToken((string) ($this->uploadExample)('quickbooks-time', 'quickbooks-time-itemized.csv')->assertRedirect()->headers->get('Location'));

    $this->get(route('organizations.import.show', [$this->slug, $token]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.props.platform', 'quickbooks-time')
            ->where('_inertiaui_modal.props.preview.importable', 3)
            ->where('_inertiaui_modal.props.preview.dateOnlyRows', 1));
    $this->post(route('organizations.import.run', [$this->slug, $token]))
        ->assertInertiaFlash('importResult.created', 3);
    $entries = TimeEntry::query()->with('project.client')->orderBy('id')->get();
    expect($entries->pluck('duration_seconds')->all())->toBe([7800, 6300, 3900])
        ->and($entries[0]->project->name)->toBe('Webb › Underhåll')
        ->and($entries[0]->project->client->name)->toBe('Nordverk')
        ->and($entries[1]->user_id)->toBe($this->owner->id)
        ->and($entries[1]->is_billable)->toBeFalse()
        ->and($entries[2]->ended_at->setTimezone('Europe/Stockholm')->toDateString())->toBe('2026-04-16');
});

it('keeps an upload private to the user and organization that made it', function () {
    $token = importToken((string) ($this->upload)($this->owner)->headers->get('Location'));

    $admin = User::factory()->withoutOrganization()->create(['current_organization_id' => $this->organization->id]);
    $this->organization->members()->attach($admin, ['role' => OrganizationRole::Admin->value]);
    $outsider = User::factory()->create();

    // Another admin in the same organization can't read or import it.
    $this->actingAs($admin)
        ->get(route('organizations.import.show', [$this->slug, $token]))
        ->assertRedirect(route('organizations.import.create', $this->slug));
    $this->actingAs($admin)
        ->post(route('organizations.import.run', [$this->slug, $token]))
        ->assertRedirect(route('organizations.import.create', $this->slug));

    // Someone outside the organization can't reach it at all.
    $this->actingAs($outsider)
        ->get(route('organizations.import.show', [$this->slug, $token]))
        ->assertForbidden();

    expect(TimeEntry::query()->withoutGlobalScopes()->count())->toBe(0);
});

it('cancels an upload', function () {
    $token = importToken((string) ($this->upload)($this->owner)->headers->get('Location'));

    $this->delete(route('organizations.import.destroy', [$this->slug, $token]))
        ->assertRedirect(route('organizations.import.create', $this->slug));

    $this->get(route('organizations.import.show', [$this->slug, $token]))
        ->assertRedirect(route('organizations.import.create', $this->slug));
});

it('prefills each member\'s rate per project from the rate order', function () {
    $this->organization->update(['default_hourly_rate' => 90000]);
    $this->organization->members()->updateExistingPivot($this->member->id, ['hourly_rate' => 95000]);
    $client = Client::factory()->for($this->organization)->create(['name' => 'Acme']);
    $webbshop = Project::factory()->for($this->organization)->for($client)->create(['name' => 'Webbshop', 'hourly_rate' => 110000]);
    $webbshop->members()->attach($this->member, ['hourly_rate' => 120000]);
    $token = importToken((string) ($this->upload)($this->owner)->headers->get('Location'));

    $this->get(route('organizations.import.show', [$this->slug, $token]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.props.preview.currency', 'SEK')
            // Existing project: the member's rate on the project.
            ->where('_inertiaui_modal.props.preview.projects.0.name', 'Webbshop')
            ->where('_inertiaui_modal.props.preview.projects.0.rates.0.memberId', $this->member->id)
            ->where('_inertiaui_modal.props.preview.projects.0.rates.0.defaultRate', 120000)
            ->where('_inertiaui_modal.props.preview.projects.0.rates.0.seconds', 8 * 3600)
            // New project: the organization's default.
            ->where('_inertiaui_modal.props.preview.projects.1.name', 'Kontoret')
            ->where('_inertiaui_modal.props.preview.projects.1.rates.0.memberId', $this->owner->id)
            ->where('_inertiaui_modal.props.preview.projects.1.rates.0.defaultRate', 90000));
});

it('imports with chosen rates and updates entries imported before when asked', function () {
    $token = importToken((string) ($this->upload)($this->owner)->headers->get('Location'));
    $this->post(route('organizations.import.run', [$this->slug, $token]))->assertRedirect();
    expect(TimeEntry::query()->where('user_id', $this->member->id)->sole()->hourly_rate)->toBeNull();

    $token = importToken((string) ($this->upload)($this->owner)->headers->get('Location'));
    $this->get(route('organizations.import.show', [$this->slug, $token]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.props.preview.importable', 0)
            ->where('_inertiaui_modal.props.preview.alreadyImported', 2));

    $this->post(route('organizations.import.run', [$this->slug, $token]), [
        'rates' => [['project' => 'acme|webbshop', 'member' => $this->member->id, 'rate' => 125000]],
        'update_existing' => true,
    ])
        ->assertRedirect(route('organizations.import.create', $this->slug))
        ->assertInertiaFlash('importResult.created', 0)
        ->assertInertiaFlash('importResult.updated', 1);

    expect(TimeEntry::query()->where('user_id', $this->member->id)->sole()->hourly_rate)->toBe(125000)
        ->and(TimeEntry::query()->count())->toBe(2);
});

it('offers pending invitations as people to put time on, matching them on email', function () {
    $invitation = OrganizationInvitation::factory()->for($this->organization)->create(['email' => 'dennis@example.com', 'invited_by' => $this->owner->id]);
    OrganizationInvitation::factory()->for($this->organization)->expired()->create(['email' => 'old@example.com', 'invited_by' => $this->owner->id]);
    $token = importToken((string) ($this->upload)($this->owner)->headers->get('Location'));

    $this->get(route('organizations.import.show', [$this->slug, $token]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.props.preview.importable', 3)
            ->where('_inertiaui_modal.props.preview.members.2.email', 'dennis@example.com')
            ->where('_inertiaui_modal.props.preview.members.2.memberId', -$invitation->id)
            ->has('_inertiaui_modal.props.memberOptions', 3)
            ->where('_inertiaui_modal.props.memberOptions.2.value', (string) -$invitation->id));

    // Nothing is saved before the import.
    expect(User::query()->where('email', 'dennis@example.com')->exists())->toBeFalse();
});

it('tells how many rows are longer than 24 hours and split at midnight', function () {
    $csv = clockifyCsv([
        clockifyRow('Webbshop', 'Acme', 'anna@example.com', '06-22-2026', '8:30', '06-23-2026', '16:30'),
    ]);
    $token = importToken((string) ($this->upload)($this->owner, $csv)->headers->get('Location'));

    $this->get(route('organizations.import.show', [$this->slug, $token]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('_inertiaui_modal.props.preview.splitRows', 1)
            ->where('_inertiaui_modal.props.preview.importable', 2)
            ->where('_inertiaui_modal.props.preview.importableSeconds', 32 * 3600)
            ->where('_inertiaui_modal.props.preview.skippedCount', 0));
});
