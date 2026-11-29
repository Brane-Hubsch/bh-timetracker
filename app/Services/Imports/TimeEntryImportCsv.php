<?php

namespace App\Services\Imports;

use App\Data\TimeEntryImportRow;
use App\Enums\ImportPlatform;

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
        public ImportPlatform $platform = ImportPlatform::Clockify,
    ) {
        //
    }
}
