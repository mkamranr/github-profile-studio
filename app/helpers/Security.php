<?php
declare(strict_types=1);

namespace App\Helpers;

use App\Config;

/** Escaping and privacy-conscious client identification. */
final class Security
{
    /** HTML-escape for templates. */
    public static function e(mixed $value): string
    {
        return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    /** XML-escape for SVG text and attributes. */
    public static function xml(string $value): string
    {
        return htmlspecialchars($value, ENT_QUOTES | ENT_XML1 | ENT_SUBSTITUTE, 'UTF-8');
    }

    /**
     * The connecting IP. Forwarded headers are deliberately ignored because they
     * are trivially spoofed on shared hosting; REMOTE_ADDR is what the server saw.
     */
    public static function clientIp(): string
    {
        $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
        return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '0.0.0.0';
    }

    /** One-way, salted identifier for rate limiting / deduplication. The raw IP is never stored. */
    public static function clientHash(string $scope = ''): string
    {
        $salt = (string) Config::get('visitor.hash_salt', '');
        if ($salt === '') {
            $salt = self::installSalt();
        }
        $ua = substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 256);
        return hash_hmac('sha256', self::clientIp() . '|' . $ua . '|' . $scope, $salt);
    }

    /** Per-install random salt, generated once and kept in storage when none is configured. */
    private static function installSalt(): string
    {
        static $salt = null;
        if ($salt !== null) {
            return $salt;
        }
        $file = Config::get('paths.storage') . '/.salt';
        if (is_file($file)) {
            $salt = trim((string) file_get_contents($file));
        }
        if (!$salt) {
            $salt = bin2hex(random_bytes(32));
            @file_put_contents($file, $salt, LOCK_EX);
        }
        return $salt;
    }

    /**
     * The site's root path as visitors see it, always ending in "/": "/" or "/sub-folder/".
     * When the whole project sits in the document root, the root .htaccess quietly routes
     * requests into public/, so PHP sees "/public/editor.php" while the browser shows
     * "/editor.php". That hidden "/public" is removed so links never expose it.
     */
    public static function publicPath(): string
    {
        $dir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
        $dir = preg_replace('#/(api|auth|admin)$#', '', $dir) ?? '';
        if (str_ends_with($dir, '/public')) {
            $requested = (string) parse_url((string) ($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH);
            if ($requested !== $dir && !str_starts_with($requested, $dir . '/')) {
                $dir = substr($dir, 0, -strlen('/public'));
            }
        }
        return $dir . '/';
    }

    public static function baseUrl(): string
    {
        $configured = rtrim((string) Config::get('app.url', ''), '/');
        if ($configured !== '') {
            return $configured;
        }
        $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (int) ($_SERVER['SERVER_PORT'] ?? 80) === 443;
        $host  = (string) ($_SERVER['HTTP_HOST'] ?? 'localhost');
        $host  = preg_match('/^[A-Za-z0-9.\-]+(:\d+)?$/', $host) ? $host : 'localhost';
        return ($https ? 'https' : 'http') . '://' . $host . rtrim(self::publicPath(), '/');
    }
}
