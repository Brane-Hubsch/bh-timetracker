<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class NumberFormatUpdateRequest extends FormRequest
{
    /** @return array<string, array<mixed>> */
    public function rules(): array
    {
        return [
            'number_format' => ['present', 'nullable', 'array:decimal,grouping', 'required_array_keys:decimal,grouping'],
            'number_format.decimal' => ['required_with:number_format', Rule::in(['comma', 'period'])],
            'number_format.grouping' => ['required_with:number_format', Rule::in(['comma', 'period', 'space', 'none']), 'different:number_format.decimal'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return ['number_format.grouping.different' => __('Use different separators for decimals and thousands.')];
    }

    /** @return array{decimal: 'comma'|'period', grouping: 'comma'|'period'|'space'|'none'}|null */
    public function numberFormat(): ?array
    {
        /** @var array{decimal: 'comma'|'period', grouping: 'comma'|'period'|'space'|'none'}|null $format */
        $format = $this->validated('number_format');

        return $format;
    }
}
