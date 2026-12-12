<?php

declare(strict_types=1);

namespace Tests\Doubles;

use App\Repository\AttemptRepository;
use App\Repository\MessageRepository;
use App\Repository\UserRepository;
use App\Repository\WebhookRepository;

final class MemoryUserRepository implements UserRepository
{
    public function __construct(private readonly MemoryStore $store)
    {
    }

    public function create(string $username, string $usernameKey, string $passwordHash, string $theme, \DateTimeImmutable $now): ?int
    {
        foreach ($this->store->users as $u) {
            if ($u['username_key'] === $usernameKey) {
                return null; // unicité sans tenir compte de la casse
            }
        }
        $id = $this->store->nextId++;
        $date = $now->format('Y-m-d H:i:s');
        $this->store->users[$id] = [
            'id' => $id, 'username' => $username, 'username_key' => $usernameKey, 'password_hash' => $passwordHash,
            'theme' => $theme, 'auth_version' => 1, 'created_at' => $date, 'updated_at' => $date, 'last_seen_at' => $date,
        ];

        return $id;
    }

    public function findByKey(string $usernameKey): ?array
    {
        foreach ($this->store->users as $u) {
            if ($u['username_key'] === $usernameKey) {
                return $u;
            }
        }

        return null;
    }

    public function findById(int $id): ?array
    {
        return $this->store->users[$id] ?? null;
    }

    public function changePassword(int $id, string $passwordHash, \DateTimeImmutable $now): int
    {
        $this->store->users[$id]['password_hash'] = $passwordHash;
        $this->store->users[$id]['updated_at'] = $now->format('Y-m-d H:i:s');

        return ++$this->store->users[$id]['auth_version'];
    }

    public function rehash(int $id, string $passwordHash): void
    {
        $this->store->users[$id]['password_hash'] = $passwordHash;
    }

    public function setTheme(int $id, string $theme, \DateTimeImmutable $now): void
    {
        $this->store->users[$id]['theme'] = $theme;
    }

    public function touchLastSeen(int $id, \DateTimeImmutable $now): void
    {
        $this->store->users[$id]['last_seen_at'] = $now->format('Y-m-d H:i:s');
    }

    public function delete(int $id): bool
    {
        if (!isset($this->store->users[$id])) {
            return false;
        }
        unset($this->store->users[$id]);
        $this->store->webhooks = array_values(array_filter($this->store->webhooks, static fn (array $w): bool => $w['user_id'] !== $id));
        $this->store->messages = array_values(array_filter($this->store->messages, static fn (array $m): bool => $m['user_id'] !== $id));

        return true;
    }
}

final class MemoryAttemptRepository implements AttemptRepository
{
    public function __construct(private readonly MemoryStore $store)
    {
    }

    public function addLoginFailure(string $usernameKey, string $ipHash, \DateTimeImmutable $now): void
    {
        $this->store->login[] = ['key' => $usernameKey, 'ip' => $ipHash, 'at' => $now];
    }

    public function loginFailuresByUser(string $usernameKey, \DateTimeImmutable $since): array
    {
        return array_values(array_map(
            static fn (array $a): \DateTimeImmutable => $a['at'],
            array_filter($this->store->login, static fn (array $a): bool => $a['key'] === $usernameKey && $a['at'] >= $since),
        ));
    }

    public function loginFailuresByIp(string $ipHash, \DateTimeImmutable $since): array
    {
        return array_values(array_map(
            static fn (array $a): \DateTimeImmutable => $a['at'],
            array_filter($this->store->login, static fn (array $a): bool => $a['ip'] === $ipHash && $a['at'] >= $since),
        ));
    }

    public function deleteLoginFor(string $usernameKey): void
    {
        $this->store->login = array_values(array_filter($this->store->login, static fn (array $a): bool => $a['key'] !== $usernameKey));
    }

    public function purgeLogin(\DateTimeImmutable $before): void
    {
        $this->store->login = array_values(array_filter($this->store->login, static fn (array $a): bool => $a['at'] >= $before));
    }

    public function addSignup(string $ipHash, \DateTimeImmutable $now): void
    {
        $this->store->signup[] = ['ip' => $ipHash, 'at' => $now];
    }

    public function signupTimes(string $ipHash, \DateTimeImmutable $since): array
    {
        return array_values(array_map(
            static fn (array $a): \DateTimeImmutable => $a['at'],
            array_filter($this->store->signup, static fn (array $a): bool => $a['ip'] === $ipHash && $a['at'] >= $since),
        ));
    }

    public function purgeSignup(\DateTimeImmutable $before): void
    {
        $this->store->signup = array_values(array_filter($this->store->signup, static fn (array $a): bool => $a['at'] >= $before));
    }
}

final class MemoryWebhookRepository implements WebhookRepository
{
    public function __construct(private readonly MemoryStore $store)
    {
    }

    public function count(int $userId): int
    {
        return count(array_filter($this->store->webhooks, static fn (array $w): bool => $w['user_id'] === $userId));
    }

    public function allForExport(int $userId): array
    {
        return array_values(array_filter($this->store->webhooks, static fn (array $w): bool => $w['user_id'] === $userId));
    }
}

final class MemoryMessageRepository implements MessageRepository
{
    public function __construct(private readonly MemoryStore $store)
    {
    }

    public function count(int $userId): int
    {
        return count(array_filter($this->store->messages, static fn (array $m): bool => $m['user_id'] === $userId));
    }

    public function allForExport(int $userId): array
    {
        return array_values(array_filter($this->store->messages, static fn (array $m): bool => $m['user_id'] === $userId));
    }
}
