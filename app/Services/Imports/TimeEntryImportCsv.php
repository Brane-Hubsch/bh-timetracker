<?php

namespace App\Services\Imports;

use App\Data\TimeEntryImportRow;

final readonly class TimeEntryImportCsv
{
    /**
     * @param  array<int, TimeEntryImportRow>  $rows
     * @param  array<int, array{line: int, message: string}>  $errors
     */
    public function __construct(
        public array $rows,
        public array $errors,
        public string $dateFormat,
    ) {
        //
    }
}
