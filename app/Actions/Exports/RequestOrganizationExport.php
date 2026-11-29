<?php

namespace App\Actions\Exports;

use App\Enums\OrganizationExportStatus;
use App\Jobs\GenerateOrganizationExport;
use App\Models\Organization;
use App\Models\OrganizationExport;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Throwable;

class RequestOrganizationExport
{
    public function handle(Organization $organization, User $requester): void
    {
        DB::transaction(function () use ($organization, $requester) {
            Organization::query()->lockForUpdate()->findOrFail($organization->id);

            $pending = OrganizationExport::forOrganization($organization)
                ->where('requested_by', $requester->id)
                ->where('status', OrganizationExportStatus::Pending)
                ->where('expires_at', '>', now())
                ->exists();

            if (! $pending) {
                $export = OrganizationExport::query()->create([
                    'organization_id' => $organization->id,
                    'requested_by' => $requester->id,
                    'status' => OrganizationExportStatus::Pending,
                    'expires_at' => now()->addHours(24),
                ]);

                DB::afterCommit(function () use ($organization, $export) {
                    try {
                        GenerateOrganizationExport::dispatch($export->id);
                    } catch (Throwable $exception) {
                        OrganizationExport::forOrganization($organization)
                            ->whereKey($export->id)
                            ->where('status', OrganizationExportStatus::Pending)
                            ->update(['status' => OrganizationExportStatus::Failed]);

                        report($exception);
                    }
                });
            }
        }, attempts: 3);
    }
}
