<?php

namespace App\Support;

use App\Enums\Accent;
use App\Enums\ContrastPreference;
use App\Enums\Theme;
use App\Models\Organization;
use App\Models\User;

/**
 * The look a page renders with: the user's theme and contrast, and their own accent colour, else the
 * organization's, else violet. Guests get the defaults.
 */
class ThemePreferences
{
    /**
     * @return array{theme: string, accent: string, ownAccent: string|null, organizationAccent: string, contrast: string}
     */
    public static function for(?User $user, ?Organization $organization): array
    {
        $organizationAccent = $organization->accent ?? Accent::Violet;
        $organizationAccent = $organizationAccent instanceof Accent ? $organizationAccent->value : $organizationAccent;
        $ownAccent = $user?->accent;
        $ownAccent = $ownAccent instanceof Accent ? $ownAccent->value : $ownAccent;

        return [
            'theme' => ($user->theme ?? Theme::Standard)->value,
            'accent' => $ownAccent ?? $organizationAccent,
            'ownAccent' => $ownAccent,
            'organizationAccent' => $organizationAccent,
            'contrast' => ($user->contrast ?? ContrastPreference::System)->value,
        ];
    }
}
