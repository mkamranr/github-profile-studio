<?php
declare(strict_types=1);

namespace App\Repositories;

/**
 * Cloud-saved editor profiles, keyed by GitHub user id.
 * Each profile: { id (public 16-char id), name, state (JSON string), created_at, updated_at }.
 */
interface ProfileRepository
{
    /** @return list<array{id: string, name: string, updated_at: string, bytes: int}> newest first */
    public function list(int $githubId): array;

    /** @return array{id: string, name: string, state: string, updated_at: string}|null */
    public function get(int $githubId, string $id): ?array;

    /** Creates or updates (when $id matches an existing profile). Returns the profile id. */
    public function save(int $githubId, ?string $id, string $name, string $stateJson): string;

    public function delete(int $githubId, string $id): bool;

    public function count(int $githubId): int;
}
