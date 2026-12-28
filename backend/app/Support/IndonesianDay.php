<?php

namespace App\Support;

use Carbon\Carbon;

class IndonesianDay
{
    public const VALID_DAYS = [
        'senin',
        'selasa',
        'rabu',
        'kamis',
        'jumat',
        'sabtu',
        'ahad',
    ];

    public const LABELS = [
        'senin' => 'Senin',
        'selasa' => 'Selasa',
        'rabu' => 'Rabu',
        'kamis' => 'Kamis',
        'jumat' => 'Jumat',
        'sabtu' => 'Sabtu',
        'ahad' => 'Ahad',
    ];

    public static function fromCarbon(Carbon $date): string
    {
        return match ($date->dayOfWeekIso) {
            1 => 'senin',
            2 => 'selasa',
            3 => 'rabu',
            4 => 'kamis',
            5 => 'jumat',
            6 => 'sabtu',
            7 => 'ahad',
        };
    }

    public static function label(string $day): string
    {
        return self::LABELS[strtolower($day)] ?? ucfirst($day);
    }
}
