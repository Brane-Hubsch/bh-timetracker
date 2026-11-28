<?php

use App\Support\DurationParser;
use App\Support\NumberFormat;

it('parses human durations', function (string $input, ?int $seconds) {
    expect((new DurationParser)->parse($input))->toBe($seconds);
})->with([
    ['1,5', 5400],
    ['1.5', 5400],
    ['2', 7200],
    ['1:30', 5400],
    ['0:45', 2700],
    ['90m', 5400],
    ['90 min', 5400],
    ['1h', 3600],
    ['1h30', 5400],
    ['1h 30m', 5400],
    ['1 t 30 min', 5400],
    ['2H15', 8100],
    ['1,25h', 4500],
    ['', null],
    ['abc', null],
    ['1:75', null],
    ['h', null],
]);

it('parses hours in the chosen format and preserves the clock and unit syntax', function (string $input, ?int $seconds) {
    $format = new NumberFormat('sv', ['decimal' => 'period', 'grouping' => 'comma']);

    expect((new DurationParser)->parse($input, $format))->toBe($seconds);
})->with([
    ['1.5', 5400],
    ['1.25h 15m', 5400],
    ['1,234.5', 4444200],
    ['1,5', null],
    ['12,34.5', null],
    ['1:30', 5400],
    ['90m', 5400],
]);
