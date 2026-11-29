<?php

namespace App\Http\Requests\Organizations;

use App\Enums\Accent;
use App\Rules\OrganizationName;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class UpdateOrganizationRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return Gate::allows('update', $this->route('organization'));
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $section = $this->input('section');

        return [
            'section' => ['sometimes', Rule::in(['general', 'time', 'accent'])],
            ...(in_array($section, [null, 'general'], true) ? [
                'name' => ['required', 'string', 'max:255', new OrganizationName],
            ] : []),
            ...($section !== 'time' ? [
                'accent' => [$section === 'accent' ? 'present' : 'sometimes', 'nullable', 'string', Rule::anyOf([
                    [Rule::enum(Accent::class)],
                    ['regex:/\A#[0-9a-f]{6}\z/i'],
                ])],
            ] : []),
            ...(in_array($section, [null, 'time'], true) ? [
                'currency' => ['required', 'string', 'regex:/^[A-Z]{3}$/'],
                // Stored in the minor currency unit (öre).
                'default_hourly_rate' => ['nullable', 'integer', 'min:0', 'max:100000000'],
                'week_starts_on' => ['required', 'integer', 'between:1,7'],
                'timezone' => ['required', 'string', 'timezone:all'],
                'workday_hours' => ['sometimes', 'numeric', 'min:1', 'max:24'],
            ] : []),
        ];
    }

    /**
     * The validated attributes for UpdateOrganization.
     *
     * @return array{name?: string, currency?: string, default_hourly_rate?: int|null, week_starts_on?: int, timezone?: string, workday_seconds?: int, accent?: Accent|string|null}
     */
    public function settings(): array
    {
        $settings = [];
        $section = $this->input('section');

        if (in_array($section, [null, 'general'], true)) {
            $settings['name'] = $this->string('name')->trim()->value();
        }

        if ($section !== 'time' && $this->has('accent')) {
            $accent = $this->validated('accent');
            $settings['accent'] = is_string($accent) ? (Accent::tryFrom($accent) ?? strtolower($accent)) : null;
        }

        if (in_array($section, [null, 'time'], true)) {
            $settings['currency'] = $this->string('currency')->value();
            $settings['default_hourly_rate'] = $this->filled('default_hourly_rate') ? $this->integer('default_hourly_rate') : null;
            $settings['week_starts_on'] = $this->integer('week_starts_on');
            $settings['timezone'] = $this->string('timezone')->value();
            if ($this->has('workday_hours')) {
                $settings['workday_seconds'] = (int) round($this->float('workday_hours') * 3600);
            }
        }

        return $settings;
    }
}
