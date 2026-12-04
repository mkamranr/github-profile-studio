<?php
declare(strict_types=1);

namespace App\Repositories;

use RuntimeException;

/**
 * Counter storage in JSON files (one per username) with exclusive locks.
 * Lets the visitor counter work on hosting with no database. Only today's
 * dedup hashes are kept; older ones are discarded on the next write.
 */
final class FileVisitorRepository implements VisitorRepository
{
    public function __construct(private string $dir)
    {
        if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
            throw new RuntimeException('Counter storage directory is not writable.');
        }
    }

    public function count(string $username): int
    {
        $file = $this->file($username);
        if (!is_file($file)) {
            return 0;
        }
        $data = json_decode((string) @file_get_contents($file), true);
        return (int) ($data['total'] ?? 0);
    }

    public function increment(string $username): int
    {
        return $this->mutate($username, static function (array $d): array {
            $d['total'] = (int) ($d['total'] ?? 0) + 1;
            return $d;
        })['total'];
    }

    public function registerDailyVisitor(string $username, string $visitorHash, string $date): bool
    {
        $isNew = false;
        $this->mutate($username, static function (array $d) use ($visitorHash, $date, &$isNew): array {
            if (($d['day'] ?? '') !== $date) {
                $d['day'] = $date;
                $d['seen'] = [];
            }
            $key = substr($visitorHash, 0, 24);
            if (!in_array($key, $d['seen'], true)) {
                $isNew = true;
                if (count($d['seen']) < 50000) {
                    $d['seen'][] = $key;
                }
            }
            return $d;
        });
        return $isNew;
    }

    public function set(string $username, int $total): void
    {
        $this->mutate($username, static fn (array $d): array => ['total' => max(0, $total)] + $d);
    }

    public function delete(string $username): bool
    {
        $file = $this->file($username);
        return is_file($file) && @unlink($file);
    }

    public function list(string $search = '', int $limit = 50, int $offset = 0): array
    {
        $rows = [];
        $search = strtolower($search);
        foreach (glob($this->dir . '/*.json') ?: [] as $f) {
            $d = json_decode((string) @file_get_contents($f), true);
            if (!is_array($d)) {
                continue;
            }
            $name = (string) ($d['username'] ?? '');
            if ($name === '') {
                $name = '(legacy ' . substr(basename($f, '.json'), 0, 8) . ')';
            }
            if ($search !== '' && !str_contains($name, $search)) {
                continue;
            }
            $rows[] = ['username' => $name, 'total' => (int) ($d['total'] ?? 0), 'updated_at' => (string) ($d['updated_at'] ?? '')];
        }
        usort($rows, static fn ($a, $b) => [$b['total'], $a['username']] <=> [$a['total'], $b['username']]);
        return ['items' => array_slice($rows, max(0, $offset), max(1, min(200, $limit))), 'total' => count($rows)];
    }

    public function stats(): array
    {
        $c = 0;
        $v = 0;
        foreach (glob($this->dir . '/*.json') ?: [] as $f) {
            $d = json_decode((string) @file_get_contents($f), true);
            if (is_array($d)) {
                $c++;
                $v += (int) ($d['total'] ?? 0);
            }
        }
        return ['counters' => $c, 'views' => $v];
    }

    private function mutate(string $username, callable $fn): array
    {
        $fp = fopen($this->file($username), 'c+');
        if (!$fp) {
            throw new RuntimeException('Cannot open counter file.');
        }
        try {
            flock($fp, LOCK_EX);
            $data = json_decode((string) stream_get_contents($fp), true);
            $data = is_array($data) ? $data : ['total' => 0, 'created_at' => date('c')];
            $data = $fn($data);
            $data['username'] = strtolower($username); // lets the admin panel list counters
            $data['updated_at'] = date('c');
            ftruncate($fp, 0);
            rewind($fp);
            fwrite($fp, json_encode($data));
            fflush($fp);
            return $data;
        } finally {
            flock($fp, LOCK_UN);
            fclose($fp);
        }
    }

    private function file(string $username): string
    {
        // Usernames are validated before reaching here; lowercase + hash keeps paths safe and case-insensitive.
        return $this->dir . '/' . sha1(strtolower($username)) . '.json';
    }
}
