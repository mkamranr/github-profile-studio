<?php
declare(strict_types=1);

namespace App\Services;

use App\Config;

/**
 * File-based cache. Each entry is a JSON file holding the value plus expiry
 * metadata. Writes are atomic (temp file + rename). Every failure degrades to
 * "no cache" instead of breaking the request.
 */
final class CacheService
{
    private string $dir;

    public function __construct(?string $dir = null)
    {
        $this->dir = rtrim($dir ?? (string) Config::get('paths.cache'), '/');
    }

    /** Returns ['value' => mixed, 'expired' => bool, 'meta' => array] or null. Expired entries are returned for ETag revalidation. */
    public function getEntry(string $namespace, string $key): ?array
    {
        $file = $this->path($namespace, $key);
        if (!is_file($file)) {
            return null;
        }
        $raw = @file_get_contents($file);
        if ($raw === false) {
            return null;
        }
        $entry = json_decode($raw, true);
        if (!is_array($entry) || !array_key_exists('value', $entry)) {
            return null;
        }
        return [
            'value'   => $entry['value'],
            'expired' => ($entry['expires_at'] ?? 0) < time(),
            'meta'    => is_array($entry['meta'] ?? null) ? $entry['meta'] : [],
            'age'     => time() - (int) ($entry['created_at'] ?? time()),
        ];
    }

    public function get(string $namespace, string $key): mixed
    {
        $entry = $this->getEntry($namespace, $key);
        return ($entry && !$entry['expired']) ? $entry['value'] : null;
    }

    public function set(string $namespace, string $key, mixed $value, int $ttl, array $meta = []): bool
    {
        $file = $this->path($namespace, $key);
        $dir = dirname($file);
        if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
            return false;
        }
        $payload = json_encode([
            'created_at' => time(),
            'expires_at' => time() + $ttl,
            'meta'       => $meta,
            'value'      => $value,
        ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        if ($payload === false) {
            return false;
        }
        $tmp = $file . '.' . bin2hex(random_bytes(4)) . '.tmp';
        if (@file_put_contents($tmp, $payload, LOCK_EX) === false) {
            return false;
        }
        if (!@rename($tmp, $file)) {
            @unlink($tmp);
            return false;
        }
        return true;
    }

    public function forget(string $namespace, string $key): void
    {
        @unlink($this->path($namespace, $key));
    }

    /** Removes every cache file under a namespace (or everything). Returns files removed. */
    public function clear(string $namespace = ''): int
    {
        $base = $this->dir . ($namespace !== '' ? '/' . $this->safeSegment($namespace) : '');
        if (!is_dir($base)) {
            return 0;
        }
        $count = 0;
        $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($base, \FilesystemIterator::SKIP_DOTS));
        foreach ($it as $file) {
            if ($file->isFile() && str_ends_with($file->getFilename(), '.json') && @unlink($file->getPathname())) {
                $count++;
            }
        }
        return $count;
    }

    /** @return array<string, array{files: int, bytes: int}> per top-level namespace */
    public function stats(): array
    {
        $out = [];
        if (!is_dir($this->dir)) {
            return $out;
        }
        foreach (new \DirectoryIterator($this->dir) as $ns) {
            if ($ns->isDot() || !$ns->isDir()) {
                continue;
            }
            $files = 0;
            $bytes = 0;
            $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($ns->getPathname(), \FilesystemIterator::SKIP_DOTS));
            foreach ($it as $f) {
                if ($f->isFile() && str_ends_with($f->getFilename(), '.json')) {
                    $files++;
                    $bytes += $f->getSize();
                }
            }
            $out[$ns->getFilename()] = ['files' => $files, 'bytes' => $bytes];
        }
        ksort($out);
        return $out;
    }

    public function isWritable(): bool
    {
        return is_dir($this->dir) && is_writable($this->dir);
    }

    /** Keys are normalised and hashed so no user input ever reaches the filesystem path. */
    private function path(string $namespace, string $key): string
    {
        $ns = implode('/', array_map([$this, 'safeSegment'], explode('/', $namespace)));
        return $this->dir . '/' . $ns . '/' . sha1(strtolower($key)) . '.json';
    }

    private function safeSegment(string $s): string
    {
        return preg_replace('/[^a-z0-9_\-]/', '', strtolower($s)) ?: 'default';
    }
}
