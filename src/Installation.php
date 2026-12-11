<?php

declare(strict_types=1);

namespace App;

use PDO;
use PDOException;

/**
 * État d'installation et table settings (docs/architecture.md, § 7 et 8.4).
 *
 * Installé = storage/install.lock existe OU settings.installed_at existe.
 */
final class Installation
{
    public function __construct(private readonly Config $config)
    {
    }

    public function isInstalled(?PDO $pdo = null): bool
    {
        if (is_file($this->config->lockFile())) {
            return true;
        }
        if ($pdo === null) {
            return false;
        }
        try {
            return self::getSetting($pdo, 'installed_at') !== null;
        } catch (PDOException) {
            return false; // table absente : pas installé
        }
    }

    public static function getSetting(PDO $pdo, string $name): ?string
    {
        $stmt = $pdo->prepare('SELECT value FROM settings WHERE name = :name');
        $stmt->execute(['name' => $name]);
        $value = $stmt->fetchColumn();

        return $value === false ? null : (string) $value;
    }

    public static function setSetting(PDO $pdo, string $name, string $value): void
    {
        $stmt = $pdo->prepare(
            'INSERT INTO settings (name, value, updated_at) VALUES (:name, :value, UTC_TIMESTAMP())
             ON DUPLICATE KEY UPDATE value = VALUES(value), updated_at = UTC_TIMESTAMP()'
        );
        $stmt->execute(['name' => $name, 'value' => $value]);
    }
}
