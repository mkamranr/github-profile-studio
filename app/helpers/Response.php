<?php
declare(strict_types=1);

namespace App\Helpers;

/** HTTP response helpers for JSON, SVG and HTML pages. */
final class Response
{
    public static function securityHeaders(bool $isPage = false): void
    {
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('X-Frame-Options: SAMEORIGIN');
        header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
        if ($isPage) {
            // Scripts and styles come only from this origin. README images in the
            // live preview may come from any HTTPS host (stats cards, badges…).
            header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; "
                . "img-src 'self' https: data: blob:; connect-src 'self' https://api.github.com https://raw.githubusercontent.com; "
                . "font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'");
        }
    }

    public static function json(array $payload, int $status = 200, int $maxAge = 0): never
    {
        http_response_code($status);
        self::securityHeaders();
        header('Content-Type: application/json; charset=utf-8');
        header($maxAge > 0 ? 'Cache-Control: public, max-age=' . $maxAge : 'Cache-Control: no-store');
        echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        exit;
    }

    public static function ok(array $data, int $maxAge = 0, array $meta = []): never
    {
        $payload = ['success' => true, 'data' => $data];
        if ($meta) {
            $payload['meta'] = $meta;
        }
        self::json($payload, 200, $maxAge);
    }

    public static function error(string $code, string $message, int $status = 400, array $extra = []): never
    {
        self::json(['success' => false, 'error' => ['code' => $code, 'message' => $message] + $extra], $status);
    }

    public static function svg(string $svg, bool $noCache = true): never
    {
        http_response_code(200);
        self::securityHeaders();
        // Lock the SVG down: no scripts, no external loads, even if opened directly.
        header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox");
        header('Content-Type: image/svg+xml; charset=utf-8');
        if ($noCache) {
            // Counters must not be cached by GitHub's image proxy or browsers.
            header('Cache-Control: max-age=0, no-cache, no-store, must-revalidate');
            header('Pragma: no-cache');
            header('Expires: 0');
        } else {
            header('Cache-Control: public, max-age=3600');
        }
        echo $svg;
        exit;
    }

    /** Like methodGuard, but accepts a request body up to $maxBytes (for JSON POST endpoints). */
    public static function methodGuardBody(array $allowed, int $maxBytes): void
    {
        $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
        if (!in_array($method, $allowed, true)) {
            header('Allow: ' . implode(', ', $allowed));
            self::error('method_not_allowed', 'Method not allowed.', 405);
        }
        if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $maxBytes) {
            self::error('payload_too_large', 'Request body too large.', 413);
        }
    }

    public static function methodGuard(array $allowed = ['GET', 'HEAD']): void
    {
        $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
        if (!in_array($method, $allowed, true)) {
            header('Allow: ' . implode(', ', $allowed));
            self::error('method_not_allowed', 'Method not allowed.', 405);
        }
        // Request size limit: these endpoints take no body.
        if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
            self::error('payload_too_large', 'Request body not accepted.', 413);
        }
    }
}
