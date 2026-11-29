<?php

namespace App\Actions\Exports;

use App\Models\OrganizationExport;
use Illuminate\Support\Facades\Storage;

class PruneOrganizationExports
{
    public function handle(): void
    {
        OrganizationExport::withoutGlobalScopes()
            ->where('expires_at', '<=', now())
            ->eachById(function (OrganizationExport $export) {
                if (Storage::disk('local')->deleteDirectory($export->directory())) {
                    $export->delete();
                }
            });
    }
}
