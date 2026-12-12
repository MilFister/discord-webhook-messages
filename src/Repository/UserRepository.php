<?php

declare(strict_types=1);

namespace App\Repository;

/**
 * Comptes. Un utilisateur est un tableau : id (int), username, username_key, password_hash, theme,
 * auth_version (int), created_at, updated_at, last_seen_at (« Y-m-d H:i:s », UTC).
 *
 * @phpstan-type User array{id: int, username: string, username_key: string, password_hash: string, theme: string, auth_version: int, created_at: string, updated_at: string, last_seen_at: string}
 */
interface UserRepository
{
    /** @return int|null id créé, ou null si l'identifiant (sans tenir compte de la casse) est déjà pris */
    public function create(string $username, string $usernameKey, string $passwordHash, string $theme, \DateTimeImmutable $now): ?int;

    /** @return array<string, mixed>|null */
    public function findByKey(string $usernameKey): ?array;

    /** @return array<string, mixed>|null */
    public function findById(int $id): ?array;

    /** Change le hash et incrémente auth_version ; renvoie la nouvelle version. */
    public function changePassword(int $id, string $passwordHash, \DateTimeImmutable $now): int;

    /** Remplace le hash sans toucher à auth_version (rehachage à la connexion). */
    public function rehash(int $id, string $passwordHash): void;

    public function setTheme(int $id, string $theme, \DateTimeImmutable $now): void;

    public function touchLastSeen(int $id, \DateTimeImmutable $now): void;

    /** Supprime le compte ; la cascade efface webhooks, messages… Renvoie false s'il n'existait pas. */
    public function delete(int $id): bool;

    /**
     * Supprime les comptes dont last_seen_at est strictement plus ancien que $cutoff (la cascade efface leurs données).
     *
     * @return int nombre de comptes supprimés
     */
    public function deleteInactiveBefore(\DateTimeImmutable $cutoff): int;
}
