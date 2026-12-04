<?php
declare(strict_types=1);

namespace App\Helpers;

/** Input validation. Every request parameter goes through one of these. */
final class Validator
{
    /** GitHub rules: 1–39 chars, alphanumeric or single hyphens, no leading/trailing hyphen. */
    public static function githubUsername(mixed $value): ?string
    {
        if (!is_string($value)) {
            return null;
        }
        $value = trim($value);
        return preg_match('/^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/', $value) ? $value : null;
    }

    /** Accepts 3/6-digit hex with or without '#', or a small set of named colours. Returns hex without '#'. */
    public static function color(mixed $value, string $default): string
    {
        static $named = [
            'brightgreen' => '44cc11', 'green' => '97ca00', 'yellow' => 'dfb317', 'yellowgreen' => 'a4a61d',
            'orange' => 'fe7d37', 'red' => 'e05d44', 'blue' => '007ec6', 'grey' => '555555', 'gray' => '555555',
            'lightgrey' => '9f9f9f', 'blueviolet' => '8a2be2', 'black' => '000000', 'white' => 'ffffff',
        ];
        if (!is_string($value) || $value === '') {
            return $default;
        }
        $value = strtolower(ltrim(trim($value), '#'));
        if (isset($named[$value])) {
            return $named[$value];
        }
        if (preg_match('/^[0-9a-f]{3}$/', $value)) {
            return $value[0] . $value[0] . $value[1] . $value[1] . $value[2] . $value[2];
        }
        return preg_match('/^[0-9a-f]{6}$/', $value) ? $value : $default;
    }

    public static function enum(mixed $value, array $allowed, string $default): string
    {
        return is_string($value) && in_array($value, $allowed, true) ? $value : $default;
    }

    public static function int(mixed $value, int $min, int $max, int $default): int
    {
        if (is_string($value) && preg_match('/^\d+$/', $value)) {
            $value = (int) $value;
        }
        return is_int($value) && $value >= $min && $value <= $max ? $value : $default;
    }

    /** Short plain-text label: strips control characters and limits length. */
    public static function label(mixed $value, string $default, int $max = 40): string
    {
        if (!is_string($value)) {
            return $default;
        }
        $value = preg_replace('/[\x00-\x1F\x7F]/u', '', $value) ?? '';
        $value = trim($value);
        if ($value === '') {
            return $default;
        }
        return mb_substr($value, 0, $max);
    }

    public static function bool(mixed $value, bool $default = false): bool
    {
        if (!is_string($value)) {
            return $default;
        }
        return in_array(strtolower($value), ['1', 'true', 'yes', 'on'], true);
    }
}
