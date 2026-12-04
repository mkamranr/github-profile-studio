<?php
declare(strict_types=1);

namespace App\Services;

use App\Config;

/** Read-only access to the application error log, plus clearing it. */
final class LogService
{
    public function file(): string
    {
        return Config::get('paths.logs') . '/php-error.log';
    }

    /** Last $lines lines, read from the end without loading huge files into memory. */
    public function tail(int $lines = 200): array
    {
        $file = $this->file();
        if (!is_file($file) || !is_readable($file)) {
            return [];
        }
        $fp = fopen($file, 'rb');
        if (!$fp) {
            return [];
        }
        $size = filesize($file);
        $chunk = 8192;
        $buf = '';
        $pos = $size;
        while ($pos > 0 && substr_count($buf, "\n") <= $lines) {
            $read = min($chunk, $pos);
            $pos -= $read;
            fseek($fp, $pos);
            $buf = fread($fp, $read) . $buf;
            if (strlen($buf) > 2 * 1024 * 1024) {
                break;
            }
        }
        fclose($fp);
        $all = preg_split('/\r?\n/', rtrim($buf)) ?: [];
        return array_slice($all, -$lines);
    }

    public function size(): int
    {
        return is_file($this->file()) ? (int) filesize($this->file()) : 0;
    }

    public function clear(): bool
    {
        return !is_file($this->file()) || @file_put_contents($this->file(), '') !== false;
    }
}
