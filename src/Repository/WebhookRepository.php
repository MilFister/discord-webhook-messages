<?php

declare(strict_types=1);

namespace App\Repository;

/**
 * Webhooks enregistrés. Chaque méthode reçoit l'id de l'utilisateur en premier : aucune méthode « par id seul ».
 * Le lot courant n'en lit que le nécessaire (quota, export) ; la tâche des routes de webhooks complétera l'interface.
 */
interface WebhookRepository
{
    public function count(int $userId): int;

    /** @return list<array{name: string, url_ciphertext: string, url_nonce: string, created_at: string, updated_at: string}> */
    public function allForExport(int $userId): array;
}
