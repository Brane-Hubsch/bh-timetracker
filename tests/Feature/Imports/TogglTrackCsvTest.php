<?php

use App\Services\Imports\TogglTrackCsv;
use Illuminate\Validation\ValidationException;

it('reads a Detailed report with the original start and end, descriptions, tags and billable status', function () {
    $contents = file_get_contents(base_path('tests/Fixtures/Imports/toggl-track-detailed.csv'));
    $csv = TogglTrackCsv::fromString($contents);

    expect($csv->errors)->toBe([])
        ->and($csv->dateFormat)->toBe('Y-m-d')
        ->and($csv->rows)->toHaveCount(2);

    [$first, $second] = $csv->rows;

    expect($first->line)->toBe(2)
        ->and($first->email)->toBe('mira@example.com')
        ->and($first->userName)->toBe('Mira Example')
        ->and($first->client)->toBe('Example Studio')
        ->and($first->project)->toBe('Webbshop')
        ->and($first->combinedDescription())->toBe('Utveckling – Byggde "kassan", steg 1')
        ->and($first->start)->toBe('2026-11-04 23:30:05')
        ->and($first->end)->toBe('2026-11-05 00:15:10')
        ->and($first->tags)->toBe(['Möte', 'Release'])
        ->and($first->billable)->toBeTrue()
        ->and($second->client)->toBeNull()
        ->and($second->description)->toBe('0')
        ->and($second->end)->toBe('2026-11-05 09:15:09')
        ->and($second->billable)->toBeFalse();
});

it('reads a quoted yearly Time Entries CSV with a BOM and rows without a project', function () {
    $contents = file_get_contents(base_path('tests/Fixtures/Imports/toggl-track-time-entries.csv'));
    $csv = TogglTrackCsv::fromString($contents);

    expect($csv->errors)->toBe([])
        ->and($csv->rows)->toHaveCount(1)
        ->and($csv->rows[0]->project)->toBeNull()
        ->and($csv->rows[0]->description)->toBe('Veckoplanering')
        ->and($csv->rows[0]->start)->toBe('2026-11-05 08:15:00')
        ->and($csv->rows[0]->end)->toBe('2026-11-05 08:45:00');
});

it('reads Stop column aliases and a day-first date with 12-hour times', function () {
    $csv = TogglTrackCsv::fromString(<<<'CSV'
        Description,User,Email,Start date,Start time,Stop date,Stop time,Duration
        Avstämning,Mira Example,mira@example.com,30/11/2026,9:05 AM,30/11/2026,1:20 PM,4.25
        CSV);

    expect($csv->errors)->toBe([])
        ->and($csv->dateFormat)->toBe('d/m/Y')
        ->and($csv->rows[0]->start)->toBe('2026-11-30 09:05:00')
        ->and($csv->rows[0]->end)->toBe('2026-11-30 13:20:00')
        ->and($csv->rows[0]->billable)->toBeNull();
});

it('reports rows without an email address or usable clocks by line', function () {
    $csv = TogglTrackCsv::fromString(<<<'CSV'
        User,Email,Start date,Start time,End date,End time,Duration
        Mira Example,mira@example.com,2026-11-05,08:00,2026-11-05,08:30,00:30:00
        Mira Example,,2026-11-05,08:00,2026-11-05,08:30,00:30:00
        Mira Example,mira@example.com,2026-11-05,lunch,2026-11-05,08:30,00:30:00
        Mira Example,mira@example.com,2026-11-05,08:00,,,00:30:00
        CSV);

    expect($csv->rows)->toHaveCount(1)
        ->and($csv->errors)->toBe([
            ['line' => 3, 'message' => __('The row has no email address.')],
            ['line' => 4, 'message' => __('The date or time could not be read.')],
            ['line' => 5, 'message' => __('The date or time could not be read.')],
        ]);
});

it('rejects Clockify time exports without the Toggl Track Duration column', function () {
    TogglTrackCsv::fromString(clockifyCsv([]));
})->throws(ValidationException::class, 'Duration');
