<?php
declare(strict_types=1);

namespace App\Services;

use App\Config;
use App\Helpers\Security;
use App\Repositories\FileVisitorRepository;
use App\Repositories\MysqlVisitorRepository;
use App\Repositories\VisitorRepository;

/** Applies the configured counting policy on top of a storage driver. */
final class VisitorService
{
    private ?VisitorRepository $repo = null;

    public function driver(): string
    {
        return (string) Config::get('visitor.driver', 'file');
    }

    public function enabled(): bool
    {
        return $this->driver() !== 'disabled';
    }

    public function repository(): VisitorRepository
    {
        if ($this->repo) {
            return $this->repo;
        }
        return $this->repo = match ($this->driver()) {
            'mysql' => new MysqlVisitorRepository(Database::connection()),
            default => new FileVisitorRepository((string) Config::get('paths.counters')),
        };
    }

    /** Records a view (subject to policy) and returns the current total. */
    public function hit(string $username, bool $allowIncrement = true): int
    {
        $repo = $this->repository();
        if (!$allowIncrement) {
            return $repo->count($username);
        }
        if (Config::get('visitor.count_policy') === 'daily_unique') {
            $hash = Security::clientHash('visit|' . strtolower($username) . '|' . date('Y-m-d'));
            if (!$repo->registerDailyVisitor($username, $hash, date('Y-m-d'))) {
                return $repo->count($username);
            }
        }
        return $repo->increment($username);
    }

    public function peek(string $username): int
    {
        return $this->repository()->count($username);
    }
}
