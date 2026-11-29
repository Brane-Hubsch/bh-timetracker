<?php

use App\Services\Imports\QuickBooksTimeCsv;
use Illuminate\Validation\ValidationException;

it('reads clocked and manual QuickBooks Time timesheets', function () {
    // Fictional rows modeled on the publicly documented Itemized Total Time report.
    $csv = QuickBooksTimeCsv::fromString(file_get_contents(base_path('tests/Fixtures/Imports/quickbooks-time-itemized.csv')));

    expect($csv->errors)->toBe([])
        ->and($csv->dateFormat)->toBe('m/d/Y')
        ->and($csv->rows)->toHaveCount(3);

    [$clocked, $manual, $overnight] = $csv->rows;

    expect($clocked->line)->toBe(2)
        ->and($clocked->userName)->toBe('Alva Lind')
        ->and($clocked->email)->toBe('alva@example.com')
        ->and($clocked->sourceUserId)->toBeNull()
        ->and($clocked->start)->toBe('2026-04-13 09:15:00')
        ->and($clocked->end)->toBe('2026-04-13 11:25:00')
        ->and($clocked->durationSeconds)->toBeNull()
        ->and($clocked->client)->toBe('Nordverk')
        ->and($clocked->project)->toBe('Webb › Underhåll')
        ->and($clocked->combinedDescription())->toBe('Konsultation – Första genomgången, steg 2')
        ->and($clocked->billable)->toBeTrue();

    expect($manual->email)->toBeNull()
        ->and($manual->sourceUserId)->toBe('noah-s')
        ->and($manual->userName)->toBe('Noah Sund')
        ->and($manual->start)->toBe('2026-04-14 00:00:00')
        ->and($manual->end)->toBe('2026-04-14 00:00:00')
        ->and($manual->durationSeconds)->toBe(6300)
        ->and($manual->client)->toBeNull()
        ->and($manual->project)->toBe('Intern tid')
        ->and($manual->billable)->toBeFalse();

    expect($overnight->start)->toBe('2026-04-15 23:30:00')
        ->and($overnight->end)->toBe('2026-04-16 00:35:00')
        ->and($overnight->durationSeconds)->toBeNull();
});

it('handles unpadded US dates, hours and minutes, and time without a job', function () {
    $csv = QuickBooksTimeCsv::fromString(<<<'CSV'
        Username,First Name,Last Name,Date,In,Out,Hours
        demo,,,3/4/2026,,,01:45
        CSV);

    expect($csv->errors)->toBe([])
        ->and($csv->dateFormat)->toBe('n/j/Y')
        ->and($csv->rows)->toHaveCount(1)
        ->and($csv->rows[0]->start)->toBe('2026-03-04 00:00:00')
        ->and($csv->rows[0]->durationSeconds)->toBe(6300)
        ->and($csv->rows[0]->project)->toBeNull()
        ->and($csv->rows[0]->billable)->toBeNull()
        ->and($csv->rows[0]->userName)->toBe('demo');
});

it('keeps row-level errors for invalid or contradictory QuickBooks Time records', function () {
    $csv = QuickBooksTimeCsv::fromString(<<<'CSV'
        Username,First Name,Last Name,Date,In,Out,Hours,Customer
        demo,Alex,Lind,04/13/2026,09:00 AM,,2,Nordverk
        demo,Alex,Lind,04/13/2026,,,five,Nordverk
        demo,Alex,Lind,04/13/2026,09:00 AM,12:00 PM,2,Nordverk
        demo,Alex,Lind,04/13/2026,11:30 PM,12:35 AM,2,Nordverk
        ,,,04/13/2026,,,1,Nordverk
        demo,Alex,Lind,02/31/2026,,,2,Nordverk
        demo,Alex,Lind,04/13/2026,,,2,Nordverk
        CSV);

    expect($csv->rows)->toHaveCount(1)
        ->and($csv->rows[0]->line)->toBe(8)
        ->and(array_column($csv->errors, 'line'))->toBe([2, 3, 4, 5, 6, 7])
        ->and(array_column($csv->errors, 'message'))->toBe([
            __('The date or time could not be read.'),
            __('The duration could not be read.'),
            __('The clock times do not match the reported hours.'),
            __('The clock times do not match the reported hours.'),
            __('The row has no user name.'),
            __('The date or time could not be read.'),
        ]);
});

it('rejects QuickBooks summary reports without timesheet columns', function () {
    QuickBooksTimeCsv::fromString("Customer,Hours\nNordverk,10\n");
})->throws(ValidationException::class);
