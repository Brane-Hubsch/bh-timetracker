<?php

namespace App\Http\Controllers\Organizations;

use App\Actions\Imports\ImportClockifyProjects;
use App\Actions\Imports\ImportTimeEntries;
use App\Enums\ImportPlatform;
use App\Http\Controllers\Controller;
use App\Http\Requests\Imports\ConfigureFortnoxImportRequest;
use App\Http\Requests\Imports\TimeEntryImportChoicesRequest;
use App\Http\Requests\Imports\UploadImportRequest;
use App\Http\Responses\SettingsOverlayResponse;
use App\Models\Organization;
use App\Models\Project;
use App\Models\User;
use App\Services\Imports\ClockifyCsv;
use App\Services\Imports\ClockifyProjectPlan;
use App\Services\Imports\ClockifyProjectsCsv;
use App\Services\Imports\FortnoxTidCsv;
use App\Services\Imports\HarvestCsv;
use App\Services\Imports\QuickBooksTimeCsv;
use App\Services\Imports\TempoTimesheetsCsv;
use App\Services\Imports\TimeEntryCsvReader;
use App\Services\Imports\TimeEntryImportCsv;
use App\Services\Imports\TimeEntryImportPlan;
use App\Services\Imports\TogglTrackCsv;
use App\Support\PendingImports;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

/**
 * Import time entries in three steps: upload the CSV export, review a preview (map users to
 * members, choose billable for new projects and the hourly rate per member and project), then
 * import. Rates are only shown to and taken from users who may see rates.
 *
 * Clockify's project export goes through the same steps (told apart by its columns): it creates and
 * updates projects with their status, visibility, note, estimate and members, before old time is
 * imported onto them.
 */
class OrganizationImportController extends Controller
{
    /** Skipped rows listed in the preview and the result; the rest are only counted. */
    private const int MAX_LISTED_SKIPPED = 300;

    public function __construct(private readonly PendingImports $pendingImports)
    {
        //
    }

    public function create(Request $request, #[CurrentUser] User $user, Organization $organization): SettingsOverlayResponse
    {
        Gate::authorize('import', $organization);

        $selected = $request->query('platform');
        $platform = is_string($selected) ? ImportPlatform::tryFrom($selected) : null;

        return new SettingsOverlayResponse('organizations/import', [
            'organization' => ['name' => $organization->name, 'slug' => $organization->slug, 'logo' => $organization->logoUrl()],
            'permissions' => $user->toOrganizationPermissions($organization),
            'platform' => ($platform ?? ImportPlatform::Clockify)->value,
            'preview' => null,
        ]);
    }

    public function store(UploadImportRequest $request, #[CurrentUser] User $user, Organization $organization): RedirectResponse
    {
        Gate::authorize('import', $organization);

        $contents = $request->csvContents();
        $platform = $request->platform();
        if ($platform !== ImportPlatform::FortnoxTid) {
            $this->read($platform, $contents);
        } elseif (count(TimeEntryCsvReader::columns($contents)) < 3) {
            throw ValidationException::withMessages(['file' => __('The Fortnox CSV needs a header row with at least three columns.')]);
        }

        $token = $this->pendingImports->put($organization, $user, $platform, $contents);

        return to_route('organizations.import.show', ['organization' => $organization->slug, 'import' => $token]);
    }

    public function show(TimeEntryImportChoicesRequest $request, #[CurrentUser] User $user, Organization $organization, string $import): SettingsOverlayResponse|RedirectResponse
    {
        Gate::authorize('import', $organization);

        $pending = $this->pendingImports->get($organization, $user, $import);

        if ($pending === null) {
            return $this->expired($organization);
        }

        if ($pending['platform'] === ImportPlatform::FortnoxTid && ($pending['columns'] === null || $request->boolean('map_columns'))) {
            return new SettingsOverlayResponse('organizations/import', [
                'organization' => ['name' => $organization->name, 'slug' => $organization->slug, 'logo' => $organization->logoUrl()],
                'permissions' => $user->toOrganizationPermissions($organization),
                'platform' => ImportPlatform::FortnoxTid->value,
                'preview' => null,
                'fortnoxMapping' => [
                    'token' => $import,
                    'headers' => collect(TimeEntryCsvReader::headerLabels($pending['contents']))
                        ->map(fn (string $label, string $key) => ['value' => $key, 'label' => $label])->values(),
                    'columns' => (object) ($pending['columns'] ?? FortnoxTidCsv::suggestColumns($pending['contents'])),
                ],
            ]);
        }

        $csv = $this->read($pending['platform'], $pending['contents'], $pending['columns']);

        if ($csv instanceof ClockifyProjectsCsv) {
            return $this->projectPreview($request, $user, $organization, $import, $csv);
        }

        $canSetRates = $user->can('viewRates', $organization);
        $plan = new TimeEntryImportPlan($organization, $user, $csv, $request->memberMap(), $request->billableByProject(), $canSetRates ? $request->rates() : [], $request->projectForRowsWithoutProject());
        $rates = collect($plan->rates)->groupBy('projectKey');

        return new SettingsOverlayResponse('organizations/import', [
            'organization' => ['name' => $organization->name, 'slug' => $organization->slug, 'logo' => $organization->logoUrl()],
            'permissions' => $user->toOrganizationPermissions($organization),
            'platform' => $pending['platform']->value,
            'preview' => [
                'token' => $import,
                'dateFormat' => strtr($plan->csv->dateFormat, ['m' => 'MM', 'n' => 'M', 'd' => 'DD', 'j' => 'D', 'Y' => 'YYYY']),
                'timezone' => $plan->timezone(),
                'from' => $plan->from,
                'to' => $plan->to,
                'rows' => count($plan->csv->rows) + count($plan->csv->errors),
                'importable' => count($plan->entries),
                'importableSeconds' => $plan->importableSeconds(),
                'splitRows' => $plan->splitRows,
                'dateOnlyRows' => $plan->dateOnlyRows,
                'partiallyBillableRows' => $plan->partiallyBillableRows,
                'rowsWithoutProject' => $plan->rowsWithoutProject,
                'projectForRowsWithoutProject' => $plan->projectForRowsWithoutProject,
                'members' => $plan->members,
                'projects' => array_map(fn (array $project) => [
                    'key' => $project['key'],
                    'name' => $project['name'],
                    'client' => $project['client'],
                    'isNew' => $project['projectId'] === null,
                    'isArchived' => $project['isArchived'],
                    'billable' => $project['billable'],
                    'entries' => $project['entries'],
                    'seconds' => $project['seconds'],
                    'rates' => $canSetRates ? $rates->get($project['key'], collect())->map(fn (array $rate) => [
                        'memberId' => $rate['userId'],
                        'name' => $rate['name'],
                        'avatar' => $rate['avatar'],
                        'entries' => $rate['entries'],
                        'seconds' => $rate['seconds'],
                        'defaultRate' => $rate['defaultRate'],
                        'rate' => $rate['rate'],
                    ])->values()->all() : null,
                ], $plan->projects),
                'currency' => $organization->currency,
                'alreadyImported' => count($plan->alreadyImported),
                'newClients' => $plan->newClients,
                'skipped' => array_slice($plan->skipped, 0, self::MAX_LISTED_SKIPPED),
                'skippedCount' => count($plan->skipped),
                'skippedReasons' => $this->reasons($plan->skipped),
            ],
            // Projects that rows without a project can go to, archived ones last.
            'projectOptions' => fn () => Project::query()->forOrganization($organization)->with('client')
                ->orderByRaw('CASE WHEN archived_at IS NULL THEN 0 ELSE 1 END')->orderBy('name')->get()
                ->map(fn (Project $project) => [
                    'value' => (string) $project->id,
                    'label' => $project->client ? "{$project->name} · {$project->client->name}" : $project->name,
                ])->values(),
            'memberOptions' => $organization->members()->wherePivotNull('deactivated_at')->orderBy('name')->get()
                ->map(fn (User $member) => ['value' => (string) $member->id, 'label' => "{$member->name} ({$member->email})"])
                ->concat(collect($plan->invitations)->map(fn (array $item, int $memberId) => [
                    'value' => (string) $memberId,
                    'label' => __(':email (invited)', ['email' => $item['invitation']->email]),
                ]))
                ->values(),
        ]);
    }

    public function configureFortnox(ConfigureFortnoxImportRequest $request, #[CurrentUser] User $user, Organization $organization, string $import): RedirectResponse
    {
        Gate::authorize('import', $organization);
        $pending = $this->pendingImports->get($organization, $user, $import);

        if ($pending === null) {
            return $this->expired($organization);
        }
        abort_unless($pending['platform'] === ImportPlatform::FortnoxTid, 404);

        $columns = $request->columns();
        FortnoxTidCsv::fromString($pending['contents'], $columns);
        $token = $this->pendingImports->put($organization, $user, ImportPlatform::FortnoxTid, $pending['contents'], $columns);
        $this->pendingImports->forget($organization, $user, $import);

        return to_route('organizations.import.show', ['organization' => $organization->slug, 'import' => $token]);
    }

    public function import(TimeEntryImportChoicesRequest $request, #[CurrentUser] User $user, Organization $organization, string $import, ImportTimeEntries $importEntries, ImportClockifyProjects $importProjects): RedirectResponse
    {
        Gate::authorize('import', $organization);

        $pending = $this->pendingImports->get($organization, $user, $import);

        if ($pending === null) {
            return $this->expired($organization);
        }

        if ($pending['platform'] === ImportPlatform::FortnoxTid && $pending['columns'] === null) {
            return to_route('organizations.import.show', ['organization' => $organization->slug, 'import' => $import]);
        }

        $csv = $this->read($pending['platform'], $pending['contents'], $pending['columns']);

        if ($csv instanceof ClockifyProjectsCsv) {
            $result = $importProjects->handle($organization, $csv, $request->billableByProject());
            $this->pendingImports->forget($organization, $user, $import);
            Inertia::flash('projectImportResult', $result);
            Inertia::flash('toast', ['type' => 'success', 'message' => __('Projects imported: :created new, :updated updated.', $result)]);

            return to_route('organizations.import.create', ['organization' => $organization->slug]);
        }

        $rates = $user->can('viewRates', $organization) ? $request->rates() : [];
        $result = $importEntries->handle($organization, $user, $csv, $request->memberMap(), $request->billableByProject(), $rates, $request->updateExisting(), $request->projectForRowsWithoutProject());
        $this->pendingImports->forget($organization, $user, $import);

        Inertia::flash('importResult', [
            ...$result,
            'skipped' => array_slice($result['skipped'], 0, self::MAX_LISTED_SKIPPED),
            'skippedCount' => count($result['skipped']),
        ]);
        Inertia::flash('toast', ['type' => 'success', 'message' => $result['created'] === 0
            ? trans_choice(':count entry updated.|:count entries updated.', $result['updated'], ['count' => $result['updated']])
            : trans_choice(':count entry imported.|:count entries imported.', $result['created'], ['count' => $result['created']])]);

        return $this->uploadPage($organization, $pending['platform']);
    }

    public function destroy(#[CurrentUser] User $user, Organization $organization, string $import): RedirectResponse
    {
        Gate::authorize('import', $organization);

        $pending = $this->pendingImports->get($organization, $user, $import);
        $this->pendingImports->forget($organization, $user, $import);

        return $this->uploadPage($organization, $pending['platform'] ?? ImportPlatform::Clockify);
    }

    private function uploadPage(Organization $organization, ImportPlatform $platform): RedirectResponse
    {
        $parameters = ['organization' => $organization->slug];

        if ($platform !== ImportPlatform::Clockify) {
            $parameters['platform'] = $platform->value;
        }

        return to_route('organizations.import.create', $parameters);
    }

    /** @param array<string, string>|null $columns */
    private function read(ImportPlatform $platform, string $contents, ?array $columns = null): TimeEntryImportCsv|ClockifyProjectsCsv
    {
        return match ($platform) {
            ImportPlatform::Clockify => ClockifyProjectsCsv::matches($contents)
                ? ClockifyProjectsCsv::fromString($contents)
                : ClockifyCsv::fromString($contents),
            ImportPlatform::Harvest => HarvestCsv::fromString($contents),
            ImportPlatform::TogglTrack => TogglTrackCsv::fromString($contents),
            ImportPlatform::FortnoxTid => FortnoxTidCsv::fromString($contents, $columns ?? []),
            ImportPlatform::TempoTimesheets => TempoTimesheetsCsv::fromString($contents),
            ImportPlatform::QuickBooksTime => QuickBooksTimeCsv::fromString($contents),
        };
    }

    /**
     * The preview of a project export: which projects are created, and how existing ones change.
     */
    private function projectPreview(TimeEntryImportChoicesRequest $request, User $user, Organization $organization, string $import, ClockifyProjectsCsv $csv): SettingsOverlayResponse
    {
        $plan = new ClockifyProjectPlan($organization, $csv, $request->billableByProject());

        return new SettingsOverlayResponse('organizations/import', [
            'organization' => ['name' => $organization->name, 'slug' => $organization->slug, 'logo' => $organization->logoUrl()],
            'permissions' => $user->toOrganizationPermissions($organization),
            'platform' => ImportPlatform::Clockify->value,
            'preview' => null,
            'projectPreview' => [
                'token' => $import,
                'projects' => array_map(fn (array $project) => [
                    'key' => $project['key'],
                    'name' => $project['name'],
                    'client' => $project['client'],
                    'isNew' => $project['projectId'] === null,
                    'archived' => $project['archived'],
                    'private' => $project['private'],
                    'estimateSeconds' => $project['estimateSeconds'],
                    'note' => $project['note'],
                    'billable' => $project['billable'],
                    'members' => $project['members'],
                    'changes' => $project['changes'],
                ], $plan->projects),
                'newCount' => count($plan->newProjects()),
                'changedCount' => count($plan->changedProjects()),
                'newClients' => $plan->newClients,
                'unknownMembers' => $plan->unknownMembers,
            ],
        ]);
    }

    /**
     * How many rows are skipped for each reason, most common first.
     *
     * @param  array<int, array{reason: string}>  $skipped
     * @return array<int, array{reason: string, count: int}>
     */
    private function reasons(array $skipped): array
    {
        return collect($skipped)
            ->countBy('reason')
            ->sortDesc()
            ->map(fn (int $count, string $reason) => ['reason' => $reason, 'count' => $count])
            ->values()
            ->all();
    }

    private function expired(Organization $organization): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'warning', 'message' => __('The upload has expired. Upload the file again.')]);

        return to_route('organizations.import.create', ['organization' => $organization->slug]);
    }
}
