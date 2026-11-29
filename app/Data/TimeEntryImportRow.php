<?php

namespace App\Data;

/**
 * One time entry from a supported CSV export, with its times as local wall-clock strings
 * (`Y-m-d H:i:s`) in the time zone the export was made in.
 */
readonly class TimeEntryImportRow
{
    /**
     * @param  array<int, string>  $tags
     */
    public function __construct(
        /** Line number in the file (the header is line 1). */
        public int $line,
        /** Lower-cased email, when present in the source export. */
        public ?string $email,
        public string $userName,
        public ?string $client,
        public ?string $project,
        public ?string $task,
        public ?string $description,
        public array $tags,
        public string $start,
        public string $end,
        /** From a "Billable" column when the export has one, else null. */
        public ?bool $billable,
        /** An employee identifier, when present instead of email. */
        public ?string $sourceUserId = null,
        /** When present, the end is derived from the given elapsed duration. */
        public ?int $durationSeconds = null,
        /** The source system's stable identifier for this entry, when provided. */
        public ?string $sourceReference = null,
        /** Separate duration when the source supports partially billable time. */
        public ?int $billableSeconds = null,
        /** Whether a row using an elapsed duration also supplied its start clock time. */
        public bool $hasStartTime = false,
    ) {
        //
    }

    public function memberKey(): string
    {
        if ($this->email !== null) {
            return $this->email;
        }

        $identity = $this->sourceUserId === null ? 'name:'.self::normalizeName($this->userName) : 'id:'.$this->sourceUserId;

        return 'person:'.hash('sha256', $identity);
    }

    public static function normalizeName(string $name): string
    {
        return mb_strtolower(trim((string) preg_replace('/\s+/u', ' ', $name)));
    }

    /**
     * The description to store: the task first, then the description ("Utveckling – app").
     */
    public function combinedDescription(): ?string
    {
        $parts = array_filter([$this->task, $this->description], fn (?string $part) => $part !== null && $part !== '');

        return $parts === [] ? null : mb_substr(implode(' – ', $parts), 0, 5000);
    }
}
