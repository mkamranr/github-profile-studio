<?php
declare(strict_types=1);

/**
 * Application bootstrap: autoloading, configuration and error handling.
 * Every public entry point requires this file first.
 */

// Fail with a clear message on old PHP (e.g. after cPanel's PHP version setting was reset).
if (PHP_VERSION_ID < 80200) {
    http_response_code(500);
    $msg = 'GitHub Profile Studio needs PHP 8.2 or newer, but this site is running PHP ' . PHP_VERSION . '. '
        . 'In cPanel open MultiPHP Manager (or Select PHP Version), choose PHP 8.2+ for this domain and apply.';
    error_log('[GPS] ' . $msg);
    if (strpos(isset($_SERVER['SCRIPT_NAME']) ? $_SERVER['SCRIPT_NAME'] : '', '/api/') !== false) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(array('success' => false, 'error' => array('code' => 'php_version', 'message' => $msg)));
    } else {
        header('Content-Type: text/plain; charset=utf-8');
        echo $msg;
    }
    exit;
}

define('BASE_PATH', dirname(__DIR__));

// PSR-4 style autoloader: App\Services\CacheService -> app/services/CacheService.php
spl_autoload_register(static function (string $class): void {
    if (!str_starts_with($class, 'App\\')) {
        return;
    }
    $parts = explode('\\', substr($class, 4));
    $file  = array_pop($parts);
    $dir   = implode('/', array_map('strtolower', $parts));
    $path  = BASE_PATH . '/app/' . ($dir !== '' ? $dir . '/' : '') . $file . '.php';
    if (is_file($path)) {
        require $path;
    }
});

App\Config::load();

date_default_timezone_set((string) App\Config::get('app.timezone', 'UTC'));

$isDev = App\Config::get('app.env') === 'development';
ini_set('display_errors', $isDev ? '1' : '0');
ini_set('log_errors', '1');
error_reporting(E_ALL);
$logDir = (string) App\Config::get('paths.logs');
if (is_dir($logDir) && is_writable($logDir)) {
    ini_set('error_log', $logDir . '/php-error.log');
}

set_exception_handler(static function (Throwable $e) use ($isDev): void {
    error_log('[GPS] Uncaught ' . get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    if (!headers_sent()) {
        http_response_code(500);
    }
    $isApi = str_contains($_SERVER['SCRIPT_NAME'] ?? '', '/api/');
    if ($isApi) {
        if (!headers_sent()) {
            header('Content-Type: application/json; charset=utf-8');
        }
        echo json_encode(['success' => false, 'error' => ['code' => 'server_error', 'message' => $isDev ? $e->getMessage() : 'Internal server error.']]);
    } else {
        echo $isDev ? '<pre>' . htmlspecialchars((string) $e) . '</pre>' : 'Something went wrong. Please try again later.';
    }
});
