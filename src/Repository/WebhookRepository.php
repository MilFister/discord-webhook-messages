<?php

declare(strict_types=1);

namespace App\Repository;

/**
 * Webhooks enregistrés. Chaque méthode reçoit l'id de l'utilisateur en premier : aucune méthode « par id seul ».
 * Un lien n'est jamais ici en clair : seulement chiffré (url_ciphertext, url_nonce), son empreinte et ses 4 derniers caractères.
 */
interface WebhookRepository
{
    public function count(int $userId): int;

    /** Verrouille la ligne du compte pour sérialiser ses écritures (quota). À appeler dans une transaction. */
    public function lockOwner(int $userId): void;

    /** @return list<array{id: int, name: string, url_hint: string, created_at: string, updated_at: string}> triés par nom, puis id */
    public function list(int $userId): array;

    /** @return array{id: int, name: string, url_ciphertext: string, url_nonce: string, url_hint: string, created_at: string, updated_at: string}|null */
    public function find(int $userId, int $id): ?array;

    /** @return array{id: int, name: string}|null webhook déjà enregistré pour ce lien (empreinte) */
    public function findByLookup(int $userId, string $lookup): ?array;

    /** @param array{ciphertext: string, nonce: string, lookup: string, hint: string} $encrypted */
    public function create(int $userId, string $name, array $encrypted, \DateTimeImmutable $now): int;

    public function rename(int $userId, int $id, string $name, \DateTimeImmutable $now): bool;

    public function delete(int $userId, int $id): bool;

    /** @return list<array{name: string, url_ciphertext: string, url_nonce: string, created_at: string, updated_at: string}> */
    public function allForExport(int $userId): array;
}
