<?php

namespace App;

use PDO;
use PDOException;

final class Database
{
    private static ?PDO $pdo = null;

    public static function pdo(): PDO
    {
        if (self::$pdo instanceof PDO) {
            return self::$pdo;
        }

        $host = Env::get('DB_HOST', 'localhost');
        $port = Env::get('DB_PORT', '3306');
        $name = Env::get('DB_NAME', 'work_hours');
        $user = Env::get('DB_USER', 'root');
        $pass = Env::get('DB_PASS', '');
        $socket = Env::get('DB_SOCKET');

        // MAMP / local MySQL often expose a Unix socket instead of TCP
        if ($socket) {
            $dsn = "mysql:unix_socket={$socket};dbname={$name};charset=utf8mb4";
        } else {
            $dsn = "mysql:host={$host};port={$port};dbname={$name};charset=utf8mb4";
        }

        try {
            self::$pdo = new PDO($dsn, $user, $pass, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            ]);
        } catch (PDOException $e) {
            Response::error('Не вдалося підключитися до бази даних', 500);
        }

        self::migrate();
        self::seedAdmin();

        return self::$pdo;
    }

    private static function migrate(): void
    {
        $sql = file_get_contents(dirname(__DIR__) . '/schema.sql');
        if ($sql === false) {
            return;
        }
        foreach (preg_split('/;\s*\n/', $sql) as $statement) {
            $statement = trim($statement);
            if ($statement !== '') {
                self::$pdo->exec($statement);
            }
        }

        self::ensureColumn('monthly_settings', 'shift_norm_hours', 'DECIMAL(5, 2) NOT NULL DEFAULT 8.00');
        self::ensureColumn('monthly_settings', 'overtime_rate', 'DECIMAL(12, 2) NOT NULL DEFAULT 0.00');
        self::ensureColumn('monthly_settings', 'night_rate', 'DECIMAL(12, 2) NOT NULL DEFAULT 0.00');
    }

    private static function ensureColumn(string $table, string $column, string $definition): void
    {
        $stmt = self::$pdo->prepare('SHOW COLUMNS FROM `' . $table . '` LIKE ?');
        $stmt->execute([$column]);
        if (!$stmt->fetch()) {
            self::$pdo->exec('ALTER TABLE `' . $table . '` ADD COLUMN `' . $column . '` ' . $definition);
        }
    }

    private static function seedAdmin(): void
    {
        $login = Env::get('ADMIN_LOGIN', 'admin');
        $password = Env::get('ADMIN_PASSWORD', 'admin123');

        $stmt = self::$pdo->prepare('SELECT * FROM users WHERE login = ?');
        $stmt->execute([$login]);
        $existing = $stmt->fetch();

        if (!$existing) {
            $insert = self::$pdo->prepare(
                'INSERT INTO users (login, password_hash, role, must_change_password, default_hourly_rate)
                 VALUES (?, ?, \'admin\', 0, 0)'
            );
            $insert->execute([$login, password_hash($password, PASSWORD_BCRYPT)]);
            return;
        }

        if (!password_verify($password, $existing['password_hash'])) {
            $update = self::$pdo->prepare(
                'UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?'
            );
            $update->execute([password_hash($password, PASSWORD_BCRYPT), $existing['id']]);
        }
    }

    public static function publicUser(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'login' => $row['login'],
            'role' => $row['role'],
            'mustChangePassword' => (bool) (int) $row['must_change_password'],
            'defaultHourlyRate' => (float) $row['default_hourly_rate'],
        ];
    }
}
