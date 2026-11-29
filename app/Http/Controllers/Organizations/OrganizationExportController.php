<?php

namespace App\Http\Controllers\Organizations;

use App\Actions\Exports\RequestOrganizationExport;
use App\Enums\OrganizationExportStatus;
use App\Http\Controllers\Controller;
use App\Http\Responses\SettingsOverlayResponse;
use App\Models\Organization;
use App\Models\OrganizationExport;
use App\Models\User;
use Illuminate\Container\Attributes\CurrentUser;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class OrganizationExportController extends Controller
{
    public function show(Request $request, #[CurrentUser] User $user, Organization $organization): SettingsOverlayResponse
    {
        $export = OrganizationExport::forOrganization($organization)
            ->where('requested_by', $user->id)
            ->where('expires_at', '>', now())
            ->latest()
            ->orderByDesc('id')
            ->first();

        return new SettingsOverlayResponse('organizations/export', [
            'organization' => ['name' => $organization->name, 'slug' => $organization->slug, 'logo' => $organization->logoUrl()],
            'permissions' => $user->toOrganizationPermissions($organization),
            'exportError' => $request->session()->get('exportError'),
            'exportRequest' => $export ? ['id' => $export->id, 'status' => $export->status->value, 'expiresAt' => $export->expires_at->toISOString()] : null,
        ]);
    }

    public function store(#[CurrentUser] User $user, Organization $organization, RequestOrganizationExport $requestExport): RedirectResponse
    {
        $requestExport->handle($organization, $user);

        return to_route('organizations.export.show', $organization);
    }

    public function download(#[CurrentUser] User $user, Organization $organization, string $export): BinaryFileResponse|RedirectResponse
    {
        $archive = OrganizationExport::forOrganization($organization)
            ->where('requested_by', $user->id)
            ->where('status', OrganizationExportStatus::Ready)
            ->findOrFail($export);

        $disk = Storage::disk('local');

        if ($archive->expires_at->lessThanOrEqualTo(now()) || $disk->missing($archive->archivePath())) {
            return to_route('organizations.export.show', $organization)
                ->with('exportError', __('This export is no longer available. Create a new export to download it.'));
        }

        Log::info('Organization export download requested', [
            'organization_id' => $organization->id,
            'user_id' => $user->id,
            'export_id' => $archive->id,
        ]);

        $date = $archive->created_at->format('Y-m-d');

        return response()->download($disk->path($archive->archivePath()), "timereport-{$organization->slug}-{$date}.zip", [
            'Content-Type' => 'application/zip',
            'Cache-Control' => 'private, no-store',
        ])->setPrivate();
    }
}
