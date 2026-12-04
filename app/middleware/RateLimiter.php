<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Config;
use App\Helpers\Security;

/**
 * Fixed-window rate limiter backed by small lock-protected files.
 * Client identity is a salted hash; raw IPs are never written to disk.
 */
final class RateLimiter
{
    private string $dir;

    public function __construct(?string $dir = null)
    {
        $this->dir = $dir ?? Config::get('paths.cache') . '/ratelimit';
    }

    /**
     * @return array{allowed: bool, remaining: int, reset: int}
     */
    public function hit(string $bucket, ?string $identity = null): array
    {
        [$max, $window] = Config::get('rate_limits.' . $bucket, [60, 60]);
        $identity ??= Security::clientHash('rl');
        $now = time();
        $windowStart = $now - ($now % $window);
        $result = ['allowed' => true, 'remaining' => $max, 'reset' => $windowStart + $window];

        if (!is_dir($this->dir) && !@mkdir($this->dir, 0775, true) && !is_dir($this->dir)) {
            return $result; // fail open: rate limiting must never take the app down
        }
        $file = $this->dir . '/' . sha1($bucket . '|' . $identity) . '.json';
        $fp = @fopen($file, 'c+');
        if (!$fp) {
            return $result;
        }
        try {
            flock($fp, LOCK_EX);
            $data = json_decode((string) stream_get_contents($fp), true);
            $count = (is_array($data) && ($data['w'] ?? 0) === $windowStart) ? (int) $data['c'] : 0;
            $count++;
            ftruncate($fp, 0);
            rewind($fp);
            fwrite($fp, json_encode(['w' => $windowStart, 'c' => $count]));
            fflush($fp);
            $result['allowed'] = $count <= $max;
            $result['remaining'] = max(0, $max - $count);
        } finally {
            flock($fp, LOCK_UN);
            fclose($fp);
        }
        // Occasionally sweep stale files (1% of requests).
        if (random_int(1, 100) === 1) {
            $this->sweep($window * 4);
        }
        return $result;
    }

    public function sendHeaders(array $r, string $bucket): void
    {
        [$max] = Config::get('rate_limits.' . $bucket, [60, 60]);
        header('X-RateLimit-Limit: ' . $max);
        header('X-RateLimit-Remaining: ' . $r['remaining']);
        header('X-RateLimit-Reset: ' . $r['reset']);
        if (!$r['allowed']) {
            header('Retry-After: ' . max(1, $r['reset'] - time()));
        }
    }

    private function sweep(int $olderThan): void
    {
        foreach (glob($this->dir . '/*.json') ?: [] as $f) {
            if (@filemtime($f) < time() - $olderThan) {
                @unlink($f);
            }
        }
    }
}
