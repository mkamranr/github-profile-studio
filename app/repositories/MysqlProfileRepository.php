<?php
declare(strict_types=1);

namespace App\Repositories;

use PDO;

/** Saved profiles in MySQL/MariaDB (table saved_profiles, see database/schema.sql). */
final class MysqlProfileRepository implements ProfileRepository
{
    public function __construct(private PDO $db)
    {
    }

    public function list(int $githubId): array
    {
        $st = $this->db->prepare('SELECT public_id AS id, name, updated_at, LENGTH(state) AS bytes FROM saved_profiles WHERE github_id = ? ORDER BY updated_at DESC');
        $st->execute([$githubId]);
        return array_map(static fn ($r) => ['id' => $r['id'], 'name' => $r['name'], 'updated_at' => (string) $r['updated_at'], 'bytes' => (int) $r['bytes']], $st->fetchAll());
    }

    public function get(int $githubId, string $id): ?array
    {
        $st = $this->db->prepare('SELECT public_id AS id, name, state, updated_at FROM saved_profiles WHERE github_id = ? AND public_id = ?');
        $st->execute([$githubId, $id]);
        $r = $st->fetch();
        return $r ?: null;
    }

    public function save(int $githubId, ?string $id, string $name, string $stateJson): string
    {
        if ($id !== null) {
            $st = $this->db->prepare('UPDATE saved_profiles SET name = ?, state = ?, updated_at = NOW() WHERE github_id = ? AND public_id = ?');
            $st->execute([$name, $stateJson, $githubId, $id]);
            if ($st->rowCount() > 0) {
                return $id;
            }
        }
        $pid = bin2hex(random_bytes(8));
        $this->db->prepare('INSERT INTO saved_profiles (public_id, github_id, name, state, created_at, updated_at) VALUES (?, ?, ?, ?, NOW(), NOW())')
            ->execute([$pid, $githubId, $name, $stateJson]);
        return $pid;
    }

    public function delete(int $githubId, string $id): bool
    {
        $st = $this->db->prepare('DELETE FROM saved_profiles WHERE github_id = ? AND public_id = ?');
        $st->execute([$githubId, $id]);
        return $st->rowCount() > 0;
    }

    public function count(int $githubId): int
    {
        $st = $this->db->prepare('SELECT COUNT(*) FROM saved_profiles WHERE github_id = ?');
        $st->execute([$githubId]);
        return (int) $st->fetchColumn();
    }
}
