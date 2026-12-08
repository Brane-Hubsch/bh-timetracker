<?php

namespace App\Actions\Absences;

use App\Data\AbsenceData;
use App\Models\Absence;
use App\Models\Organization;
use Illuminate\Validation\ValidationException;

class UpdateAbsence
{
    use ValidatesAbsences;

    /**
     * Change an absence's kind, period, extent or note.
     *
     * @throws ValidationException
     */
    public function handle(Absence $absence, AbsenceData $data): Absence
    {
        return $this->writeAbsence($absence->organization, function (Organization $organization) use ($absence, $data): Absence {
            $current = Absence::query()
                ->forOrganization($organization)
                ->where('user_id', $absence->user_id)
                ->lockForUpdate()
                ->findOrFail($absence->id);

            $user = $this->validateAbsence($organization, $data, $current);
            $note = trim((string) $data->note);

            $current->update([
                'user_id' => $user->id,
                'type' => $data->type,
                'starts_on' => $data->startsOn->toDateString(),
                'ends_on' => $data->endsOn->toDateString(),
                'seconds_per_day' => $data->secondsPerDay,
                'note' => $note === '' ? null : $note,
            ]);

            return $current;
        });
    }
}
