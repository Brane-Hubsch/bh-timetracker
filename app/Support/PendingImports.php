<?php

namespace App\Support;

use App\Enums\ImportPlatform;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/**
 * Uploaded import files between the preview and the import, kept in the cache (shared by all app
 * servers) for a couple of hours and only readable by the user who uploaded them, in their
 * organization.
 */
class PendingImports
{
    private const int TTL_SECONDS = 2 * 60 * 60;

    /** @param array<string, string>|null $columns */
    public function put(Organization $organization, User $user, ImportPlatform $platform, string $contents, ?array $columns = null): string
    {
        $token = (string) Str::uuid();
        Cache::put($this->key($organization, $user, $token), ['platform' => $platform->value, 'contents' => $contents, 'columns' => $columns], self::TTL_SECONDS);

        return $token;
    }

    /** @return array{platform: ImportPlatform, contents: string, columns: array<string, string>|null}|null */
    public function get(Organization $organization, User $user, string $token): ?array
    {
        $pending = Cache::get($this->key($organization, $user, $token));

        // Files uploaded before the platform selector were all Clockify exports.
        if (is_string($pending)) {
            return ['platform' => ImportPlatform::Clockify, 'contents' => $pending, 'columns' => null];
        }

        if (! is_array($pending) || ! is_string($pending['platform'] ?? null) || ! is_string($pending['contents'] ?? null)) {
            return null;
        }

        $platform = ImportPlatform::tryFrom($pending['platform']);

        if ($platform === null) {
            return null;
        }

        $columns = is_array($pending['columns'] ?? null) ? array_filter($pending['columns'], 'is_string') : null;

        return ['platform' => $platform, 'contents' => $pending['contents'], 'columns' => $columns];
    }

    public function forget(Organization $organization, User $user, string $token): void
    {
        Cache::forget($this->key($organization, $user, $token));
    }

    private function key(Organization $organization, User $user, string $token): string
    {
        return "imports:{$organization->id}:{$user->id}:{$token}";
    }
}
