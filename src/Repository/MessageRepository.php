<?php

declare(strict_types=1);

namespace App\Repository;

/** Messages enregistrés : même règle que WebhookRepository (user_id d'abord, toujours). */
interface MessageRepository
{
    public function count(int $userId): int;

    /** @return list<array{name: string, content: string, created_at: string, updated_at: string}> content = JSON stocké */
    public function allForExport(int $userId): array;
}
