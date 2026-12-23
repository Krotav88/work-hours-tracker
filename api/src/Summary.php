<?php

namespace App;

final class Summary
{
    /**
     * @param callable(string): array{hourlyRate: float, shiftNormHours: float, overtimeRate: float, nightRate: float} $settingsForMonth
     * @return array{logs: array, totals: array}
     */
    public static function fromLogs(array $logs, callable $settingsForMonth): array
    {
        $totalMinutes = 0;
        $dayMinutes = 0;
        $nightMinutes = 0;
        $overtimeMinutes = 0;
        $basePay = 0.0;
        $overtimePay = 0.0;
        $nightPay = 0.0;

        foreach ($logs as &$log) {
            $log['id'] = (int) $log['id'];
            $log['durationMinutes'] = Time::durationMinutes($log['startTime'], $log['endTime']);
            $monthKey = substr((string) $log['workDate'], 0, 7);
            $settings = $settingsForMonth($monthKey);

            $night = Time::nightMinutes($log['startTime'], $log['endTime']);
            $day = max(0, $log['durationMinutes'] - $night);
            $overtime = Time::overtimeMinutes($log['durationMinutes'], (float) $settings['shiftNormHours']);

            $log['nightMinutes'] = $night;
            $log['dayMinutes'] = $day;
            $log['overtimeMinutes'] = $overtime;

            $totalMinutes += $log['durationMinutes'];
            $dayMinutes += $day;
            $nightMinutes += $night;
            $overtimeMinutes += $overtime;
            $basePay += ($log['durationMinutes'] / 60) * (float) $settings['hourlyRate'];
            $overtimePay += ($overtime / 60) * (float) $settings['overtimeRate'];
            $nightPay += ($night / 60) * (float) $settings['nightRate'];
        }
        unset($log);

        $totals = Time::formatHoursParts($totalMinutes);
        $totals['day'] = Time::formatHoursParts($dayMinutes);
        $totals['night'] = Time::formatHoursParts($nightMinutes);
        $totals['overtime'] = Time::formatHoursParts($overtimeMinutes);
        $totals['basePay'] = round($basePay, 2);
        $totals['overtimePay'] = round($overtimePay, 2);
        $totals['nightPay'] = round($nightPay, 2);
        $totals['earnings'] = round($basePay + $overtimePay + $nightPay, 2);

        return ['logs' => $logs, 'totals' => $totals];
    }
}
