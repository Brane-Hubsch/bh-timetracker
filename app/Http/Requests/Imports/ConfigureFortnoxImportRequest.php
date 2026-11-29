<?php

namespace App\Http\Requests\Imports;

use Illuminate\Foundation\Http\FormRequest;

class ConfigureFortnoxImportRequest extends FormRequest
{
    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'columns' => ['required', 'array:date,person,email,person_id,worked_hours,start_time,end_time,client,project,task,description,billable,registration_id,registration_code'],
            'columns.*' => ['nullable', 'string'],
        ];
    }

    /** @return array<string, string> */
    public function columns(): array
    {
        return array_filter((array) $this->validated('columns'), fn (mixed $column): bool => is_string($column) && $column !== '');
    }
}
