<?php

declare(strict_types=1);

namespace App\Repository\Pdo;

use App\Repository\MessageRepository;
use PDO;

final class PdoMessageRepository implements MessageRepository
{
    public function __construct(private readonly PDO $pdo)
    {
    }

    public function count(int $userId): int
    {
        $stmt = $this->pdo->prepare('SELECT COUNT(*) FROM messages WHERE user_id = :u');
        $stmt->execute(['u' => $userId]);

        return (int) $stmt->fetchColumn();
    }

    public function allForExport(int $userId): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT name, content, created_at, updated_at FROM messages WHERE user_id = :u ORDER BY updated_at DESC, id DESC'
        );
        $stmt->execute(['u' => $userId]);

        return $stmt->fetchAll();
    }
}
