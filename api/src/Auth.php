<?php

namespace App;

final class Auth
{
    public static function issueToken(array $user): string
    {
        $secret = Env::get('JWT_SECRET', 'change-me');
        $now = time();
        return Jwt::encode([
            'sub' => $user['id'],
            'role' => $user['role'],
            'iat' => $now,
            'exp' => $now + 60 * 60 * 24 * 7,
        ], $secret);
    }

    /** @return array{user: array, row: array} */
    public static function requireUser(bool $requirePasswordChanged = false): array
    {
        $header = $_SERVER['HTTP_AUTHORIZATION']
            ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
            ?? '';

        if (!preg_match('/^Bearer\s+(\S+)$/i', $header, $m)) {
            Response::error('Потрібна авторизація', 401);
        }

        try {
            $decoded = Jwt::decode($m[1], Env::get('JWT_SECRET', 'change-me'));
        } catch (\Throwable) {
            Response::error('Недійсний або прострочений токен', 401);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM users WHERE id = ?');
        $stmt->execute([(int) $decoded->sub]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error('Користувача не знайдено', 401);
        }

        $user = Database::publicUser($row);
        if ($requirePasswordChanged && $user['mustChangePassword']) {
            Response::error('Спочатку змініть тимчасовий пароль', 403, [
                'code' => 'MUST_CHANGE_PASSWORD',
            ]);
        }

        return ['user' => $user, 'row' => $row];
    }

    public static function requireAdmin(bool $requirePasswordChanged = true): array
    {
        $auth = self::requireUser($requirePasswordChanged);
        if ($auth['user']['role'] !== 'admin') {
            Response::error('Доступ лише для адміністратора', 403);
        }
        return $auth;
    }
}
