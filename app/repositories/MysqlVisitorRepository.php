<?php
declare(strict_types=1);

namespace App\Repositories;

use PDO;

/** MySQL/MariaDB counter storage. All queries use prepared statements. */
final class MysqlVisitorRepository implements VisitorRepository
{
    public function __construct(private PDO $db)
    {
    }

    public function count(string $username): int
    {
        $st = $this->db->prepare('SELECT total_views FROM visitor_counters WHERE username = ?');
        $st->execute([strtolower($username)]);
        return (int) ($st->fetchColumn() ?: 0);
    }

    public function increment(string $username): int
    {
        $u = strtolower($username);
        // Single atomic upsert; LAST_INSERT_ID(expr) returns the new value on this connection.
        $st = $this->db->prepare(
            'INSERT INTO visitor_counters (username, total_views, created_at, updated_at)
             VALUES (?, LAST_INSERT_ID(1), NOW(), NOW())
             ON DUPLICATE KEY UPDATE total_views = LAST_INSERT_ID(total_views + 1), updated_at = NOW()'
        );
        $st->execute([$u]);
        return (int) $this->db->lastInsertId();
    }

    public function registerDailyVisitor(string $username, string $visitorHash, string $date): bool
    {
        $st = $this->db->prepare(
            'INSERT IGNORE INTO visitor_events (username, visitor_hash, visit_date, created_at) VALUES (?, ?, ?, NOW())'
        );
        $st->execute([strtolower($username), $visitorHash, $date]);
        return $st->rowCount() === 1;
    }

    public function set(string $username, int $total): void
    {
        $st = $this->db->prepare(
            'INSERT INTO visitor_counters (username, total_views, created_at, updated_at) VALUES (?, ?, NOW(), NOW())
             ON DUPLICATE KEY UPDATE total_views = VALUES(total_views), updated_at = NOW()'
        );
        $st->execute([strtolower($username), max(0, $total)]);
    }

    public function delete(string $username): bool
    {
        $u = strtolower($username);
        $this->db->prepare('DELETE FROM visitor_events WHERE username = ?')->execute([$u]);
        $st = $this->db->prepare('DELETE FROM visitor_counters WHERE username = ?');
        $st->execute([$u]);
        return $st->rowCount() > 0;
    }

    public function list(string $search = '', int $limit = 50, int $offset = 0): array
    {
        $where = '';
        $params = [];
        if ($search !== '') {
            $where = 'WHERE username LIKE ?';
            $params[] = '%' . addcslashes(strtolower($search), '%_\\') . '%';
        }
        $count = $this->db->prepare("SELECT COUNT(*) FROM visitor_counters $where");
        $count->execute($params);
        $st = $this->db->prepare("SELECT username, total_views AS total, updated_at FROM visitor_counters $where ORDER BY total_views DESC, username LIMIT ? OFFSET ?");
        $i = 1;
        foreach ($params as $p) {
            $st->bindValue($i++, $p);
        }
        $st->bindValue($i++, max(1, min(200, $limit)), \PDO::PARAM_INT);
        $st->bindValue($i, max(0, $offset), \PDO::PARAM_INT);
        $st->execute();
        $items = array_map(static fn ($r) => ['username' => (string) $r['username'], 'total' => (int) $r['total'], 'updated_at' => (string) $r['updated_at']], $st->fetchAll());
        return ['items' => $items, 'total' => (int) $count->fetchColumn()];
    }

    public function stats(): array
    {
        $r = $this->db->query('SELECT COUNT(*) AS c, COALESCE(SUM(total_views), 0) AS v FROM visitor_counters')->fetch();
        return ['counters' => (int) $r['c'], 'views' => (int) $r['v']];
    }

    /** Deletes dedup rows older than $days so visitor hashes are not retained. */
    public function purgeEvents(int $days = 2): int
    {
        $st = $this->db->prepare('DELETE FROM visitor_events WHERE visit_date < (CURRENT_DATE - INTERVAL ? DAY)');
        $st->execute([$days]);
        return $st->rowCount();
    }
}
