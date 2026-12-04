<?php
declare(strict_types=1);

namespace App\Repositories;

/** Storage for visitor counters. Implementations: MySQL and flat files. */
interface VisitorRepository
{
    /** Current total for a username (0 if unknown). */
    public function count(string $username): int;

    /** Increments and returns the new total. */
    public function increment(string $username): int;

    /** Records a visitor hash for today. Returns true if it was new (i.e. should count). */
    public function registerDailyVisitor(string $username, string $visitorHash, string $date): bool;

    /** Admin helper: set a counter to a specific value. */
    public function set(string $username, int $total): void;

    /** Admin helper: remove a counter entirely. */
    public function delete(string $username): bool;

    /**
     * Admin helper: counters ordered by views (desc), optionally filtered.
     * @return array{items: list<array{username: string, total: int, updated_at: string}>, total: int}
     */
    public function list(string $search = '', int $limit = 50, int $offset = 0): array;

    /** @return array{counters: int, views: int} */
    public function stats(): array;
}
