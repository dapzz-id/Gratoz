<?php

namespace App\Support;

use Closure;

class SafeUrl
{
    /**
     * Allow only http(s) URLs or single-slash relative paths (blocks javascript:, data:, //evil.com, CRLF).
     */
    public static function isSafe(?string $value): bool
    {
        if ($value === null || trim($value) === '') {
            return true;
        }

        $trimmed = trim($value);
        if (preg_match('/[\x00-\x1F\x7F]/', $trimmed)) {
            return false;
        }

        if (str_starts_with($trimmed, '/')) {
            return ! str_starts_with($trimmed, '//');
        }

        $scheme = strtolower((string) parse_url($trimmed, PHP_URL_SCHEME));

        return in_array($scheme, ['http', 'https'], true)
            && filter_var($trimmed, FILTER_VALIDATE_URL) !== false;
    }

    /**
     * Laravel validation closure rule for safe URLs / relative paths.
     */
    public static function rule(): Closure
    {
        return static function (string $attribute, mixed $value, Closure $fail): void {
            if (! is_string($value) || ! self::isSafe($value)) {
                $fail('Format tautan atau URL gambar tidak aman. Gunakan https://, http://, atau path relatif /...');
            }
        };
    }

    /**
     * Escape SQL LIKE wildcard characters so user search strings cannot trigger wildcard flooding.
     */
    public static function escapeLike(string $value): string
    {
        return addcslashes($value, '%_\\');
    }
}
