<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config;
use App\Helpers\Response;
use App\Services\CacheService;
use App\Services\Database;
use App\Services\VisitorService;

/** Repository statistics (delegated to GitHubController) and the health check. */
final class StatisticsController
{
    public function health(): never
    {
        Response::methodGuard();
        $cache = new CacheService();
        $visitors = new VisitorService();

        $db = 'not_used';
        if ($visitors->driver() === 'mysql') {
            try {
                Database::connection()->query('SELECT 1');
                $db = 'ok';
            } catch (\Throwable) {
                $db = 'unavailable';
            }
        }
        $checks = [
            'php_version_ok' => version_compare(PHP_VERSION, '8.2.0', '>='),
            'curl'           => extension_loaded('curl'),
            'json'           => extension_loaded('json'),
            'mbstring'       => extension_loaded('mbstring'),
            'cache_writable' => $cache->isWritable(),
            'database'       => $db,
            'visitor_driver' => $visitors->driver(),
        ];
        $healthy = $checks['php_version_ok'] && $checks['curl'] && $checks['json'] && $db !== 'unavailable';
        // Deliberately no paths, versions of dependencies, hostnames or credentials.
        Response::json([
            'success' => true,
            'status'  => $healthy ? 'ok' : 'degraded',
            'version' => Config::get('app.version'),
            'checks'  => $checks,
            'time'    => gmdate('c'),
        ], $healthy ? 200 : 503);
    }
}
