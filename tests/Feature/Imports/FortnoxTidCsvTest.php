<?php

use App\Services\Imports\FortnoxTidCsv;
use Illuminate\Validation\ValidationException;

it('maps known Fortnox labels and imports clocked and manual work registrations', function () {
    // Fictional registrations using labels from the Fortnox Tid documentation.
    $contents = file_get_contents(base_path('tests/Fixtures/Imports/fortnox-tid-detailed.csv'));
    $columns = FortnoxTidCsv::suggestColumns($contents);

    expect($columns)->toMatchArray([
        'date' => 'datum',
        'person' => 'användare',
        'person_id' => 'användar-id',
        'worked_hours' => 'arbetade h',
        'start_time' => 'starttid',
        'end_time' => 'stopptid',
        'task' => 'artikelbenämning',
        'description' => 'anteckning',
        'registration_id' => 'registrerings-id',
        'registration_code' => 'registreringskod',
    ])->not->toHaveKey('billable');

    $csv = FortnoxTidCsv::fromString($contents, $columns);

    expect($csv->rows)->toHaveCount(3)
        ->and(array_column($csv->errors, 'line'))->toBe([5])
        ->and($csv->dateFormat)->toBe('Y-m-d');

    [$clocked, $decimal, $clockDuration] = $csv->rows;

    expect($clocked->userName)->toBe('Åsa Test')
        ->and($clocked->sourceUserId)->toBe('u-21')
        ->and($clocked->sourceReference)->toBe('reg-1')
        ->and($clocked->client)->toBe('Havsbolaget')
        ->and($clocked->project)->toBe('Webb')
        ->and($clocked->combinedDescription())->toBe('Utveckling – Justering, del 1')
        ->and($clocked->start)->toBe('2026-11-23 08:15:00')
        ->and($clocked->end)->toBe('2026-11-23 09:45:00')
        ->and($clocked->billable)->toBeNull()
        ->and($clocked->durationSeconds)->toBeNull()
        ->and($decimal->start)->toBe('2026-11-23 00:00:00')
        ->and($decimal->durationSeconds)->toBe(5400)
        ->and($decimal->billable)->toBeNull()
        ->and($clockDuration->durationSeconds)->toBe(1800)
        ->and($clockDuration->project)->toBeNull();
});

it('accepts an explicit mapping with custom headings', function () {
    $contents = <<< 'CSV'
        Per dygn;Personetikett;I timmar;Avdelningsprojekt;För kund
        23/11/2026;ROBIN@EXAMPLE.COM;1,25;Projekt A;nej
        CSV;
    $csv = FortnoxTidCsv::fromString($contents, [
        'date' => 'Per dygn',
        'email' => 'Personetikett',
        'worked_hours' => 'I timmar',
        'project' => 'Avdelningsprojekt',
        'billable' => 'För kund',
    ]);

    expect($csv->errors)->toBe([])
        ->and($csv->dateFormat)->toBe('d/m/Y')
        ->and($csv->rows[0]->email)->toBe('robin@example.com')
        ->and($csv->rows[0]->project)->toBe('Projekt A')
        ->and($csv->rows[0]->durationSeconds)->toBe(4500)
        ->and($csv->rows[0]->billable)->toBeFalse();
});

it('reads clocked work with both clock columns and no duration column', function () {
    $contents = "Datum,Användar-ID,Starttid,Stopptid\n2026-11-23,test-3,08:15,09:45\n";
    $csv = FortnoxTidCsv::fromString($contents, FortnoxTidCsv::suggestColumns($contents));

    expect($csv->errors)->toBe([])
        ->and($csv->rows[0]->userName)->toBe('test-3')
        ->and($csv->rows[0]->start)->toBe('2026-11-23 08:15:00')
        ->and($csv->rows[0]->end)->toBe('2026-11-23 09:45:00');
});

it('reports summary rows and malformed time and billable values with their line numbers', function () {
    $contents = <<< 'CSV'
        Datum,Användare,Arbetade h,Starttid,Stopptid,Debiterbar
        Totalt,Alla,20,,,
        2026-11-23,Robin,1,9:00,,Ja
        2026-11-23,Robin,-1,,,Ja
        2026-11-23,Robin,1,,,0.50
        2026-11-23,Robin,1,,,Ja
        CSV;
    $csv = FortnoxTidCsv::fromString($contents, FortnoxTidCsv::suggestColumns($contents));

    expect(array_column($csv->errors, 'line'))->toBe([2, 3, 4, 5])
        ->and($csv->rows[0]->line)->toBe(6)
        ->and($csv->rows[0]->billable)->toBeTrue();
});

it('rejects an incomplete or ambiguous column mapping', function (array $mapping) {
    $contents = "Datum,Användare,Arbetade h,Starttid,Stopptid\n2026-11-23,Robin,1,,\n";

    FortnoxTidCsv::fromString($contents, $mapping);
})->with([
    'missing required values' => [['date' => 'datum', 'person' => 'användare']],
    'missing person' => [['date' => 'datum', 'worked_hours' => 'arbetade h']],
    'unknown header' => [['date' => 'datum', 'person' => 'missing', 'worked_hours' => 'arbetade h']],
    'duplicate assigned header' => [['date' => 'datum', 'person' => 'användare', 'worked_hours' => 'arbetade h', 'project' => 'Datum']],
    'only one clock column' => [['date' => 'datum', 'person' => 'användare', 'worked_hours' => 'arbetade h', 'start_time' => 'starttid']],
])->throws(ValidationException::class);
