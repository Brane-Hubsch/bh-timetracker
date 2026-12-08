<?php

namespace App\Actions\Organizations;

use App\Models\Organization;
use App\Support\AbsenceTypes;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class SaveAbsenceType
{
    public function handle(Organization $organization, string $name, bool $active = true, ?string $value = null): void
    {
        DB::transaction(function () use ($organization, $name, $active, $value) {
            // Share the lock with absence writes so a type cannot be disabled halfway through one.
            $locked = Organization::query()->lockForUpdate()->findOrFail($organization->id);
            $types = AbsenceTypes::for($locked);

            if ($value !== null && ! isset($types[$value])) {
                throw new NotFoundHttpException;
            }

            foreach (AbsenceTypes::catalog($locked) as $type) {
                if ($type['value'] !== $value && mb_strtolower($type['label']) === mb_strtolower($name)) {
                    throw ValidationException::withMessages(['name' => __('An absence type with this name already exists.')]);
                }
            }

            $overrides = $locked->absence_type_overrides ?? [];
            $key = $value ?? strtolower((string) Str::ulid());

            // Keep the translated default when the only change is the type's availability.
            $overrides[$key] = [
                'name' => $value !== null && AbsenceTypes::label($locked, $value) === $name ? $types[$key]['name'] : $name,
                'active' => $active,
            ];

            $locked->absence_type_overrides = $overrides;
            $locked->save();
        });
    }
}
