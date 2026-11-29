<?php

use App\Enums\ImportPlatform;
use App\Services\Imports\TempoTimesheetsCsv;
use Illuminate\Validation\ValidationException;

it('retains exact logged and billable seconds from a Tempo Cloud raw report', function () {
    // Fictional worklogs using the column names documented by Tempo.
    $csv = TempoTimesheetsCsv::fromString(file_get_contents(base_path('tests/Fixtures/Imports/tempo-timesheets-logged-time.csv')));

    expect($csv->platform)->toBe(ImportPlatform::TempoTimesheets)
        ->and($csv->dateFormat)->toBe('Y-m-d')
        ->and($csv->errors)->toBe([])
        ->and($csv->rows)->toHaveCount(3);

    [$partial, $internal, $billable] = $csv->rows;

    expect($partial->start)->toBe('2026-11-19 00:00:00')
        ->and($partial->hasStartTime)->toBeFalse()
        ->and($partial->durationSeconds)->toBe(5401)
        ->and($partial->billableSeconds)->toBe(3600)
        ->and($partial->billable)->toBeNull()
        ->and($partial->sourceUserId)->toBe('example-001')
        ->and($partial->email)->toBeNull()
        ->and($partial->userName)->toBe('Åsa Lind')
        ->and($partial->sourceReference)->toBe('8701')
        ->and($partial->client)->toBe('Norrvik')
        ->and($partial->project)->toBe('Webbprojekt')
        ->and($partial->combinedDescription())->toBe('WEB-12 Startsida – Migrerade startsidan, första delen')
        ->and($internal->billable)->toBeFalse()
        ->and($internal->billableSeconds)->toBe(0)
        ->and($billable->billable)->toBeTrue()
        ->and($billable->billableSeconds)->toBe(7200)
        ->and($billable->client)->toBeNull();
});

it('reads the legacy issue, project and decimal hour columns and keeps explicit work times', function () {
    $csv = TempoTimesheetsCsv::fromString(<<<'CSV'
        Issue Key;Issue Summary;Hours;Work Date;Full Name;Project Key;Project Name;Work Description;Billed Hours
        OPS-9;Drift;2,5;23/11/2026 14:00;Robin Berg;OPS;;Konfigurerade tjänsten;1,25
        OPS-10;Möte;0,5;24/11/2026;Robin Berg;OPS;;;
        CSV);

    expect($csv->errors)->toBe([])
        ->and($csv->dateFormat)->toBe('d/m/Y')
        ->and($csv->rows)->toHaveCount(2);

    [$timed, $untimed] = $csv->rows;

    expect($timed->start)->toBe('2026-11-23 14:00:00')
        ->and($timed->hasStartTime)->toBeTrue()
        ->and($timed->project)->toBe('OPS')
        ->and($timed->durationSeconds)->toBe(9000)
        ->and($timed->billableSeconds)->toBe(4500)
        ->and($timed->sourceReference)->toBeNull()
        ->and($untimed->start)->toBe('2026-11-24 00:00:00')
        ->and($untimed->hasStartTime)->toBeFalse()
        ->and($untimed->billableSeconds)->toBeNull();
});

it('lists bad dates and durations without replacing exact seconds with rounded hours', function () {
    $csv = TempoTimesheetsCsv::fromString(<<<'CSV'
        Work Item Key,Logged Hours,Logged Seconds,Work date,Full name,Space Key,Billable Seconds
        WEB-1,1,-90,2026-11-19,Åsa Lind,WEB,
        WEB-1,1,5400,2026-02-30,Åsa Lind,WEB,
        WEB-1,1,5400,2026-11-19,Åsa Lind,WEB,5.5
        WEB-1,1,5400,2026-11-19,Åsa Lind,WEB,6000
        WEB-1,1,999999999999,2026-11-19,Åsa Lind,WEB,
        WEB-1,1,5400,2026-11-19,,WEB,
        WEB-1,1,0,2026-11-19,Åsa Lind,WEB,
        WEB-1,1,5400,2026-11-19,Åsa Lind,WEB,
        CSV);

    expect(array_column($csv->errors, 'line'))->toBe([2, 3, 4, 5, 6, 7, 8])
        ->and($csv->errors[2]['message'])->toBe(__('The billable duration could not be read.'))
        ->and($csv->errors[3]['message'])->toBe(__('The billable duration exceeds the logged duration.'))
        ->and($csv->rows)->toHaveCount(1)
        ->and($csv->rows[0]->line)->toBe(9);
});

it('rejects a grouped summary that does not contain Tempo worklogs', function () {
    TempoTimesheetsCsv::fromString("Space,Work Item,Logged Time\nWebbprojekt,Startsida,2\n");
})->throws(ValidationException::class);
