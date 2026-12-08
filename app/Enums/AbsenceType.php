<?php

namespace App\Enums;

/**
 * The default types and their translated labels. Organizations may change them or add their own.
 */
enum AbsenceType: string
{
    case Vacation = 'vacation';
    case ChildCare = 'child_care';
    case Sick = 'sick';
    case ParentalLeave = 'parental_leave';
    case LeaveOfAbsence = 'leave_of_absence';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Vacation => __('Vacation'),
            self::ChildCare => __('Care of sick child'),
            self::Sick => __('Sick'),
            self::ParentalLeave => __('Parental leave'),
            self::LeaveOfAbsence => __('Leave of absence'),
            self::Other => __('Other absence'),
        };
    }
}
