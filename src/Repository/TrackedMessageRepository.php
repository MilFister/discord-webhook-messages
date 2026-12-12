<?php

declare(strict_types=1);

namespace App\Repository;

/**
 * Messages suivis (§ 18.4) : une référence (nom, webhook, identifiants Discord), jamais le contenu.
 * L'id de l'utilisateur est toujours le premier paramètre : aucune méthode « par id seul ».
 * Le serveur ne parle pas à Discord : aucune méthode d'envoi ici.
 */
interface TrackedMessageRepository
{
    public function count(int $userId): int;

    /**
     * @return list<array{id: int, name: string, discord_message_id: string, discord_thread_id: ?string, last_checked_at: ?string, created_at: string, updated_at: string, webhook_id: ?int, webhook_name: ?string, url_hint: ?string}> triés par nom, puis id
     */
    public function list(int $userId): array;

    /** @return array{id: int, name: string, discord_message_id: string, discord_thread_id: ?string, last_checked_at: ?string, created_at: string, updated_at: string, webhook_id: ?int, webhook_name: ?string, url_hint: ?string}|null */
    public function find(int $userId, int $id): ?array;

    /** @return array{id: int, name: string}|null */
    public function findByMessageId(int $userId, string $messageId): ?array;

    public function create(int $userId, ?int $webhookId, string $name, string $messageId, ?string $threadId, ?\DateTimeImmutable $checkedAt, \DateTimeImmutable $now): int;

    public function rename(int $userId, int $id, string $name, \DateTimeImmutable $now): bool;

    /** Met à jour last_checked_at seulement (updated_at ne change pas). */
    public function markChecked(int $userId, int $id, \DateTimeImmutable $now): bool;

    public function remove(int $userId, int $id): bool;

    public function countByWebhook(int $userId, int $webhookId): int;

    /** @return array{url_ciphertext: ?string, url_nonce: ?string, discord_message_id: string, discord_thread_id: ?string}|null null si le suivi est absent ; chiffré et nonce à null si le webhook a été supprimé */
    public function revealRow(int $userId, int $id): ?array;

    /** @return list<array{name: string, webhook_name: ?string, discord_message_id: string, discord_thread_id: ?string, last_checked_at: ?string, created_at: string, updated_at: string}> */
    public function allForExport(int $userId): array;
}
