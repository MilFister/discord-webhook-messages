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

    public function lockOwner(int $userId): void
    {
        $stmt = $this->pdo->prepare('SELECT id FROM users WHERE id = :u FOR UPDATE');
        $stmt->execute(['u' => $userId]);
    }

    public function list(int $userId): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, name, embed_count, size_bytes, created_at, updated_at FROM messages WHERE user_id = :u ORDER BY updated_at DESC, id DESC'
        );
        $stmt->execute(['u' => $userId]);

        return array_map(static fn (array $r): array => self::cast($r), $stmt->fetchAll());
    }

    public function find(int $userId, int $id): ?array
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, name, content, embed_count, size_bytes, created_at, updated_at FROM messages WHERE id = :i AND user_id = :u'
        );
        $stmt->execute(['i' => $id, 'u' => $userId]);
        $row = $stmt->fetch();

        return $row === false ? null : self::cast($row);
    }

    public function create(int $userId, string $name, string $contentJson, int $embedCount, \DateTimeImmutable $now): int
    {
        $stmt = $this->pdo->prepare(
            'INSERT INTO messages (user_id, name, content, format_version, size_bytes, embed_count, created_at, updated_at)
             VALUES (:u, :n, :c, 3, :s, :e, :d, :d2)'
        );
        $date = PdoDates::format($now);
        $stmt->execute(['u' => $userId, 'n' => $name, 'c' => $contentJson, 's' => strlen($contentJson), 'e' => $embedCount, 'd' => $date, 'd2' => $date]);

        return (int) $this->pdo->lastInsertId();
    }

    public function update(int $userId, int $id, ?string $name, string $contentJson, int $embedCount, \DateTimeImmutable $now): bool
    {
        if (!$this->lockRow($userId, $id)) {
            return false;
        }
        $stmt = $this->pdo->prepare(
            'UPDATE messages SET name = COALESCE(:n, name), content = :c, size_bytes = :s, embed_count = :e, updated_at = :d WHERE id = :i AND user_id = :u'
        );
        $stmt->execute(['n' => $name, 'c' => $contentJson, 's' => strlen($contentJson), 'e' => $embedCount, 'd' => PdoDates::format($now), 'i' => $id, 'u' => $userId]);

        return true;
    }

    public function rename(int $userId, int $id, string $name, \DateTimeImmutable $now): bool
    {
        if (!$this->lockRow($userId, $id)) {
            return false;
        }
        $stmt = $this->pdo->prepare('UPDATE messages SET name = :n, updated_at = :d WHERE id = :i AND user_id = :u');
        $stmt->execute(['n' => $name, 'd' => PdoDates::format($now), 'i' => $id, 'u' => $userId]);

        return true;
    }

    public function delete(int $userId, int $id): bool
    {
        $stmt = $this->pdo->prepare('DELETE FROM messages WHERE id = :i AND user_id = :u');
        $stmt->execute(['i' => $id, 'u' => $userId]);

        return $stmt->rowCount() > 0;
    }

    public function allForExport(int $userId): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT name, content, created_at, updated_at FROM messages WHERE user_id = :u ORDER BY updated_at DESC, id DESC'
        );
        $stmt->execute(['u' => $userId]);

        return $stmt->fetchAll();
    }

    /** Existence sous verrou (jamais de 404 déduit de rowCount, § 17.8.1). */
    private function lockRow(int $userId, int $id): bool
    {
        $stmt = $this->pdo->prepare('SELECT id FROM messages WHERE id = :i AND user_id = :u FOR UPDATE');
        $stmt->execute(['i' => $id, 'u' => $userId]);

        return $stmt->fetchColumn() !== false;
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private static function cast(array $row): array
    {
        foreach (['id', 'embed_count', 'size_bytes'] as $key) {
            $row[$key] = (int) $row[$key];
        }

        return $row;
    }
}
