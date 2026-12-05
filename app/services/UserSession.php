<?php
declare(strict_types=1);

namespace App\Services;

use App\Config;

/**
 * Session for optional visitor features (GitHub sign-in, saved profiles, AI).
 * Separate from the admin session. Started only when one of those features
 * is enabled, so a default install sets no cookies at all.
 *
 * SameSite=Lax is required so the session survives the redirect back from
 * GitHub's sign-in page (a top-level GET navigation).
 */
final class UserSession
{
    private const NAME = 'gps_user';
    private const LIFETIME = 14 * 24 * 3600;

    public static function featuresEnabled(): bool
    {
        return GitHubOAuth::enabled() || AiService::enabled();
    }

    public static function start(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }
        $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (int) ($_SERVER['SERVER_PORT'] ?? 80) === 443;
        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        ini_set('session.cookie_httponly', '1');
        ini_set('session.gc_maxlifetime', (string) self::LIFETIME);
        $dir = Config::get('paths.storage') . '/sessions';
        if ((is_dir($dir) || @mkdir($dir, 0700, true)) && is_writable($dir)) {
            @file_put_contents($dir . '/.htaccess', "Require all denied\nDeny from all\n");
            session_save_path($dir);
        }
        session_name(self::NAME);
        session_set_cookie_params([
            'lifetime' => self::LIFETIME,
            'path'     => self::cookiePath(),
            'secure'   => $https,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        session_start();
        if (empty($_SESSION['csrf'])) {
            $_SESSION['csrf'] = bin2hex(random_bytes(32));
        }
    }

    /** Site root path (works when installed in a sub-folder or under /public). */
    public static function cookiePath(): string
    {
        $dir = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/'));
        $dir = preg_replace('#/(api|auth|admin)$#', '', rtrim($dir, '/')) ?? '';
        return rtrim($dir, '/') . '/';
    }

    public static function user(): ?array
    {
        $u = $_SESSION['user'] ?? null;
        return is_array($u) ? $u : null;
    }

    public static function token(): ?string
    {
        $t = $_SESSION['gh_token'] ?? null;
        return is_string($t) && $t !== '' ? $t : null;
    }

    public static function signIn(array $user, string $token): void
    {
        session_regenerate_id(true);
        $_SESSION['user'] = $user;
        $_SESSION['gh_token'] = $token; // server-side only, never sent to the browser
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }

    public static function signOut(): void
    {
        unset($_SESSION['user'], $_SESSION['gh_token']);
        session_regenerate_id(true);
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }

    public static function csrf(): string
    {
        return (string) ($_SESSION['csrf'] ?? '');
    }

    /** Accepts the token from the X-CSRF-Token header or a csrf form field. */
    public static function verifyCsrf(): bool
    {
        $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($_POST['csrf'] ?? '');
        return is_string($sent) && self::csrf() !== '' && hash_equals(self::csrf(), $sent);
    }

    /** Rejects cross-site requests to state-changing endpoints (defence in depth on top of CSRF tokens). */
    public static function sameOrigin(): bool
    {
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        if ($origin === '') {
            $ref = $_SERVER['HTTP_REFERER'] ?? '';
            if ($ref === '') {
                return true; // some browsers omit both on same-origin requests
            }
            $origin = (string) parse_url($ref, PHP_URL_SCHEME) . '://' . (string) parse_url($ref, PHP_URL_HOST) . (parse_url($ref, PHP_URL_PORT) ? ':' . parse_url($ref, PHP_URL_PORT) : '');
        }
        $host = (string) ($_SERVER['HTTP_HOST'] ?? '');
        return $host !== '' && in_array($origin, ['https://' . $host, 'http://' . $host], true);
    }
}
