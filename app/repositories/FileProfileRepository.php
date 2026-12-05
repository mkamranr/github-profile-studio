<?php
declare(strict_types=1);

namespace App\Repositories;

/** Saved profiles in one locked JSON file per GitHub user (storage/profiles). */
final class FileProfileRepository implements ProfileRepository
{
    public function __construct(private string $dir)
    {
        if (!is_dir($dir)) {
            @mkdir($dir, 0700, true);
            @file_put_contents($dir . '/.htaccess', "Require all denied\nDeny from all\n");
        }
        if (!is_dir($dir) || !is_writable($dir)) {
            throw new \RuntimeException('Profile storage is not writable.');
        }
    }

    public function list(int $githubId): array
    {
        $out = [];
        foreach ($this->read($githubId) as $p) {
            $out[] = ['id' => $p['id'], 'name' => $p['name'], 'updated_at' => $p['updated_at'], 'bytes' => strlen($p['state'])];
        }
        usort($out, static fn ($a, $b) => strcmp($b['updated_at'], $a['updated_at']));
        return $out;
    }

    public function get(int $githubId, string $id): ?array
    {
        foreach ($this->read($githubId) as $p) {
            if (hash_equals($p['id'], $id)) {
                return $p;
            }
        }
        return null;
    }

    public function save(int $githubId, ?string $id, string $name, string $stateJson): string
    {
        $result = '';
        $this->mutate($githubId, function (array $all) use ($id, $name, $stateJson, &$result): array {
            $now = gmdate('c');
            foreach ($all as &$p) {
                if ($id !== null && hash_equals($p['id'], $id)) {
                    $p['name'] = $name;
                    $p['state'] = $stateJson;
                    $p['updated_at'] = $now;
                    $result = $p['id'];
                    return $all;
                }
            }
            unset($p);
            $result = bin2hex(random_bytes(8));
            $all[] = ['id' => $result, 'name' => $name, 'state' => $stateJson, 'created_at' => $now, 'updated_at' => $now];
            return $all;
        });
        return $result;
    }

    public function delete(int $githubId, string $id): bool
    {
        $removed = false;
        $this->mutate($githubId, function (array $all) use ($id, &$removed): array {
            $keep = array_values(array_filter($all, static fn ($p) => !hash_equals($p['id'], $id)));
            $removed = count($keep) !== count($all);
            return $keep;
        });
        return $removed;
    }

    public function count(int $githubId): int
    {
        return count($this->read($githubId));
    }

    private function file(int $githubId): string
    {
        return $this->dir . '/' . $githubId . '.json';
    }

    private function read(int $githubId): array
    {
        $f = $this->file($githubId);
        $d = is_file($f) ? json_decode((string) file_get_contents($f), true) : [];
        return is_array($d) ? $d : [];
    }

    private function mutate(int $githubId, callable $fn): void
    {
        $fp = fopen($this->file($githubId), 'c+');
        if (!$fp) {
            throw new \RuntimeException('Cannot open profile storage.');
        }
        try {
            flock($fp, LOCK_EX);
            $all = json_decode((string) stream_get_contents($fp), true);
            $all = $fn(is_array($all) ? $all : []);
            ftruncate($fp, 0);
            rewind($fp);
            fwrite($fp, (string) json_encode($all, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
            fflush($fp);
        } finally {
            flock($fp, LOCK_UN);
            fclose($fp);
        }
    }
}
