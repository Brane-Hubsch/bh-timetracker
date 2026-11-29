<?php

use App\Services\Imports\HarvestCsv;
use Illuminate\Validation\ValidationException;

it('reads Harvest detailed time rows with or without local clocks', function () {
    // Fictional entries using the headers from public Harvest export examples.
    $csv = HarvestCsv::fromString(file_get_contents(base_path('tests/Fixtures/Imports/harvest-detailed-time.csv')));

    expect($csv->errors)->toBe([])
        ->and($csv->dateFormat)->toBe('Y-m-d')
        ->and($csv->rows)->toHaveCount(4);

    [$first, $second, $overnight, $timed] = $csv->rows;

    expect($first->line)->toBe(2)
        ->and($first->email)->toBeNull()
        ->and($first->sourceUserId)->toBe('E-104')
        ->and($first->userName)->toBe('Åsa Lind')
        ->and($first->client)->toBe('Norrvik')
        ->and($first->project)->toBe('Webb, etapp två')
        ->and($first->combinedDescription())->toBe('Design – Startsidan, första utkastet')
        ->and($first->billable)->toBeTrue()
        ->and($first->start)->toBe('2026-09-14 00:00:00')
        ->and($first->end)->toBe('2026-09-14 00:00:00')
        ->and($first->durationSeconds)->toBe(2700)
        ->and($second->durationSeconds)->toBe(2700)
        ->and($second->combinedDescription())->toBe('Test – Kontrollerade navigeringen')
        ->and($second->billable)->toBeFalse()
        ->and($overnight->client)->toBeNull()
        ->and($overnight->sourceUserId)->toBeNull()
        ->and($overnight->start)->toBe('2026-09-15 23:30:00')
        ->and($overnight->end)->toBe('2026-09-16 00:35:00')
        ->and($overnight->durationSeconds)->toBeNull()
        ->and($timed->start)->toBe('2026-09-16 14:00:00')
        ->and($timed->end)->toBe('2026-09-16 15:01:00')
        ->and($timed->durationSeconds)->toBeNull();
});

it('reads a date-only report with US dates and optional fields omitted', function () {
    $csv = HarvestCsv::fromString(<<<'CSV'
        Date,Project,Hours,First name,Last name
        9/3/2026,Drift,0.01,Robin,
        CSV);

    expect($csv->errors)->toBe([])
        ->and($csv->rows)->toHaveCount(1)
        ->and($csv->rows[0]->userName)->toBe('Robin')
        ->and($csv->rows[0]->billable)->toBeNull()
        ->and($csv->rows[0]->combinedDescription())->toBeNull()
        ->and($csv->rows[0]->start)->toBe('2026-09-03 00:00:00')
        ->and($csv->rows[0]->durationSeconds)->toBe(36);
});

it('reports unimportable Harvest rows and keeps reading the file', function () {
    $csv = HarvestCsv::fromString(<<<'CSV'
        Date,Project,Hours,First Name,Last Name,Started At,Ended At
        2026-09-14,Webb,1,Åsa,Lind,09:00,
        2026-09-14,Webb,1,Åsa,Lind,lunch,10:00
        2026-09-14,Webb,1,Åsa,Lind,10:00,09:00
        2026-09-14,Webb,-0.5,Åsa,Lind,,
        2026-09-14,Webb,0,Åsa,Lind,,
        2026-09-14,Webb,0.5,,,,
        2026-02-31,Webb,0.5,Åsa,Lind,,
        2026-09-14,Webb,0.5,Åsa,Lind,,
        CSV);

    expect($csv->rows)->toHaveCount(1)
        ->and($csv->rows[0]->line)->toBe(9)
        ->and(array_column($csv->errors, 'line'))->toBe([2, 3, 4, 5, 6, 7, 8]);
});

it('rejects files without the required Harvest columns', function () {
    HarvestCsv::fromString("Client,Project,Amount\nNorrvik,Webb,1200\n");
})->throws(ValidationException::class);
