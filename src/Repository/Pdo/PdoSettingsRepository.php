<?php

declare(strict_types=1);

namespace App\Repository\Pdo;

use App\Repository\SettingsRepository;
use PDO;

final class PdoSettingsRepository implements SettingsRepository
{
    public function __construct(private readonly PDO $pdo)
    {
    }

    public function claim(string $name, \DateTimeImmutable $now, int $seconds): bool
    {
        $date = PdoDates::format($now);
        $threshold = PdoDates::format($now->modify('-' . $seconds . ' seconds'));
        // Mise à jour conditionnelle : une seule requête gagne, même si deux arrivent ensemble.
        $stmt = $this->pdo->prepare('UPDATE settings SET value = :now WHERE name = :name AND value <= :threshold');
        $stmt->execute(['now' => $date, 'name' => $name, 'threshold' => $threshold]);
        if ($stmt->rowCount() > 0) {
            return true;
        }
        // Première fois : la ligne n'existe pas encore (INSERT IGNORE : l'autre requête a pu la créer).
        $stmt = $this->pdo->prepare('INSERT IGNORE INTO settings (name, value, updated_at) VALUES (:name, :now, UTC_TIMESTAMP())');
        $stmt->execute(['name' => $name, 'now' => $date]);

        return $stmt->rowCount() > 0;
    }
}
