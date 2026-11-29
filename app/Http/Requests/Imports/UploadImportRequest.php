<?php

namespace App\Http\Requests\Imports;

use App\Enums\ImportPlatform;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\Rule;

class UploadImportRequest extends FormRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'platform' => ['sometimes', 'required', Rule::enum(ImportPlatform::class)],
            'file' => ['required', 'file', 'extensions:csv,txt', 'max:5120'],
        ];
    }

    public function platform(): ImportPlatform
    {
        return $this->enum('platform', ImportPlatform::class) ?? ImportPlatform::Clockify;
    }

    /**
     * The uploaded CSV as text.
     */
    public function csvContents(): string
    {
        $file = $this->file('file');

        return $file instanceof UploadedFile ? (string) $file->get() : '';
    }
}
