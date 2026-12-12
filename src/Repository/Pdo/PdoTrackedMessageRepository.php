<?php

declare(strict_types=1);

namespace App\Repository\Pdo;

use App\Repository\TrackedMessageRepository;
use PDO;

final class PdoTrackedMessageRepository implements TrackedMessageRepository
{
    private const SELECT = 'SELECT t.id, t.name, t.discord_message_id, t.discord_thread_id, t.last_checked_at, t.created_at, t.updated_at,
               w.id AS webhook_id, w.name AS webhook_name, w.url_hint
        FROM tracked_messages t
        LEFT JOIN webhooks w ON w.id = t.webhook_id AND w.user_id = t.user_id';

    public function __construct(private readonly PDO $pdo)
    {
    }

    public function count(int $userId): int
    {
        $stmt = $this->pdo->prepare('SELECT COUNT(*) FROM tracked_messages WHERE user_id = :u');
        $stmt->execute(['u' => $userId]);

        return (int) $stmt->fetchColumn();
    }

    public function list(int $userId): array
    {
        $stmt = $this->pdo->prepare(self::SELECT . ' WHERE t.user_id = :u ORDER BY t.name, t.id');
        $stmt->execute(['u' => $userId]);

        return array_map(self::cast(...), $stmt->fetchAll());
    }

    public function find(int $userId, int $id): ?array
    {
        $stmt = $this->pdo->prepare(self::SELECT . ' WHERE t.user_id = :u AND t.id = :i');
        $stmt->execute(['u' => $userId, 'i' => $id]);
        $row = $stmt->fetch();

        return $row === false ? null : self::cast($row);
    }

    public function findByMessageId(int $userId, string $messageId): ?array
    {
        $stmt = $this->pdo->prepare('SELECT id, name FROM tracked_messages WHERE user_id = :u AND discord_message_id = :m');
        $stmt->execute(['u' => $userId, 'm' => $messageId]);
        $row = $stmt->fetch();

        return $row === false ? null : ['id' => (int) $row['id'], 'name' => $row['name']];
    }

    public function create(int $userId, ?int $webhookId, string $name, string $messageId, ?string $threadId, ?\DateTimeImmutable $checkedAt, \DateTimeImmutable $now): int
    {
        $stmt = $this->pdo->prepare(
            'INSERT INTO tracked_messages (user_id, webhook_id, name, discord_message_id, discord_thread_id, last_checked_at, created_at, updated_at)
             VALUES (:u, :w, :n, :m, :t, :c, :d, :d2)'
        );
        $date = PdoDates::format($now);
        $stmt->bindValue(':u', $userId, PDO::PARAM_INT);
        $stmt->bindValue(':w', $webhookId, $webhookId === null ? PDO::PARAM_NULL : PDO::PARAM_INT);
        $stmt->bindValue(':n', $name);
        $stmt->bindValue(':m', $messageId);
        $stmt->bindValue(':t', $threadId, $threadId === null ? PDO::PARAM_NULL : PDO::PARAM_STR);
        $stmt->bindValue(':c', $checkedAt === null ? null : PdoDates::format($checkedAt), $checkedAt === null ? PDO::PARAM_NULL : PDO::PARAM_STR);
        $stmt->bindValue(':d', $date);
        $stmt->bindValue(':d2', $date);
        $stmt->execute();

        return (int) $this->pdo->lastInsertId();
    }

    public function rename(int $userId, int $id, string $name, \DateTimeImmutable $now): bool
    {
        if (!$this->lock($userId, $id)) {
            return false;
        }
        $update = $this->pdo->prepare('UPDATE tracked_messages SET name = :n, updated_at = :d WHERE id = :i AND user_id = :u');
        $update->execute(['n' => $name, 'd' => PdoDates::format($now), 'i' => $id, 'u' => $userId]);

        return true;
    }

    public function markChecked(int $userId, int $id, \DateTimeImmutable $now): bool
    {
        if (!$this->lock($userId, $id)) {
            return false;
        }
        $update = $this->pdo->prepare('UPDATE tracked_messages SET last_checked_at = :d WHERE id = :i AND user_id = :u');
        $update->execute(['d' => PdoDates::format($now), 'i' => $id, 'u' => $userId]);

        return true;
    }

    public function remove(int $userId, int $id): bool
    {
        $stmt = $this->pdo->prepare('DELETE FROM tracked_messages WHERE id = :i AND user_id = :u');
        $stmt->execute(['i' => $id, 'u' => $userId]);

        return $stmt->rowCount() > 0;
    }

    public function countByWebhook(int $userId, int $webhookId): int
    {
        $stmt = $this->pdo->prepare('SELECT COUNT(*) FROM tracked_messages WHERE user_id = :u AND webhook_id = :w');
        $stmt->execute(['u' => $userId, 'w' => $webhookId]);

        return (int) $stmt->fetchColumn();
    }

    public function revealRow(int $userId, int $id): ?array
    {
        $stmt = $this->pdo->prepare(
            'SELECT w.url_ciphertext, w.url_nonce, t.discord_message_id, t.discord_thread_id
             FROM tracked_messages t
             LEFT JOIN webhooks w ON w.id = t.webhook_id AND w.user_id = t.user_id
             WHERE t.user_id = :u AND t.id = :i'
        );
        $stmt->execute(['u' => $userId, 'i' => $id]);
        $row = $stmt->fetch();

        return $row === false ? null : $row;
    }

    public function allForExport(int $userId): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT t.name, w.name AS webhook_name, t.discord_message_id, t.discord_thread_id, t.last_checked_at, t.created_at, t.updated_at
             FROM tracked_messages t
             LEFT JOIN webhooks w ON w.id = t.webhook_id AND w.user_id = t.user_id
             WHERE t.user_id = :u ORDER BY t.name, t.id'
        );
        $stmt->execute(['u' => $userId]);

        return $stmt->fetchAll();
    }

    /** Pas de 404 déduit de rowCount() : un UPDATE sans changement renvoie 0 sous MariaDB (§ 17.8.1). */
    private function lock(int $userId, int $id): bool
    {
        $stmt = $this->pdo->prepare('SELECT id FROM tracked_messages WHERE id = :i AND user_id = :u FOR UPDATE');
        $stmt->execute(['i' => $id, 'u' => $userId]);

        return $stmt->fetchColumn() !== false;
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private static function cast(array $row): array
    {
        $row['id'] = (int) $row['id'];
        $row['webhook_id'] = $row['webhook_id'] === null ? null : (int) $row['webhook_id'];

        return $row;
    }
}
