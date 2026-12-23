<?php

declare(strict_types=1);

use App\Auth;
use App\Database;
use App\Env;
use App\Response;
use App\Router;
use App\Time;

require __DIR__ . '/autoload.php';

Env::load(__DIR__ . '/.env');

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');

if (Router::method() === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$method = Router::method();
$path = Router::path();
$body = Router::body();
$pdo = Database::pdo();

try {
    if ($method === 'GET' && $path === '/health') {
        Response::json(['ok' => true]);
    }

    // Auth
    if ($method === 'POST' && $path === '/login') {
        $login = trim((string) ($body['login'] ?? ''));
        $password = (string) ($body['password'] ?? '');
        if ($login === '' || $password === '') {
            Response::error('Вкажіть логін і пароль');
        }
        $stmt = $pdo->prepare('SELECT * FROM users WHERE login = ?');
        $stmt->execute([$login]);
        $row = $stmt->fetch();
        if (!$row || !password_verify($password, $row['password_hash'])) {
            Response::error('Невірний логін або пароль', 401);
        }
        $user = Database::publicUser($row);
        Response::json(['token' => Auth::issueToken($user), 'user' => $user]);
    }

    if ($method === 'GET' && $path === '/me') {
        $auth = Auth::requireUser(false);
        Response::json(['user' => $auth['user']]);
    }

    if ($method === 'POST' && $path === '/change-password') {
        $auth = Auth::requireUser(false);
        $currentPassword = (string) ($body['currentPassword'] ?? '');
        $newPassword = (string) ($body['newPassword'] ?? '');
        if (strlen($newPassword) < 6) {
            Response::error('Новий пароль має містити щонайменше 6 символів');
        }

        $row = $auth['row'];
        $mustChange = $auth['user']['mustChangePassword'];
        if (!$mustChange) {
            if ($currentPassword === '' || !password_verify($currentPassword, $row['password_hash'])) {
                Response::error('Поточний пароль невірний');
            }
        } elseif ($currentPassword !== '' && !password_verify($currentPassword, $row['password_hash'])) {
            Response::error('Поточний пароль невірний');
        }

        if (password_verify($newPassword, $row['password_hash'])) {
            Response::error('Новий пароль має відрізнятися від поточного');
        }

        $hash = password_hash($newPassword, PASSWORD_BCRYPT);
        $upd = $pdo->prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?');
        $upd->execute([$hash, $auth['user']['id']]);
        $stmt = $pdo->prepare('SELECT * FROM users WHERE id = ?');
        $stmt->execute([$auth['user']['id']]);
        Response::json(['user' => Database::publicUser($stmt->fetch())]);
    }

    // Month / logs / settings
    if ($method === 'GET' && Router::match('/month/:month', $path, $params)) {
        $auth = Auth::requireUser(true);
        $month = $params['month'];
        if (!Time::isValidMonth($month)) {
            Response::error('Невірний формат місяця (YYYY-MM)');
        }

        $logsStmt = $pdo->prepare(
            'SELECT id, work_date AS workDate, start_time AS startTime, end_time AS endTime,
                    duration_minutes AS durationMinutes
             FROM work_logs
             WHERE user_id = ? AND work_date LIKE ?
             ORDER BY work_date ASC'
        );
        $logsStmt->execute([$auth['user']['id'], $month . '-%']);
        $logs = $logsStmt->fetchAll();

        $rateStmt = $pdo->prepare(
            'SELECT hourly_rate, shift_norm_hours, overtime_rate
             FROM monthly_settings WHERE user_id = ? AND month = ?'
        );
        $rateStmt->execute([$auth['user']['id'], $month]);
        $rateRow = $rateStmt->fetch();
        $hourlyRate = $rateRow
            ? (float) $rateRow['hourly_rate']
            : (float) $auth['user']['defaultHourlyRate'];
        $shiftNormHours = $rateRow ? (float) $rateRow['shift_norm_hours'] : 8.0;
        $overtimeRate = $rateRow ? (float) $rateRow['overtime_rate'] : 0.0;

        $totalMinutes = 0;
        $overtimeTotal = 0;
        foreach ($logs as &$log) {
            $log['id'] = (int) $log['id'];
            $log['durationMinutes'] = (int) $log['durationMinutes'];
            $log['overtimeMinutes'] = Time::overtimeMinutes($log['durationMinutes'], $shiftNormHours);
            $totalMinutes += $log['durationMinutes'];
            $overtimeTotal += $log['overtimeMinutes'];
        }
        unset($log);

        $totals = Time::formatHoursParts($totalMinutes);
        $overtime = Time::formatHoursParts($overtimeTotal);
        $basePay = $totals['decimal'] * $hourlyRate;
        $overtimePay = $overtime['decimal'] * $overtimeRate;
        $totals['overtime'] = $overtime;
        $totals['basePay'] = round($basePay, 2);
        $totals['overtimePay'] = round($overtimePay, 2);
        $totals['earnings'] = round($basePay + $overtimePay, 2);

        Response::json([
            'month' => $month,
            'hourlyRate' => $hourlyRate,
            'shiftNormHours' => $shiftNormHours,
            'overtimeRate' => $overtimeRate,
            'logs' => $logs,
            'totals' => $totals,
        ]);
    }

    if ($method === 'GET' && Router::match('/range/:from/:to', $path, $params)) {
        $auth = Auth::requireUser(true);
        $from = $params['from'];
        $to = $params['to'];
        if (!Time::isValidDate($from) || !Time::isValidDate($to)) {
            Response::error('Невірний формат дати (YYYY-MM-DD)');
        }
        if ($from > $to) {
            Response::error('Дата «від» має бути не пізніше дати «до»');
        }

        $logsStmt = $pdo->prepare(
            'SELECT id, work_date AS workDate, start_time AS startTime, end_time AS endTime,
                    duration_minutes AS durationMinutes
             FROM work_logs
             WHERE user_id = ? AND work_date >= ? AND work_date <= ?
             ORDER BY work_date ASC'
        );
        $logsStmt->execute([$auth['user']['id'], $from, $to]);
        $logs = $logsStmt->fetchAll();

        $settingsCache = [];
        $settingsStmt = $pdo->prepare(
            'SELECT hourly_rate, shift_norm_hours, overtime_rate
             FROM monthly_settings WHERE user_id = ? AND month = ?'
        );

        $totalMinutes = 0;
        $overtimeTotal = 0;
        $basePay = 0.0;
        $overtimePay = 0.0;

        foreach ($logs as &$log) {
            $log['id'] = (int) $log['id'];
            $log['durationMinutes'] = (int) $log['durationMinutes'];
            $monthKey = substr($log['workDate'], 0, 7);

            if (!isset($settingsCache[$monthKey])) {
                $settingsStmt->execute([$auth['user']['id'], $monthKey]);
                $rateRow = $settingsStmt->fetch();
                $settingsCache[$monthKey] = [
                    'hourlyRate' => $rateRow
                        ? (float) $rateRow['hourly_rate']
                        : (float) $auth['user']['defaultHourlyRate'],
                    'shiftNormHours' => $rateRow ? (float) $rateRow['shift_norm_hours'] : 8.0,
                    'overtimeRate' => $rateRow ? (float) $rateRow['overtime_rate'] : 0.0,
                ];
            }

            $settings = $settingsCache[$monthKey];
            $otMinutes = Time::overtimeMinutes($log['durationMinutes'], $settings['shiftNormHours']);
            $log['overtimeMinutes'] = $otMinutes;
            $totalMinutes += $log['durationMinutes'];
            $overtimeTotal += $otMinutes;
            $basePay += ($log['durationMinutes'] / 60) * $settings['hourlyRate'];
            $overtimePay += ($otMinutes / 60) * $settings['overtimeRate'];
        }
        unset($log);

        $totals = Time::formatHoursParts($totalMinutes);
        $overtime = Time::formatHoursParts($overtimeTotal);
        $totals['overtime'] = $overtime;
        $totals['basePay'] = round($basePay, 2);
        $totals['overtimePay'] = round($overtimePay, 2);
        $totals['earnings'] = round($basePay + $overtimePay, 2);

        Response::json([
            'from' => $from,
            'to' => $to,
            'logs' => $logs,
            'totals' => $totals,
        ]);
    }

    if ($method === 'POST' && $path === '/logs') {
        $auth = Auth::requireUser(true);
        $date = $body['date'] ?? null;
        $startTime = $body['startTime'] ?? null;
        $endTime = $body['endTime'] ?? null;

        if (!Time::isValidDate($date)) {
            Response::error('Невірна дата (YYYY-MM-DD)');
        }
        if (!Time::isValidTime($startTime) || !Time::isValidTime($endTime)) {
            Response::error('Невірний формат часу (HH:MM)');
        }

        $minutes = Time::durationMinutes($startTime, $endTime);
        if ($minutes <= 0) {
            Response::error('Час закінчення має бути пізніше часу початку');
        }

        $upsert = $pdo->prepare(
            'INSERT INTO work_logs (user_id, work_date, start_time, end_time, duration_minutes)
             VALUES (?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               start_time = VALUES(start_time),
               end_time = VALUES(end_time),
               duration_minutes = VALUES(duration_minutes)'
        );
        $upsert->execute([$auth['user']['id'], $date, $startTime, $endTime, $minutes]);

        $logStmt = $pdo->prepare(
            'SELECT id, work_date AS workDate, start_time AS startTime, end_time AS endTime,
                    duration_minutes AS durationMinutes
             FROM work_logs WHERE user_id = ? AND work_date = ?'
        );
        $logStmt->execute([$auth['user']['id'], $date]);
        $log = $logStmt->fetch();
        $log['id'] = (int) $log['id'];
        $log['durationMinutes'] = (int) $log['durationMinutes'];

        Response::json(['log' => $log, 'duration' => Time::formatHoursParts($minutes)]);
    }

    if ($method === 'DELETE' && Router::match('/logs/:date', $path, $params)) {
        $auth = Auth::requireUser(true);
        $date = $params['date'];
        if (!Time::isValidDate($date)) {
            Response::error('Невірна дата (YYYY-MM-DD)');
        }
        $del = $pdo->prepare('DELETE FROM work_logs WHERE user_id = ? AND work_date = ?');
        $del->execute([$auth['user']['id'], $date]);
        if ($del->rowCount() === 0) {
            Response::error('Запис не знайдено', 404);
        }
        Response::json(['ok' => true]);
    }

    if ($method === 'POST' && $path === '/settings/rate') {
        $auth = Auth::requireUser(true);
        $month = $body['month'] ?? null;
        $hourlyRate = $body['hourlyRate'] ?? null;
        $shiftNormHours = $body['shiftNormHours'] ?? 8;
        $overtimeRate = $body['overtimeRate'] ?? 0;
        if (!Time::isValidMonth($month)) {
            Response::error('Невірний формат місяця (YYYY-MM)');
        }
        if (!is_numeric($hourlyRate) || (float) $hourlyRate < 0) {
            Response::error('Невірна вартість години');
        }
        if (!is_numeric($shiftNormHours) || (float) $shiftNormHours <= 0 || (float) $shiftNormHours > 24) {
            Response::error('Норма годин у зміну має бути від 0.25 до 24');
        }
        if (!is_numeric($overtimeRate) || (float) $overtimeRate < 0) {
            Response::error('Невірна доплата за понаднормові');
        }
        $rate = (float) $hourlyRate;
        $norm = round((float) $shiftNormHours, 2);
        $otRate = (float) $overtimeRate;
        $upsert = $pdo->prepare(
            'INSERT INTO monthly_settings (user_id, month, hourly_rate, shift_norm_hours, overtime_rate)
             VALUES (?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               hourly_rate = VALUES(hourly_rate),
               shift_norm_hours = VALUES(shift_norm_hours),
               overtime_rate = VALUES(overtime_rate)'
        );
        $upsert->execute([$auth['user']['id'], $month, $rate, $norm, $otRate]);
        Response::json([
            'month' => $month,
            'hourlyRate' => $rate,
            'shiftNormHours' => $norm,
            'overtimeRate' => $otRate,
        ]);
    }

    // Admin
    if ($method === 'GET' && $path === '/admin/users') {
        Auth::requireAdmin(true);
        $rows = $pdo->query(
            'SELECT id, login, role, must_change_password, default_hourly_rate FROM users ORDER BY id ASC'
        )->fetchAll();
        Response::json(['users' => array_map([Database::class, 'publicUser'], $rows)]);
    }

    if ($method === 'POST' && $path === '/admin/users') {
        Auth::requireAdmin(true);
        $login = trim((string) ($body['login'] ?? ''));
        $temporaryPassword = (string) ($body['temporaryPassword'] ?? '');
        $defaultHourlyRate = $body['defaultHourlyRate'] ?? 0;

        if ($login === '') {
            Response::error('Вкажіть логін');
        }
        if (strlen($temporaryPassword) < 6) {
            Response::error('Тимчасовий пароль має містити щонайменше 6 символів');
        }
        if (!is_numeric($defaultHourlyRate) || (float) $defaultHourlyRate < 0) {
            Response::error('Невірна ставка за замовчуванням');
        }

        $exists = $pdo->prepare('SELECT id FROM users WHERE login = ?');
        $exists->execute([$login]);
        if ($exists->fetch()) {
            Response::error('Користувач з таким логіном уже існує', 409);
        }

        $hash = password_hash($temporaryPassword, PASSWORD_BCRYPT);
        $ins = $pdo->prepare(
            'INSERT INTO users (login, password_hash, role, must_change_password, default_hourly_rate)
             VALUES (?, ?, \'user\', 1, ?)'
        );
        $ins->execute([$login, $hash, (float) $defaultHourlyRate]);
        $id = (int) $pdo->lastInsertId();
        $stmt = $pdo->prepare('SELECT * FROM users WHERE id = ?');
        $stmt->execute([$id]);
        Response::json(['user' => Database::publicUser($stmt->fetch())], 201);
    }

    if ($method === 'POST' && Router::match('/admin/users/:id/reset-password', $path, $params)) {
        Auth::requireAdmin(true);
        $userId = (int) $params['id'];
        $temporaryPassword = (string) ($body['temporaryPassword'] ?? '');
        if ($userId <= 0) {
            Response::error('Невірний id користувача');
        }
        if (strlen($temporaryPassword) < 6) {
            Response::error('Тимчасовий пароль має містити щонайменше 6 символів');
        }
        $stmt = $pdo->prepare('SELECT * FROM users WHERE id = ?');
        $stmt->execute([$userId]);
        if (!$stmt->fetch()) {
            Response::error('Користувача не знайдено', 404);
        }
        $hash = password_hash($temporaryPassword, PASSWORD_BCRYPT);
        $upd = $pdo->prepare(
            'UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?'
        );
        $upd->execute([$hash, $userId]);
        $stmt->execute([$userId]);
        Response::json(['user' => Database::publicUser($stmt->fetch())]);
    }

    if ($method === 'DELETE' && Router::match('/admin/users/:id', $path, $params)) {
        $auth = Auth::requireAdmin(true);
        $userId = (int) $params['id'];
        if ($userId <= 0) {
            Response::error('Невірний id користувача');
        }
        if ($userId === $auth['user']['id']) {
            Response::error('Не можна видалити власний обліковий запис');
        }
        $stmt = $pdo->prepare('SELECT id FROM users WHERE id = ?');
        $stmt->execute([$userId]);
        if (!$stmt->fetch()) {
            Response::error('Користувача не знайдено', 404);
        }
        $del = $pdo->prepare('DELETE FROM users WHERE id = ?');
        $del->execute([$userId]);
        Response::json(['ok' => true]);
    }

    Response::error('Не знайдено', 404);
} catch (Throwable $e) {
    error_log($e->getMessage());
    Response::error('Внутрішня помилка сервера', 500);
}
