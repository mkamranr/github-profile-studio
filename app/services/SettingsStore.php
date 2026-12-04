<?php
declare(strict_types=1);

namespace App\Services;

/**
 * Settings changed from the admin panel. Stored as JSON in storage/admin and
 * layered over config/config.php at boot. Only whitelisted keys are accepted,
 * so the admin panel can never change secrets such as database passwords.
 */
final class SettingsStore
{
    /** dot-key => validator type */
    public const EDITABLE = [
        'app.name'                 => 'label',
        'app.repo_url'             => 'url',
        'app.url'                  => 'url_or_empty',
        'visitor.driver'           => ['file', 'mysql', 'disabled'],
        'visitor.count_policy'     => ['every_request', 'daily_unique'],
        'rate_limits.github.0'     => 'int:1:1000',
        'rate_limits.github.1'     => 'int:10:86400',
        'rate_limits.visitor.0'    => 'int:1:10000',
        'rate_limits.visitor.1'    => 'int:10:86400',
    ];

    /** Provider keys the editor understands; admins set server-wide defaults. */
    public const PROVIDERS = ['stats', 'langs', 'pin', 'streak', 'activity', 'summary', 'trophies', 'typing', 'capsule', 'quotes', 'jokes', 'simpleicons', 'shields', 'komarev'];

    public static function path(string $storage): string
    {
        return rtrim($storage, '/') . '/admin/settings.json';
    }

    public static function read(string $storage): array
    {
        $file = self::path($storage);
        if (!is_file($file)) {
            return [];
        }
        $data = json_decode((string) @file_get_contents($file), true);
        return is_array($data) ? $data : [];
    }

    /** Writes the full overrides array atomically. */
    public static function write(string $storage, array $data): bool
    {
        $file = self::path($storage);
        $dir = dirname($file);
        if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
            return false;
        }
        @file_put_contents($dir . '/.htaccess', "Require all denied\nDeny from all\n");
        $tmp = $file . '.' . bin2hex(random_bytes(4)) . '.tmp';
        $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        if ($json === false || @file_put_contents($tmp, $json, LOCK_EX) === false) {
            return false;
        }
        return @rename($tmp, $file) || (@unlink($tmp) && false);
    }

    /**
     * Validates a submitted value for an editable key.
     * @return array{0: bool, 1: mixed} [ok, normalised value]
     */
    public static function validate(string $key, mixed $value): array
    {
        $rule = self::EDITABLE[$key] ?? null;
        if ($rule === null || !is_string($value)) {
            return [false, null];
        }
        $value = trim($value);
        if (is_array($rule)) {
            return [in_array($value, $rule, true), $value];
        }
        if ($rule === 'label') {
            $v = preg_replace('/[\x00-\x1F\x7F]/u', '', $value) ?? '';
            return [$v !== '' && mb_strlen($v) <= 60, $v];
        }
        if ($rule === 'url' || $rule === 'url_or_empty') {
            if ($value === '' && $rule === 'url_or_empty') {
                return [true, ''];
            }
            $ok = (bool) filter_var($value, FILTER_VALIDATE_URL) && preg_match('#^https?://#i', $value) && strlen($value) <= 300;
            return [$ok, rtrim($value, '/')];
        }
        if (str_starts_with($rule, 'int:')) {
            [, $min, $max] = explode(':', $rule);
            if (!preg_match('/^\d{1,7}$/', $value)) {
                return [false, null];
            }
            $n = (int) $value;
            return [$n >= (int) $min && $n <= (int) $max, $n];
        }
        return [false, null];
    }

    public static function validProviderUrl(string $value): bool
    {
        return $value === '' || ((bool) filter_var($value, FILTER_VALIDATE_URL) && str_starts_with(strtolower($value), 'https://') && strlen($value) <= 300);
    }

    /** Sets a dot-path inside a nested array. */
    public static function setPath(array &$data, string $key, mixed $value): void
    {
        $ref = &$data;
        foreach (explode('.', $key) as $part) {
            if (!isset($ref[$part]) || !is_array($ref[$part])) {
                $ref[$part] = [];
            }
            $ref = &$ref[$part];
        }
        $ref = $value;
    }
}
