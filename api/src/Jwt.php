<?php

namespace App;

final class Jwt
{
    public static function encode(array $payload, string $secret): string
    {
        $header = ['typ' => 'JWT', 'alg' => 'HS256'];
        $segments = [
            self::b64(json_encode($header, JSON_UNESCAPED_UNICODE)),
            self::b64(json_encode($payload, JSON_UNESCAPED_UNICODE)),
        ];
        $signing = implode('.', $segments);
        $segments[] = self::b64(hash_hmac('sha256', $signing, $secret, true));
        return implode('.', $segments);
    }

    public static function decode(string $token, string $secret): object
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            throw new \RuntimeException('Invalid token');
        }

        [$h64, $p64, $s64] = $parts;
        $signing = $h64 . '.' . $p64;
        $expected = self::b64(hash_hmac('sha256', $signing, $secret, true));
        if (!hash_equals($expected, $s64)) {
            throw new \RuntimeException('Bad signature');
        }

        $payload = json_decode(self::ub64($p64));
        if (!is_object($payload)) {
            throw new \RuntimeException('Bad payload');
        }
        if (isset($payload->exp) && time() >= (int) $payload->exp) {
            throw new \RuntimeException('Expired');
        }
        return $payload;
    }

    private static function b64(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function ub64(string $data): string
    {
        $remainder = strlen($data) % 4;
        if ($remainder) {
            $data .= str_repeat('=', 4 - $remainder);
        }
        return base64_decode(strtr($data, '-_', '+/'), true) ?: '';
    }
}
