<?php

namespace App\Concerns;

use App\Enums\Accent;
use Illuminate\Database\Eloquent\Casts\Attribute;

trait HasAccentColor
{
    /** @return Attribute<Accent|string|null, Accent|string|null> */
    protected function accent(): Attribute
    {
        return Attribute::make(
            get: fn (mixed $value): Accent|string|null => is_string($value) ? (Accent::tryFrom($value) ?? $value) : null,
            set: fn (Accent|string|null $value): ?string => $value instanceof Accent ? $value->value : $value,
        );
    }
}
