<?php

namespace App;

final class Time
{
    public const NIGHT_START = 20 * 60; // 20:00

    public static function isValidTime(mixed $value): bool
    {
        return is_string($value) && preg_match('/^([01]\d|2[0-3]):([0-5]\d)$/', $value) === 1;
    }

    public static function isValidDate(mixed $value): bool
    {
        if (!is_string($value) || preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) !== 1) {
            return false;
        }
        [$y, $m, $d] = array_map('intval', explode('-', $value));
        return checkdate($m, $d, $y);
    }

    public static function isValidMonth(mixed $value): bool
    {
        if (!is_string($value) || preg_match('/^\d{4}-\d{2}$/', $value) !== 1) {
            return false;
        }
        $m = (int) substr($value, 5, 2);
        return $m >= 1 && $m <= 12;
    }

    public static function timeToMinutes(string $time): int
    {
        [$h, $m] = array_map('intval', explode(':', $time));
        return $h * 60 + $m;
    }

    public static function durationMinutes(string $start, string $end): int
    {
        $startM = self::timeToMinutes($start);
        $endM = self::timeToMinutes($end);
        if ($endM === $startM) {
            return 0;
        }
        if ($endM < $startM) {
            return (24 * 60 - $startM) + $endM;
        }
        return $endM - $startM;
    }

    public static function isNightShift(string $start): bool
    {
        return self::timeToMinutes($start) >= self::NIGHT_START;
    }

    public static function nightMinutes(string $start, string $end): int
    {
        if (!self::isNightShift($start)) {
            return 0;
        }
        return self::durationMinutes($start, $end);
    }

    public static function formatHoursParts(int $totalMinutes): array
    {
        $hours = intdiv($totalMinutes, 60);
        $minutes = $totalMinutes % 60;
        return [
            'totalMinutes' => $totalMinutes,
            'hours' => $hours,
            'minutes' => $minutes,
            'label' => sprintf('%d год %02d хв', $hours, $minutes),
            'decimal' => round($totalMinutes / 60, 2),
        ];
    }

    public static function overtimeMinutes(int $durationMinutes, float $shiftNormHours): int
    {
        $normMinutes = (int) round($shiftNormHours * 60);
        return max(0, $durationMinutes - $normMinutes);
    }
}
