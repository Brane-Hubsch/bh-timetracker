<?php

namespace App\Support;

use App\Enums\AbsenceType;
use App\Models\Organization;

final class AbsenceTypes
{
    public const int MAX_NAME_LENGTH = 80;

    /** @return array<string, array{name: string|null, active: bool}> */
    public static function for(Organization $organization): array
    {
        $defaults = array_fill_keys(
            array_column(AbsenceType::cases(), 'value'),
            ['name' => null, 'active' => true],
        );

        return array_replace($defaults, $organization->absence_type_overrides ?? []);
    }

    /** @return list<array{value: string, label: string, active: bool}> */
    public static function catalog(Organization $organization): array
    {
        $types = [];

        foreach (self::for($organization) as $value => $type) {
            $types[] = [
                'value' => $value,
                'label' => $type['name'] ?? self::defaultLabel($value),
                'active' => $type['active'],
            ];
        }

        return $types;
    }

    /** @return list<array{value: string, label: string}> */
    public static function options(Organization $organization, bool $activeOnly = false): array
    {
        $options = [];

        foreach (self::catalog($organization) as $type) {
            if (! $activeOnly || $type['active']) {
                $options[] = ['value' => $type['value'], 'label' => $type['label']];
            }
        }

        return $options;
    }

    public static function label(Organization $organization, string $value): string
    {
        return $organization->absence_type_overrides[$value]['name'] ?? self::defaultLabel($value);
    }

    private static function defaultLabel(string $value): string
    {
        return AbsenceType::tryFrom($value)?->label() ?? $value;
    }
}
