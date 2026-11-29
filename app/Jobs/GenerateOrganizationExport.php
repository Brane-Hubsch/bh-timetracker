<?php

namespace App\Jobs;

use App\Enums\OrganizationExportStatus;
use App\Models\OrganizationExport;
use App\Models\Scopes\OrganizationScope;
use App\Services\Exports\OrganizationArchive;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;

class GenerateOrganizationExport implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    // Keep below the database queue's retry_after (90 seconds by default).
    public int $timeout = 75;

    public bool $failOnTimeout = true;

    public function __construct(public readonly string $exportId) {}

    public function handle(OrganizationArchive $archive): void
    {
        $export = $this->findExport();

        if (! $export || $export->status !== OrganizationExportStatus::Pending || $export->expires_at->isPast()) {
            return;
        }

        $organization = $export->organization;
        $requester = $export->requester;

        if (! $organization || ! $requester?->can('export', $organization)) {
            $this->failed();

            return;
        }

        $archive->write($organization, $export->directory(), $export->archivePath());

        $export->update(['status' => OrganizationExportStatus::Ready, 'expires_at' => now()->addHours(24)]);
    }

    public function failed(): void
    {
        $export = $this->findExport();

        if ($export?->status === OrganizationExportStatus::Pending) {
            Storage::disk('local')->deleteDirectory($export->directory());
            $export->update(['status' => OrganizationExportStatus::Failed]);
        }
    }

    private function findExport(): ?OrganizationExport
    {
        return OrganizationExport::withoutGlobalScope(OrganizationScope::class)
            ->with(['organization', 'requester'])
            ->find($this->exportId);
    }
}
