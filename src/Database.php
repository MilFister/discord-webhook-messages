<?php

declare(strict_types=1);

namespace App;

use PDO;
use PDOException;

/**
 * Connexion PDO MySQL/MariaDB paresseuse (docs/architecture.md, § 6.5).
 *
 * Les identifiants ne sortent jamais : l'exception levée est une DatabaseException
 * générique, sans « previous » (sa trace pourrait contenir le mot de passe), et le
 * message du journal est expurgé.
 */
final class Database
{
    private ?PDO $pdo = null;

    public function __construct(private readonly Config $config)
    {
    }

    public function isConfigured(): bool
    {
        return $this->config->isDatabaseConfigured();
    }

    /** @throws DatabaseException */
    public function pdo(): PDO
    {
        if ($this->pdo !== null) {
            return $this->pdo;
        }
        $db = $this->config->database();
        if ($db === null) {
            throw new DatabaseException('La base de données n\'est pas configurée.');
        }

        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $db['host'], $db['port'], $db['name']);
        try {
            $pdo = new PDO($dsn, $db['user'], $db['password'], [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::ATTR_TIMEOUT => 5,
            ]);
            $pdo->exec("SET time_zone = '+00:00'");
        } catch (PDOException $e) {
            error_log('Connexion à la base impossible : ' . self::redact($e->getMessage(), $db));
            throw new DatabaseException('Connexion à la base de données impossible.');
        }

        return $this->pdo = $pdo;
    }

    /**
     * Remplace tout identifiant présent dans un texte par « *** ».
     *
     * @param array{host: string, port: int, name: string, user: string, password: string} $db
     */
    public static function redact(string $text, array $db): string
    {
        $secrets = array_filter([$db['password'], $db['user'], $db['name'], $db['host']], static fn (string $s): bool => $s !== '');
        usort($secrets, static fn (string $a, string $b): int => strlen($b) <=> strlen($a));

        return $secrets === [] ? $text : str_replace($secrets, '***', $text);
    }
}
