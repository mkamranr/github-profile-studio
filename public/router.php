<?php
/**
 * Router for PHP's built-in development server only:
 *   php -S localhost:8000 -t public public/router.php
 * Mirrors the rewrite rules in public/.htaccess. Not used by Apache/LiteSpeed.
 */
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';
if (preg_match('#^/api/views/([A-Za-z0-9-]{1,39})/?$#', $path, $m)) {
    $_GET['username'] = $m[1];
    $_SERVER['SCRIPT_NAME'] = '/api/visitor-counter.php';
    require __DIR__ . '/api/visitor-counter.php';
    return true;
}
if (preg_match('#^/([a-z]+)/?$#', $path, $m) && is_file(__DIR__ . "/{$m[1]}.php")) {
    $_SERVER['SCRIPT_NAME'] = "/{$m[1]}.php";
    require __DIR__ . "/{$m[1]}.php";
    return true;
}
if (str_ends_with($path, '.md') || basename($path) === 'router.php') {
    http_response_code(404);
    return true;
}
return false;
