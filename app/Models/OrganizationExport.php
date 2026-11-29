<?php

namespace App\Models;

use App\Enums\OrganizationExportStatus;
use App\Models\Concerns\BelongsToOrganization;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property int|null $organization_id
 * @property int|null $requested_by
 * @property OrganizationExportStatus $status
 * @property Carbon $expires_at
 * @property Carbon $created_at
 * @property-read Organization|null $organization
 * @property-read User|null $requester
 */
#[Fillable(['organization_id', 'requested_by', 'status', 'expires_at'])]
class OrganizationExport extends Model
{
    use BelongsToOrganization, HasUuids;

    /** @return BelongsTo<User, $this> */
    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function directory(): string
    {
        return 'organization-exports/'.$this->id;
    }

    public function archivePath(): string
    {
        return $this->directory().'/export.zip';
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'status' => OrganizationExportStatus::class,
            'expires_at' => 'datetime',
        ];
    }
}
