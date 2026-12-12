<?php

declare(strict_types=1);

namespace App\Repository\Pdo;

use App\Repository\WebhookRepository;
use PDO;

final class PdoWebhookRepository implements WebhookRepository
{
    public function __construct(private readonly PDO $pdo)
    {
    }

    public function count(int $userId): int
    {
        $stmt = $this->pdo->prepare('SELECT COUNT(*) FROM webhooks WHERE user_id = :u');
        $stmt->execute(['u' => $userId]);

        return (int) $stmt->fetchColumn();
    }

    public function lockOwner(int $userId): void
    {
        $stmt = $this->pdo->prepare('SELECT id FROM users WHERE id = :u FOR UPDATE');
        $stmt->execute(['u' => $userId]);
    }

    public function list(int $userId): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, name, url_hint, created_at, updated_at FROM webhooks WHERE user_id = :u ORDER BY name, id'
        );
        $stmt->execute(['u' => $userId]);

        return array_map(static fn (array $r): array => ['id' => (int) $r['id']] + $r, $stmt->fetchAll());
    }

    public function find(int $userId, int $id): ?array
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, name, url_ciphertext, url_nonce, url_hint, created_at, updated_at FROM webhooks WHERE id = :i AND user_id = :u'
        );
        $stmt->execute(['i' => $id, 'u' => $userId]);
        $row = $stmt->fetch();

        return $row === false ? null : ['id' => (int) $row['id']] + $row;
    }

    public function findByLookup(int $userId, string $lookup): ?array
    {
        $stmt = $this->pdo->prepare('SELECT id, name FROM webhooks WHERE user_id = :u AND url_lookup = :l');
        $stmt->bindValue(':u', $userId, PDO::PARAM_INT);
        $stmt->bindValue(':l', $lookup, PDO::PARAM_LOB);
        $stmt->execute();
        $row = $stmt->fetch();

        return $row === false ? null : ['id' => (int) $row['id'], 'name' => $row['name']];
    }

    public function create(int $userId, string $name, array $encrypted, \DateTimeImmutable $now): int
    {
        $stmt = $this->pdo->prepare(
            'INSERT INTO webhooks (user_id, name, url_ciphertext, url_nonce, url_lookup, url_hint, created_at, updated_at)
             VALUES (:u, :n, :c, :nc, :l, :h, :d, :d2)'
        );
        $date = PdoDates::format($now);
        $stmt->bindValue(':u', $userId, PDO::PARAM_INT);
        $stmt->bindValue(':n', $name);
        $stmt->bindValue(':c', $encrypted['ciphertext'], PDO::PARAM_LOB);
        $stmt->bindValue(':nc', $encrypted['nonce'], PDO::PARAM_LOB);
        $stmt->bindValue(':l', $encrypted['lookup'], PDO::PARAM_LOB);
        $stmt->bindValue(':h', $encrypted['hint']);
        $stmt->bindValue(':d', $date);
        $stmt->bindValue(':d2', $date);
        $stmt->execute();

        return (int) $this->pdo->lastInsertId();
    }

    public function rename(int $userId, int $id, string $name, \DateTimeImmutable $now): bool
    {
        // Jamais de 404 déduit de rowCount() : un UPDATE sans changement renvoie 0 sous MariaDB (§ 17.8.1).
        $stmt = $this->pdo->prepare('SELECT id FROM webhooks WHERE id = :i AND user_id = :u FOR UPDATE');
        $stmt->execute(['i' => $id, 'u' => $userId]);
        if ($stmt->fetchColumn() === false) {
            return false;
        }
        $update = $this->pdo->prepare('UPDATE webhooks SET name = :n, updated_at = :d WHERE id = :i AND user_id = :u');
        $update->execute(['n' => $name, 'd' => PdoDates::format($now), 'i' => $id, 'u' => $userId]);

        return true;
    }

    public function delete(int $userId, int $id): bool
    {
        $stmt = $this->pdo->prepare('DELETE FROM webhooks WHERE id = :i AND user_id = :u');
        $stmt->execute(['i' => $id, 'u' => $userId]);

        return $stmt->rowCount() > 0;
    }

    public function allForExport(int $userId): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT name, url_ciphertext, url_nonce, created_at, updated_at FROM webhooks WHERE user_id = :u ORDER BY name, id'
        );
        $stmt->execute(['u' => $userId]);

        return $stmt->fetchAll();
    }
}
