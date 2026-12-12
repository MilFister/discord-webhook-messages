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

    public function allForExport(int $userId): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT name, url_ciphertext, url_nonce, created_at, updated_at FROM webhooks WHERE user_id = :u ORDER BY name, id'
        );
        $stmt->execute(['u' => $userId]);

        return $stmt->fetchAll();
    }
}
