<?php

declare(strict_types=1);

namespace App\Repository\Pdo;

use App\Repository\UserRepository;
use PDO;
use PDOException;

/** Requêtes toujours préparées ; dates écrites en UTC par le code (§ 17.1.1). */
final class PdoUserRepository implements UserRepository
{
    private const COLUMNS = 'id, username, username_key, password_hash, theme, auth_version, created_at, updated_at, last_seen_at';

    public function __construct(private readonly PDO $pdo)
    {
    }

    public function create(string $username, string $usernameKey, string $passwordHash, string $theme, \DateTimeImmutable $now): ?int
    {
        $stmt = $this->pdo->prepare(
            'INSERT INTO users (username, username_key, password_hash, theme, auth_version, created_at, updated_at, last_seen_at)
             VALUES (:username, :key, :hash, :theme, 1, :now, :now2, :now3)'
        );
        $date = PdoDates::format($now);
        try {
            $stmt->execute(['username' => $username, 'key' => $usernameKey, 'hash' => $passwordHash, 'theme' => $theme, 'now' => $date, 'now2' => $date, 'now3' => $date]);
        } catch (PDOException $e) {
            if (($e->errorInfo[1] ?? 0) === 1062) {
                return null; // doublon sur username_key
            }
            throw $e;
        }

        return (int) $this->pdo->lastInsertId();
    }

    public function findByKey(string $usernameKey): ?array
    {
        $stmt = $this->pdo->prepare('SELECT ' . self::COLUMNS . ' FROM users WHERE username_key = :key');
        $stmt->execute(['key' => $usernameKey]);

        return self::row($stmt->fetch());
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->pdo->prepare('SELECT ' . self::COLUMNS . ' FROM users WHERE id = :id');
        $stmt->execute(['id' => $id]);

        return self::row($stmt->fetch());
    }

    public function changePassword(int $id, string $passwordHash, \DateTimeImmutable $now): int
    {
        $stmt = $this->pdo->prepare(
            'UPDATE users SET password_hash = :hash, auth_version = auth_version + 1, updated_at = :now WHERE id = :id'
        );
        $stmt->execute(['hash' => $passwordHash, 'now' => PdoDates::format($now), 'id' => $id]);
        $user = $this->findById($id);

        return $user === null ? 0 : (int) $user['auth_version'];
    }

    public function rehash(int $id, string $passwordHash): void
    {
        $stmt = $this->pdo->prepare('UPDATE users SET password_hash = :hash WHERE id = :id');
        $stmt->execute(['hash' => $passwordHash, 'id' => $id]);
    }

    public function setTheme(int $id, string $theme, \DateTimeImmutable $now): void
    {
        $stmt = $this->pdo->prepare('UPDATE users SET theme = :theme, updated_at = :now WHERE id = :id');
        $stmt->execute(['theme' => $theme, 'now' => PdoDates::format($now), 'id' => $id]);
    }

    public function touchLastSeen(int $id, \DateTimeImmutable $now): void
    {
        $stmt = $this->pdo->prepare('UPDATE users SET last_seen_at = :now WHERE id = :id');
        $stmt->execute(['now' => PdoDates::format($now), 'id' => $id]);
    }

    public function delete(int $id): bool
    {
        $stmt = $this->pdo->prepare('DELETE FROM users WHERE id = :id');
        $stmt->execute(['id' => $id]);

        return $stmt->rowCount() > 0; // la suppression peut se fier à rowCount() (§ 17.8.1)
    }

    public function deleteInactiveBefore(\DateTimeImmutable $cutoff): int
    {
        $stmt = $this->pdo->prepare('DELETE FROM users WHERE last_seen_at < :cutoff'); // index users_last_seen_at
        $stmt->execute(['cutoff' => PdoDates::format($cutoff)]);

        return $stmt->rowCount();
    }

    /** @return array<string, mixed>|null */
    private static function row(mixed $row): ?array
    {
        if (!is_array($row)) {
            return null;
        }
        $row['id'] = (int) $row['id'];
        $row['auth_version'] = (int) $row['auth_version'];

        return $row;
    }
}
