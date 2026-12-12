<?php

declare(strict_types=1);

namespace App\Repository\Pdo;

use App\Repository\AttemptRepository;
use PDO;

final class PdoAttemptRepository implements AttemptRepository
{
    public function __construct(private readonly PDO $pdo)
    {
    }

    public function addLoginFailure(string $usernameKey, string $ipHash, \DateTimeImmutable $now): void
    {
        $stmt = $this->pdo->prepare('INSERT INTO login_attempts (username_key, ip_hash, attempted_at) VALUES (:k, :ip, :at)');
        $stmt->bindValue(':k', $usernameKey);
        $stmt->bindValue(':ip', $ipHash, PDO::PARAM_LOB);
        $stmt->bindValue(':at', PdoDates::format($now));
        $stmt->execute();
    }

    public function loginFailuresByUser(string $usernameKey, \DateTimeImmutable $since): array
    {
        return $this->times('SELECT attempted_at FROM login_attempts WHERE username_key = :v AND attempted_at >= :since', $usernameKey, $since, PDO::PARAM_STR);
    }

    public function loginFailuresByIp(string $ipHash, \DateTimeImmutable $since): array
    {
        return $this->times('SELECT attempted_at FROM login_attempts WHERE ip_hash = :v AND attempted_at >= :since', $ipHash, $since, PDO::PARAM_LOB);
    }

    public function deleteLoginFor(string $usernameKey): void
    {
        $stmt = $this->pdo->prepare('DELETE FROM login_attempts WHERE username_key = :k');
        $stmt->execute(['k' => $usernameKey]);
    }

    public function purgeLogin(\DateTimeImmutable $before): void
    {
        $stmt = $this->pdo->prepare('DELETE FROM login_attempts WHERE attempted_at < :before');
        $stmt->execute(['before' => PdoDates::format($before)]);
    }

    public function addSignup(string $ipHash, \DateTimeImmutable $now): void
    {
        $stmt = $this->pdo->prepare('INSERT INTO signup_attempts (ip_hash, attempted_at) VALUES (:ip, :at)');
        $stmt->bindValue(':ip', $ipHash, PDO::PARAM_LOB);
        $stmt->bindValue(':at', PdoDates::format($now));
        $stmt->execute();
    }

    public function signupTimes(string $ipHash, \DateTimeImmutable $since): array
    {
        return $this->times('SELECT attempted_at FROM signup_attempts WHERE ip_hash = :v AND attempted_at >= :since', $ipHash, $since, PDO::PARAM_LOB);
    }

    public function purgeSignup(\DateTimeImmutable $before): void
    {
        $stmt = $this->pdo->prepare('DELETE FROM signup_attempts WHERE attempted_at < :before');
        $stmt->execute(['before' => PdoDates::format($before)]);
    }

    /** @return list<\DateTimeImmutable> */
    private function times(string $sql, string $value, \DateTimeImmutable $since, int $type): array
    {
        $stmt = $this->pdo->prepare($sql);
        $stmt->bindValue(':v', $value, $type);
        $stmt->bindValue(':since', PdoDates::format($since));
        $stmt->execute();

        return array_map(static fn (string $d): \DateTimeImmutable => PdoDates::parse($d), $stmt->fetchAll(PDO::FETCH_COLUMN));
    }
}
