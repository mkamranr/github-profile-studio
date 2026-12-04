<?php
declare(strict_types=1);

namespace App\Services;

use App\Config;
use PDO;

/** Lazily created PDO connection. Only used when a feature needs MySQL. */
final class Database
{
    private static ?PDO $pdo = null;

    public static function isConfigured(): bool
    {
        return (string) Config::get('database.user', '') !== '' && (string) Config::get('database.name', '') !== '';
    }

    public static function connection(): PDO
    {
        if (self::$pdo instanceof PDO) {
            return self::$pdo;
        }
        if (!extension_loaded('pdo_mysql')) {
            throw new \RuntimeException('The pdo_mysql extension is not installed.');
        }
        if (!self::isConfigured()) {
            throw new \RuntimeException('Database is not configured.');
        }
        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=%s',
            Config::get('database.host', 'localhost'),
            (int) Config::get('database.port', 3306),
            Config::get('database.name'),
            Config::get('database.charset', 'utf8mb4'),
        );
        self::$pdo = new PDO($dsn, (string) Config::get('database.user'), (string) Config::get('database.password'), [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
            PDO::ATTR_TIMEOUT            => 3,
        ]);
        return self::$pdo;
    }
}
