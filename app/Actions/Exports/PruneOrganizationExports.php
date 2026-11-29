<?php

namespace App\Actions\Exports;

use App\Models\OrganizationExport;
use App\Models\Scopes\OrganizationScope;
use Illuminate\Support\Facades\Storage;

class PruneOrganizationExports
{
    public function handle(): void
    {
        OrganizationExport::withoutGlobalScope(OrganizationScope::class)
            ->where('expires_at', '<=', now())
            ->eachById(function (OrganizationExport $export) {
                if (Storage::disk('local')->deleteDirectory($export->directory())) {
                    $export->delete();
                }
            });
    }
}
