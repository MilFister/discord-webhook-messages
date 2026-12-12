<?php

declare(strict_types=1);

namespace Tests\Doubles;

use App\Repository\AttemptRepository;
use App\Repository\MessageRepository;
use App\Repository\TrackedMessageRepository;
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
        $this->store->tracked = array_values(array_filter($this->store->tracked, static fn (array $t): bool => $t['user_id'] !== $id));

        return true;
    }

    public function deleteInactiveBefore(\DateTimeImmutable $cutoff): int
    {
        $count = 0;
        foreach ($this->store->users as $id => $u) {
            if ($u['last_seen_at'] < $cutoff->format('Y-m-d H:i:s')) {
                $this->delete($id);
                $count++;
            }
        }

        return $count;
    }
}

final class MemorySettingsRepository implements \App\Repository\SettingsRepository
{
    public function __construct(private readonly MemoryStore $store)
    {
    }

    public function claim(string $name, \DateTimeImmutable $now, int $seconds): bool
    {
        $last = $this->store->settings[$name] ?? null;
        if ($last !== null && $last > $now->modify('-' . $seconds . ' seconds')->format('Y-m-d H:i:s')) {
            return false;
        }
        $this->store->settings[$name] = $now->format('Y-m-d H:i:s');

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
        return count($this->mine($userId));
    }

    public function lockOwner(int $userId): void
    {
    }

    public function list(int $userId): array
    {
        $rows = $this->mine($userId);
        usort($rows, static fn (array $a, array $b): int => strcasecmp($a['name'], $b['name']) ?: $a['id'] <=> $b['id']);

        return array_map(static fn (array $r): array => array_intersect_key($r, array_flip(['id', 'name', 'url_hint', 'created_at', 'updated_at'])), $rows);
    }

    public function find(int $userId, int $id): ?array
    {
        foreach ($this->mine($userId) as $row) {
            if ($row['id'] === $id) {
                return $row;
            }
        }

        return null;
    }

    public function findByLookup(int $userId, string $lookup): ?array
    {
        foreach ($this->mine($userId) as $row) {
            if ($row['url_lookup'] === $lookup) {
                return ['id' => $row['id'], 'name' => $row['name']];
            }
        }

        return null;
    }

    public function create(int $userId, string $name, array $encrypted, \DateTimeImmutable $now): int
    {
        if ($this->findByLookup($userId, $encrypted['lookup']) !== null) {
            throw new \RuntimeException('UNIQUE (user_id, url_lookup)');
        }
        $id = $this->store->nextId++;
        $date = $now->format('Y-m-d H:i:s');
        $this->store->webhooks[] = [
            'id' => $id, 'user_id' => $userId, 'name' => $name, 'url_ciphertext' => $encrypted['ciphertext'],
            'url_nonce' => $encrypted['nonce'], 'url_lookup' => $encrypted['lookup'], 'url_hint' => $encrypted['hint'],
            'created_at' => $date, 'updated_at' => $date,
        ];

        return $id;
    }

    public function rename(int $userId, int $id, string $name, \DateTimeImmutable $now): bool
    {
        foreach ($this->store->webhooks as $i => $row) {
            if ($row['user_id'] === $userId && $row['id'] === $id) {
                $this->store->webhooks[$i]['name'] = $name;
                $this->store->webhooks[$i]['updated_at'] = $now->format('Y-m-d H:i:s');

                return true;
            }
        }

        return false;
    }

    public function delete(int $userId, int $id): bool
    {
        $before = count($this->store->webhooks);
        $this->store->webhooks = array_values(array_filter(
            $this->store->webhooks,
            static fn (array $w): bool => !($w['user_id'] === $userId && $w['id'] === $id),
        ));

        $deleted = count($this->store->webhooks) < $before;
        if ($deleted) {
            foreach ($this->store->tracked as $i => $t) {
                if ($t['webhook_id'] === $id) {
                    $this->store->tracked[$i]['webhook_id'] = null; // ON DELETE SET NULL
                }
            }
        }

        return $deleted;
    }

    public function allForExport(int $userId): array
    {
        return $this->mine($userId);
    }

    /** @return list<array<string, mixed>> */
    private function mine(int $userId): array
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
        return count($this->mine($userId));
    }

    public function lockOwner(int $userId): void
    {
    }

    public function list(int $userId): array
    {
        $rows = $this->mine($userId);
        usort($rows, static fn (array $a, array $b): int => [$b['updated_at'], $b['id']] <=> [$a['updated_at'], $a['id']]);

        return array_map(static fn (array $r): array => array_intersect_key($r, array_flip(['id', 'name', 'embed_count', 'size_bytes', 'created_at', 'updated_at'])), $rows);
    }

    public function find(int $userId, int $id): ?array
    {
        foreach ($this->mine($userId) as $row) {
            if ($row['id'] === $id) {
                return $row;
            }
        }

        return null;
    }

    public function create(int $userId, string $name, string $contentJson, int $embedCount, \DateTimeImmutable $now): int
    {
        $id = $this->store->nextId++;
        $date = $now->format('Y-m-d H:i:s');
        $this->store->messages[] = [
            'id' => $id, 'user_id' => $userId, 'name' => $name, 'content' => $contentJson, 'embed_count' => $embedCount,
            'size_bytes' => strlen($contentJson), 'created_at' => $date, 'updated_at' => $date,
        ];

        return $id;
    }

    public function update(int $userId, int $id, ?string $name, string $contentJson, int $embedCount, \DateTimeImmutable $now): bool
    {
        foreach ($this->store->messages as $i => $row) {
            if ($row['user_id'] === $userId && $row['id'] === $id) {
                $this->store->messages[$i]['name'] = $name ?? $row['name'];
                $this->store->messages[$i]['content'] = $contentJson;
                $this->store->messages[$i]['embed_count'] = $embedCount;
                $this->store->messages[$i]['size_bytes'] = strlen($contentJson);
                $this->store->messages[$i]['updated_at'] = $now->format('Y-m-d H:i:s');

                return true;
            }
        }

        return false;
    }

    public function rename(int $userId, int $id, string $name, \DateTimeImmutable $now): bool
    {
        foreach ($this->store->messages as $i => $row) {
            if ($row['user_id'] === $userId && $row['id'] === $id) {
                $this->store->messages[$i]['name'] = $name;
                $this->store->messages[$i]['updated_at'] = $now->format('Y-m-d H:i:s');

                return true;
            }
        }

        return false;
    }

    public function delete(int $userId, int $id): bool
    {
        $before = count($this->store->messages);
        $this->store->messages = array_values(array_filter(
            $this->store->messages,
            static fn (array $m): bool => !($m['user_id'] === $userId && $m['id'] === $id),
        ));

        return count($this->store->messages) < $before;
    }

    public function allForExport(int $userId): array
    {
        return $this->mine($userId);
    }

    /** @return list<array<string, mixed>> */
    private function mine(int $userId): array
    {
        return array_values(array_filter($this->store->messages, static fn (array $m): bool => $m['user_id'] === $userId));
    }
}

final class MemoryTrackedMessageRepository implements TrackedMessageRepository
{
    public function __construct(private readonly MemoryStore $store)
    {
    }

    public function count(int $userId): int
    {
        return count($this->mine($userId));
    }

    public function list(int $userId): array
    {
        $rows = $this->mine($userId);
        usort($rows, static fn (array $a, array $b): int => strcasecmp($a['name'], $b['name']) ?: $a['id'] <=> $b['id']);

        return array_map($this->join(...), $rows);
    }

    public function find(int $userId, int $id): ?array
    {
        foreach ($this->mine($userId) as $row) {
            if ($row['id'] === $id) {
                return $this->join($row);
            }
        }

        return null;
    }

    public function findByMessageId(int $userId, string $messageId): ?array
    {
        foreach ($this->mine($userId) as $row) {
            if ($row['discord_message_id'] === $messageId) {
                return ['id' => $row['id'], 'name' => $row['name']];
            }
        }

        return null;
    }

    public function create(int $userId, ?int $webhookId, string $name, string $messageId, ?string $threadId, ?\DateTimeImmutable $checkedAt, \DateTimeImmutable $now): int
    {
        if ($this->findByMessageId($userId, $messageId) !== null) {
            throw new \RuntimeException('UNIQUE (user_id, discord_message_id)');
        }
        $id = $this->store->nextId++;
        $date = $now->format('Y-m-d H:i:s');
        $this->store->tracked[] = [
            'id' => $id, 'user_id' => $userId, 'webhook_id' => $webhookId, 'name' => $name,
            'discord_message_id' => $messageId, 'discord_thread_id' => $threadId,
            'last_checked_at' => $checkedAt?->format('Y-m-d H:i:s'), 'created_at' => $date, 'updated_at' => $date,
        ];

        return $id;
    }

    public function rename(int $userId, int $id, string $name, \DateTimeImmutable $now): bool
    {
        foreach ($this->store->tracked as $i => $row) {
            if ($row['user_id'] === $userId && $row['id'] === $id) {
                $this->store->tracked[$i]['name'] = $name;
                $this->store->tracked[$i]['updated_at'] = $now->format('Y-m-d H:i:s');

                return true;
            }
        }

        return false;
    }

    public function markChecked(int $userId, int $id, \DateTimeImmutable $now): bool
    {
        foreach ($this->store->tracked as $i => $row) {
            if ($row['user_id'] === $userId && $row['id'] === $id) {
                $this->store->tracked[$i]['last_checked_at'] = $now->format('Y-m-d H:i:s');

                return true;
            }
        }

        return false;
    }

    public function remove(int $userId, int $id): bool
    {
        $before = count($this->store->tracked);
        $this->store->tracked = array_values(array_filter(
            $this->store->tracked,
            static fn (array $t): bool => !($t['user_id'] === $userId && $t['id'] === $id),
        ));

        return count($this->store->tracked) < $before;
    }

    public function countByWebhook(int $userId, int $webhookId): int
    {
        return count(array_filter($this->mine($userId), static fn (array $t): bool => $t['webhook_id'] === $webhookId));
    }

    public function revealRow(int $userId, int $id): ?array
    {
        foreach ($this->mine($userId) as $row) {
            if ($row['id'] === $id) {
                $w = $this->webhookOf($row);

                return [
                    'url_ciphertext' => $w['url_ciphertext'] ?? null, 'url_nonce' => $w['url_nonce'] ?? null,
                    'discord_message_id' => $row['discord_message_id'], 'discord_thread_id' => $row['discord_thread_id'],
                ];
            }
        }

        return null;
    }

    public function allForExport(int $userId): array
    {
        $rows = $this->mine($userId);
        usort($rows, static fn (array $a, array $b): int => strcasecmp($a['name'], $b['name']) ?: $a['id'] <=> $b['id']);

        return array_map(fn (array $r): array => [
            'name' => $r['name'], 'webhook_name' => $this->webhookOf($r)['name'] ?? null,
            'discord_message_id' => $r['discord_message_id'], 'discord_thread_id' => $r['discord_thread_id'],
            'last_checked_at' => $r['last_checked_at'], 'created_at' => $r['created_at'], 'updated_at' => $r['updated_at'],
        ], $rows);
    }

    /**
     * Jointure avec la règle « w.user_id = t.user_id » du § 18.3.4.
     *
     * @param array<string, mixed> $row
     * @return array<string, mixed>|null
     */
    private function webhookOf(array $row): ?array
    {
        foreach ($this->store->webhooks as $w) {
            if ($w['id'] === $row['webhook_id'] && $w['user_id'] === $row['user_id']) {
                return $w;
            }
        }

        return null;
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private function join(array $row): array
    {
        $w = $this->webhookOf($row);
        unset($row['user_id']);

        return ['webhook_id' => $w['id'] ?? null, 'webhook_name' => $w['name'] ?? null, 'url_hint' => $w['url_hint'] ?? null] + $row;
    }

    /** @return list<array<string, mixed>> */
    private function mine(int $userId): array
    {
        return array_values(array_filter($this->store->tracked, static fn (array $t): bool => $t['user_id'] === $userId));
    }
}
