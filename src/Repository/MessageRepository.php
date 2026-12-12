<?php

declare(strict_types=1);

namespace App\Repository;

/** Messages enregistrés : même règle que WebhookRepository (user_id d'abord, toujours). */
interface MessageRepository
{
    public function count(int $userId): int;

    /** Verrouille la ligne du compte pour sérialiser ses écritures (quota). À appeler dans une transaction. */
    public function lockOwner(int $userId): void;

    /** @return list<array{id: int, name: string, embed_count: int, size_bytes: int, created_at: string, updated_at: string}> triés par updated_at décroissant, puis id décroissant */
    public function list(int $userId): array;

    /** @return array{id: int, name: string, content: string, embed_count: int, size_bytes: int, created_at: string, updated_at: string}|null */
    public function find(int $userId, int $id): ?array;

    public function create(int $userId, string $name, string $contentJson, int $embedCount, \DateTimeImmutable $now): int;

    /** @param string|null $name null = nom inchangé */
    public function update(int $userId, int $id, ?string $name, string $contentJson, int $embedCount, \DateTimeImmutable $now): bool;

    public function rename(int $userId, int $id, string $name, \DateTimeImmutable $now): bool;

    public function delete(int $userId, int $id): bool;

    /** @return list<array{name: string, content: string, created_at: string, updated_at: string}> content = JSON stocké */
    public function allForExport(int $userId): array;
}
