<?php

namespace App\Services\Exports;

use App\Models\Absence;
use App\Models\Client;
use App\Models\Holiday;
use App\Models\Membership;
use App\Models\Organization;
use App\Models\OrganizationInvitation;
use App\Models\Project;
use App\Models\ProjectMember;
use App\Models\RunningTimer;
use App\Models\Tag;
use App\Models\TimeEntry;
use App\Models\User;
use App\Services\Images\ImageStorage;
use DateTimeInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use ZipArchive;

class OrganizationArchive
{
    public function __construct(private readonly ImageStorage $images) {}

    public function write(Organization $organization, string $directory, string $archivePath): void
    {
        $disk = Storage::disk('local');
        $work = $directory.'/work';

        if (! $disk->makeDirectory($work)) {
            throw new RuntimeException('Could not create the export directory.');
        }

        $zip = new ZipArchive;
        $staged = $disk->path($directory.'/export.tmp');

        try {
            if ($zip->open($staged, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
                throw new RuntimeException('Could not open the export archive.');
            }

            try {
                DB::transaction(function () use ($organization, $zip, $disk, $work) {
                    // SQLite already holds a read snapshot for the transaction. PostgreSQL
                    // defaults to a new snapshot per statement, which can break foreign keys
                    // across the generated files if someone edits data during the export.
                    if (DB::getDriverName() === 'pgsql' && DB::transactionLevel() === 1) {
                        DB::statement('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
                    }

                    $freshOrganization = Organization::query()->findOrFail($organization->id);
                    $this->addData($zip, $disk->path($work), $freshOrganization);
                });
            } finally {
                $closed = $zip->close();
            }

            if (! $closed || ! rename($staged, $disk->path($archivePath))) {
                throw new RuntimeException('Could not finalize the export archive.');
            }
        } finally {
            $disk->deleteDirectory($work);
            $disk->delete($directory.'/export.tmp');
        }
    }

    private function addData(ZipArchive $zip, string $work, Organization $organization): void
    {
        $id = $organization->id;
        $this->writeJson($zip, $work, 'organization.json', [[
            ...$this->record($organization, 'id name slug currency default_hourly_rate week_starts_on timezone team_enabled workday_seconds absence_type_overrides accent created_at updated_at'),
            'logo' => $this->addImage($zip, $work, 'images/organization.webp', $organization->logo_path),
        ]]);

        $this->writeJson($zip, $work, 'clients.json', Client::forOrganization($id)->lazyById()->map(fn (Client $client) => [
            ...$this->record($client, 'id name slug organization_number email website notes archived_at created_at updated_at'),
            'logo' => $this->addImage($zip, $work, "images/client-{$client->id}.webp", $client->logo_path),
        ]));

        $this->writeJson($zip, $work, 'projects.json', Project::forOrganization($id)->lazyById()->map(
            fn (Project $project) => $this->record($project, 'id client_id name slug code color is_billable hourly_rate estimate_seconds visibility starts_on ends_on archived_at notes created_at updated_at'),
        ));

        $projectMembers = ProjectMember::query()
            ->whereIn('project_id', Project::forOrganization($id)->select('id'));

        $this->writeJson($zip, $work, 'project_members.json', (clone $projectMembers)->lazyById()->map(
            fn (ProjectMember $member) => $this->record($member, 'id project_id user_id hourly_rate created_at updated_at'),
        ));

        $this->writeJson($zip, $work, 'memberships.json', Membership::query()->where('organization_id', $id)->lazyById()->map(fn (Membership $member) => [
            ...$this->record($member, 'id user_id role hourly_rate deactivated_at week_starts_on working_days workday_seconds created_at updated_at'),
            'avatar' => $this->addImage($zip, $work, "images/member-{$member->id}.webp", $member->avatar_path),
        ]));

        $people = User::query()->select('id', 'name', 'email')->where(function ($query) use ($id, $projectMembers) {
            $query->whereIn('id', Membership::query()->where('organization_id', $id)->select('user_id'))
                ->orWhereIn('id', TimeEntry::forOrganization($id)->select('user_id'))
                ->orWhereIn('id', Absence::forOrganization($id)->select('user_id'))
                ->orWhereIn('id', RunningTimer::forOrganization($id)->select('user_id'))
                ->orWhereIn('id', OrganizationInvitation::query()->where('organization_id', $id)->select('invited_by'))
                ->orWhereIn('id', $projectMembers->select('user_id'));
        });

        $this->writeJson($zip, $work, 'people.json', $people->lazyById()->map(
            fn (User $user) => $this->record($user, 'id name email'),
        ));

        $this->writeJson($zip, $work, 'invitations.json', OrganizationInvitation::query()->where('organization_id', $id)->lazyById()->map(
            fn (OrganizationInvitation $invitation) => $this->record($invitation, 'id email role invited_by expires_at accepted_at created_at updated_at'),
        ));

        $this->writeJson($zip, $work, 'tags.json', Tag::forOrganization($id)->lazyById()->map(
            fn (Tag $tag) => $this->record($tag, 'id name created_at updated_at'),
        ));

        $this->writeJson($zip, $work, 'absences.json', Absence::forOrganization($id)->lazyById()->map(
            fn (Absence $absence) => $this->record($absence, 'id user_id type starts_on ends_on seconds_per_day note created_at updated_at'),
        ));

        $this->writeJson($zip, $work, 'holidays.json', Holiday::forOrganization($id)->lazyById()->map(
            fn (Holiday $holiday) => $this->record($holiday, 'id date name created_at updated_at'),
        ));

        $this->writeJson($zip, $work, 'running_timers.json', RunningTimer::forOrganization($id)->lazyById()->map(
            fn (RunningTimer $timer) => $this->record($timer, 'id user_id project_id description is_billable tags started_at created_at updated_at'),
        ));

        $this->writeTimeEntries($zip, $work, $organization);

        if (! $zip->addFromString('manifest.json', $this->json([
            'format' => 'TimeReport organization export',
            'version' => 1,
            'exported_at' => now()->toIso8601ZuluString(),
            'organization_id' => $id,
            'currency' => $organization->currency,
            'timestamp_timezone' => 'UTC',
            'files' => array_map(fn (int $index) => $zip->getNameIndex($index), range(0, $zip->numFiles - 1)),
        ])) || ! $zip->addFromString('README.txt', <<<'README'
            TimeReport organization export, version 1

            The JSON files are UTF-8 arrays of records. organization.json has one record.
            IDs identify records within this export. user_id and invited_by point to people.json.
            Memberships store organization roles and schedules. Projects link to clients and project
            members link people to projects. Time entry tag_ids point to tags.json. Image fields are
            paths inside the archive and refer to the largest stored WebP version of each upload.

            Timestamps are ISO 8601 in UTC. Calendar dates are YYYY-MM-DD. Durations and estimates
            are in seconds. Hourly rates use the organization's currency in minor units.
            null represents an unset value. Archived clients and projects and deactivated
            memberships are included. Deleted records, personal account settings, authentication
            data and invitation codes are excluded.

            time_entries.csv is a UTF-8, comma-separated view for spreadsheets. It includes a UTF-8
            BOM and stores the Tags column as a JSON array to preserve commas in tag names.
            Some text may be prefixed with an apostrophe for spreadsheet safety. The JSON files
            preserve the original values.

            The archive may contain personal data and financial information. Store it securely.
            README)) {
            throw new RuntimeException('Could not add the export documentation.');
        }
    }

    private function writeTimeEntries(ZipArchive $zip, string $work, Organization $organization): void
    {
        $id = $organization->id;
        $csvPath = $work.'/time_entries.csv';
        $csv = $this->open($csvPath);

        try {
            $this->writeBytes($csv, "\u{FEFF}");
            $this->csvRow($csv, ['ID', 'Project', 'Client', 'Description', 'User', 'Email', 'Tags', 'Billable', 'Start (UTC)', 'End (UTC)', 'Duration (seconds)', 'Hourly rate (minor units)', 'Currency']);

            $entries = TimeEntry::forOrganization($id)->with([
                'user:id,name,email',
                'project' => fn ($query) => $query->where('projects.organization_id', $id),
                'project.client' => fn ($query) => $query->where('clients.organization_id', $id),
                'tags' => fn ($query) => $query->where('tags.organization_id', $id),
            ])->lazyById();

            $this->writeJson($zip, $work, 'time_entries.json', $entries->map(function (TimeEntry $entry) use ($csv, $organization) {
                $record = $this->record($entry, 'id user_id project_id description started_at ended_at duration_seconds is_billable hourly_rate source created_at updated_at');
                $project = $entry->getRelation('project');
                $project = $project instanceof Project ? $project : null;

                $this->csvRow($csv, [
                    $entry->id,
                    $this->spreadsheetText($project?->name),
                    $this->spreadsheetText($project?->client?->name),
                    $this->spreadsheetText($entry->description),
                    $this->spreadsheetText($entry->user->name),
                    $this->spreadsheetText($entry->user->email),
                    $this->json($entry->tagNames()),
                    $entry->is_billable ? 'Yes' : 'No',
                    $entry->started_at->toIso8601ZuluString(),
                    $entry->ended_at->toIso8601ZuluString(),
                    $entry->duration_seconds,
                    $entry->hourly_rate,
                    $organization->currency,
                ]);

                return [...$record, 'tag_ids' => $entry->tags->modelKeys()];
            }));
        } finally {
            fclose($csv);
        }

        $this->addFile($zip, $csvPath, 'time_entries.csv');
    }

    /** @return array<string, mixed> */
    private function record(Model $model, string $columns): array
    {
        $values = $model->only(explode(' ', $columns));

        foreach ($values as $key => $value) {
            if ($value instanceof DateTimeInterface && ($key === 'date' || str_ends_with($key, '_on'))) {
                $values[$key] = $value->format('Y-m-d');
            }
        }

        return $values;
    }

    /** @param  iterable<array<string, mixed>>  $rows */
    private function writeJson(ZipArchive $zip, string $work, string $name, iterable $rows): void
    {
        $path = $work.'/'.$name;
        $file = $this->open($path);

        try {
            $this->writeBytes($file, '[');
            $separator = "\n";
            foreach ($rows as $row) {
                $this->writeBytes($file, $separator.$this->json($row));
                $separator = ",\n";
            }
            $this->writeBytes($file, "\n]\n");
        } finally {
            fclose($file);
        }

        $this->addFile($zip, $path, $name);
    }

    private function addImage(ZipArchive $zip, string $work, string $name, ?string $directory): ?string
    {
        if ($directory === null) {
            return null;
        }

        $source = $this->images->largestStream($directory);

        if ($source === null) {
            throw new RuntimeException('An uploaded image could not be read for the export.');
        }

        $path = $work.'/'.basename($name);

        try {
            $file = $this->open($path);
            try {
                if (stream_copy_to_stream($source, $file) === false) {
                    throw new RuntimeException('Could not copy an uploaded image to the export.');
                }
            } finally {
                fclose($file);
            }
        } finally {
            fclose($source);
        }

        $this->addFile($zip, $path, $name);

        return $name;
    }

    /** @return resource */
    private function open(string $path)
    {
        $file = fopen($path, 'wb');

        if ($file === false) {
            throw new RuntimeException('Could not create an export file.');
        }

        return $file;
    }

    /** @param  resource  $file */
    private function writeBytes($file, string $contents): void
    {
        if (fwrite($file, $contents) !== strlen($contents)) {
            throw new RuntimeException('Could not write an export file.');
        }
    }

    /** @param  resource  $file
     * @param  list<string|int|null>  $values
     */
    private function csvRow($file, array $values): void
    {
        if (fputcsv($file, $values, escape: '', eol: "\r\n") === false) {
            throw new RuntimeException('Could not write the time entries CSV.');
        }
    }

    private function spreadsheetText(?string $text): ?string
    {
        return $text !== null && preg_match('/^(?:[\s\p{Cf}]*[=+@-]|[\t\r\n])/u', $text) ? "'".$text : $text;
    }

    private function json(mixed $data): string
    {
        return json_encode($data, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    private function addFile(ZipArchive $zip, string $path, string $name): void
    {
        if (! $zip->addFile($path, $name)) {
            throw new RuntimeException('Could not add a file to the export archive.');
        }
    }
}
