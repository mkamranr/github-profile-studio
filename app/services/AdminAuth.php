<?php
declare(strict_types=1);

namespace App\Services;

use App\Config;
use App\Helpers\Security;
use App\Middleware\RateLimiter;

/**
 * Admin authentication with hardened PHP sessions.
 *  - single admin account whose bcrypt/argon hash lives in config/config.php
 *  - strict, HttpOnly, SameSite=Strict session cookie scoped to the admin path
 *  - session id regenerated on login; idle timeout and absolute lifetime
 *  - session bound to a hash of the user agent
 *  - CSRF token required on every POST
 *  - login attempts rate-limited per client
 */
final class AdminAuth
{
    private const SESSION_NAME = 'gps_admin';
    private const ABSOLUTE_LIFETIME = 8 * 3600;
    // Hash of a random string: used to keep timing similar when the username is wrong.
    private const DUMMY_HASH = '$2y$10$dXqsd0WQwtzpqxlOdwJRh.0QXr9xCfWYj2RsIW2m3fCuBJc5R1era';

    public static function enabled(): bool
    {
        return (bool) Config::get('admin.enabled', false);
    }

    public static function configured(): bool
    {
        $hash = (string) Config::get('admin.password_hash', '');
        return $hash !== '' && password_get_info($hash)['algoName'] !== 'unknown';
    }

    /** IP allow-list check (empty list = allow all). */
    public static function ipAllowed(): bool
    {
        $list = (array) Config::get('admin.allowed_ips', []);
        return $list === [] || in_array(Security::clientIp(), $list, true);
    }

    public static function start(string $cookiePath): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }
        $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (int) ($_SERVER['SERVER_PORT'] ?? 80) === 443;
        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        ini_set('session.use_trans_sid', '0');
        ini_set('session.cookie_httponly', '1');
        // Keep admin sessions out of the shared system temp dir when possible.
        $dir = Config::get('paths.storage') . '/sessions';
        if ((is_dir($dir) || @mkdir($dir, 0700, true)) && is_writable($dir)) {
            @file_put_contents($dir . '/.htaccess', "Require all denied\nDeny from all\n");
            session_save_path($dir);
        }
        session_name(self::SESSION_NAME);
        session_set_cookie_params([
            'lifetime' => 0,
            'path'     => $cookiePath,
            'secure'   => $https,
            'httponly' => true,
            'samesite' => 'Strict',
        ]);
        session_start();

        $now = time();
        $s = &$_SESSION;
        if (!empty($s['admin'])) {
            $idle = max(5, (int) Config::get('admin.session_minutes', 30)) * 60;
            $expired = ($now - (int) ($s['last'] ?? 0)) > $idle
                || ($now - (int) ($s['born'] ?? 0)) > self::ABSOLUTE_LIFETIME
                || !hash_equals((string) ($s['ua'] ?? ''), self::uaHash());
            if ($expired) {
                self::destroy();
                session_start();
                $_SESSION['flash'] = ['type' => 'info', 'text' => 'Your session expired. Please sign in again.'];
                return;
            }
            $s['last'] = $now;
        }
    }

    public static function check(): bool
    {
        return !empty($_SESSION['admin']);
    }

    /** @return array{ok: bool, error?: string} */
    public static function attempt(string $username, string $password): array
    {
        $limiter = new RateLimiter();
        $rl = $limiter->hit('admin_login', Security::clientHash('admin-login'));
        if (!$rl['allowed']) {
            return ['ok' => false, 'error' => 'Too many sign-in attempts. Please wait ' . (int) ceil(max(1, $rl['reset'] - time()) / 60) . ' minute(s) and try again.'];
        }
        $expectedUser = (string) Config::get('admin.username', 'admin');
        $hash = (string) Config::get('admin.password_hash', '');
        $userOk = hash_equals($expectedUser, $username);
        $passOk = password_verify($password, $userOk && $hash !== '' ? $hash : self::DUMMY_HASH);
        if (!$userOk || !$passOk || $hash === '') {
            error_log('[GPS] admin: failed sign-in attempt');
            return ['ok' => false, 'error' => 'Incorrect username or password.'];
        }
        session_regenerate_id(true);
        $_SESSION = [
            'admin' => true,
            'born'  => time(),
            'last'  => time(),
            'ua'    => self::uaHash(),
            'csrf'  => bin2hex(random_bytes(32)),
        ];
        return ['ok' => true];
    }

    public static function logout(): void
    {
        self::destroy();
    }

    public static function csrfToken(): string
    {
        if (empty($_SESSION['csrf'])) {
            $_SESSION['csrf'] = bin2hex(random_bytes(32));
        }
        return (string) $_SESSION['csrf'];
    }

    public static function verifyCsrf(mixed $token): bool
    {
        return is_string($token) && !empty($_SESSION['csrf']) && hash_equals((string) $_SESSION['csrf'], $token);
    }

    public static function flash(?string $type = null, ?string $text = null): ?array
    {
        if ($type !== null) {
            $_SESSION['flash'] = ['type' => $type, 'text' => (string) $text];
            return null;
        }
        $f = $_SESSION['flash'] ?? null;
        unset($_SESSION['flash']);
        return is_array($f) ? $f : null;
    }

    private static function destroy(): void
    {
        $_SESSION = [];
        if (session_status() === PHP_SESSION_ACTIVE) {
            $p = session_get_cookie_params();
            setcookie(session_name(), '', ['expires' => time() - 3600, 'path' => $p['path'], 'secure' => $p['secure'], 'httponly' => true, 'samesite' => 'Strict']);
            session_destroy();
        }
    }

    private static function uaHash(): string
    {
        return hash('sha256', substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 256));
    }
}
