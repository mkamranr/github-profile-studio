<?php
declare(strict_types=1);

namespace App;

/** Read-only configuration store with dot-notation access. */
final class Config
{
    private static array $items = [];

    public static function load(): void
    {
        $defaults = require BASE_PATH . '/app/config/app.php';
        $userFile = BASE_PATH . '/config/config.php';
        $user = is_file($userFile) ? require $userFile : [];
        self::$items = self::merge($defaults, is_array($user) ? $user : []);
        // Admin-panel overrides (whitelisted keys only) are layered on top.
        $admin = Services\SettingsStore::read((string) self::$items['paths']['storage']);
        if ($admin) {
            $allowed = array_intersect_key($admin, array_flip(['app', 'visitor', 'rate_limits', 'providers']));
            unset($allowed['visitor']['hash_salt'], $allowed['app']['env']);
            self::$items = self::merge(self::$items, $allowed);
        }
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        $value = self::$items;
        foreach (explode('.', $key) as $segment) {
            if (!is_array($value) || !array_key_exists($segment, $value)) {
                return $default;
            }
            $value = $value[$segment];
        }
        return $value;
    }

    /** Recursive merge where scalar/list values in $override replace those in $base. */
    private static function merge(array $base, array $override): array
    {
        foreach ($override as $key => $value) {
            if (is_array($value) && isset($base[$key]) && is_array($base[$key]) && !array_is_list($value)) {
                $base[$key] = self::merge($base[$key], $value);
            } else {
                $base[$key] = $value;
            }
        }
        return $base;
    }
}
