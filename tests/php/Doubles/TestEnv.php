<?php

declare(strict_types=1);

namespace Tests\Doubles;

use App\Auth\PasswordHasher;
use App\Config;
use App\Security\IpHasher;
use App\Security\WebhookCipher;
use App\Services;
use PDO;

/** Services + horloge + nettoyage, en mémoire ou sur MariaDB : les mêmes scénarios tournent sur les deux. */
final class TestEnv
{
    public const PASSWORD = 'un mot de passe solide';

    public ?FixedClock $clock = null;
    public Config $config;
    private ?PDO $pdo = null;
    public MemoryStore $store;
    /** @var list<string> */
    private array $keys = [];
    /** @var list<string> */
    private array $ips = [];

    private function __construct(public Services $services, public readonly string $label)
    {
        $this->config = Config::load(makeTempRoot());
    }

    public static function memory(bool $withKey = true): self
    {
        $store = new MemoryStore();
        $clock = new FixedClock();
        $cipher = $withKey ? WebhookCipher::fromBase64(base64_encode(random_bytes(32))) : null;
        $services = new Services(
            new MemoryUserRepository($store),
            new MemoryAttemptRepository($store),
            new MemoryWebhookRepository($store),
            new MemoryMessageRepository($store),
            new MemoryTrackedMessageRepository($store),
            $clock,
            $cipher,
            self::cheapHasher(),
            static fn (callable $work): mixed => $work(),
            null,
            new MemorySettingsRepository($store),
        );
        $env = new self($services, 'mémoire');
        $env->store = $store;
        $env->clock = $clock;

        return $env;
    }

    public static function pdo(PDO $pdo): self
    {
        $config = Config::load(makeTempRoot());
        $services = Services::fromPdo($pdo, $config, null, self::cheapHasher());
        if ($services->cipher === null) {
            $services = new Services(
                $services->users, $services->attempts, $services->webhooks, $services->messages, $services->trackedMessages, $services->clock,
                WebhookCipher::fromBase64(base64_encode(random_bytes(32))), $services->hasher, $services->transaction(), null, $services->settings,
            );
        }
        $env = new self($services, 'MariaDB');
        $env->pdo = $pdo;

        return $env;
    }

    public static function cheapHasher(): PasswordHasher
    {
        return new PasswordHasher(1024, 1);
    }

    public function client(): TestClient
    {
        $ip = '10.' . random_int(0, 255) . '.' . random_int(0, 255) . '.' . random_int(1, 254);
        $this->ips[] = $ip;

        return new TestClient($this->services, $this->config, $ip);
    }

    /** Identifiant unique, valide pour la règle. */
    public function username(): string
    {
        $name = 't-' . bin2hex(random_bytes(5));
        $this->keys[] = $name;

        return $name;
    }

    /** Inscrit un compte avec un client neuf et le renvoie, connecté. */
    public function account(?string $username = null): TestClient
    {
        $client = $this->client();
        $r = $client->post('compte-inscription', [
            'username' => $username ?? $this->username(), 'password' => self::PASSWORD, 'accept_terms' => true, 'honeypot' => '',
        ]);
        assertSame(201, $r->status, 'inscription de test');

        return $client;
    }

    public function userId(string $username): int
    {
        $user = $this->services->users->findByKey(strtolower($username));
        assertTrue($user !== null, 'utilisateur introuvable : ' . $username);

        return (int) $user['id'];
    }

    public function seedWebhook(int $userId, string $name, string $url): void
    {
        $e = $this->services->cipher?->encrypt($url) ?? throw new \LogicException('pas de clé');
        if ($this->pdo === null) {
            $this->store->webhooks[] = [
                'id' => $this->store->nextId++, 'user_id' => $userId, 'name' => $name, 'url_ciphertext' => $e['ciphertext'], 'url_nonce' => $e['nonce'],
                'url_lookup' => $e['lookup'], 'url_hint' => $e['hint'],
                'created_at' => '2026-12-01 10:00:00', 'updated_at' => '2026-12-01 10:00:00',
            ];

            return;
        }
        $stmt = $this->pdo->prepare(
            'INSERT INTO webhooks (user_id, name, url_ciphertext, url_nonce, url_lookup, url_hint, created_at, updated_at)
             VALUES (:u, :n, :c, :nc, :l, :h, UTC_TIMESTAMP(), UTC_TIMESTAMP())'
        );
        $stmt->bindValue(':u', $userId, PDO::PARAM_INT);
        $stmt->bindValue(':n', $name);
        $stmt->bindValue(':c', $e['ciphertext'], PDO::PARAM_LOB);
        $stmt->bindValue(':nc', $e['nonce'], PDO::PARAM_LOB);
        $stmt->bindValue(':l', $e['lookup'], PDO::PARAM_LOB);
        $stmt->bindValue(':h', $e['hint']);
        $stmt->execute();
    }

    public function seedMessage(int $userId, string $name, string $contentJson): void
    {
        if ($this->pdo === null) {
            $this->store->messages[] = [
                'id' => $this->store->nextId++, 'user_id' => $userId, 'name' => $name, 'content' => $contentJson,
                'embed_count' => 0, 'size_bytes' => strlen($contentJson),
                'created_at' => '2026-12-02 10:00:00', 'updated_at' => '2026-12-02 10:00:00',
            ];

            return;
        }
        $stmt = $this->pdo->prepare(
            'INSERT INTO messages (user_id, name, content, size_bytes, created_at, updated_at) VALUES (:u, :n, :c, :s, UTC_TIMESTAMP(), UTC_TIMESTAMP())'
        );
        $stmt->execute(['u' => $userId, 'n' => $name, 'c' => $contentJson, 's' => strlen($contentJson)]);
    }

    /** Fixe la dernière visite d'un compte (« Y-m-d H:i:s », UTC). */
    public function setLastSeen(int $userId, string $date): void
    {
        if ($this->pdo === null) {
            $this->store->users[$userId]['last_seen_at'] = $date;

            return;
        }
        $stmt = $this->pdo->prepare('UPDATE users SET last_seen_at = :d WHERE id = :u');
        $stmt->execute(['d' => $date, 'u' => $userId]);
    }

    /** Efface la réservation de la purge (MariaDB : la table settings est partagée entre les tests). */
    public function resetPurgeSlot(): void
    {
        if ($this->pdo === null) {
            $this->store->settings = [];

            return;
        }
        $this->pdo->exec("DELETE FROM settings WHERE name = 'inactive_purge_at'");
    }

    /** Lignes de ce compte dans une table (webhooks, messages) ou « users » : pour vérifier la cascade. */
    public function rowsFor(string $table, int $userId): int
    {
        if ($this->pdo === null) {
            return match ($table) {
                'users' => isset($this->store->users[$userId]) ? 1 : 0,
                'webhooks' => $this->services->webhooks->count($userId),
                'messages' => $this->services->messages->count($userId),
                'tracked_messages' => $this->services->trackedMessages->count($userId),
            };
        }
        $column = $table === 'users' ? 'id' : 'user_id';
        $stmt = $this->pdo->prepare("SELECT COUNT(*) FROM $table WHERE $column = :u");
        $stmt->execute(['u' => $userId]);

        return (int) $stmt->fetchColumn();
    }

    /** Efface ce que les tests ont créé (les comptes partent avec leurs lignes, par cascade). */
    public function cleanup(): void
    {
        if ($this->pdo === null) {
            return;
        }
        $hasher = new IpHasher($this->services->cipher?->rawKey() ?? '');
        $del = fn (string $sql, string $v, int $type = PDO::PARAM_STR) => (function () use ($sql, $v, $type): void {
            $s = $this->pdo->prepare($sql);
            $s->bindValue(':v', $v, $type);
            $s->execute();
        })();
        foreach ($this->keys as $key) {
            $del('DELETE FROM users WHERE username_key = :v', $key);
            $del('DELETE FROM login_attempts WHERE username_key = :v', $key);
        }
        foreach ($this->ips as $ip) {
            $del('DELETE FROM login_attempts WHERE ip_hash = :v', $hasher->hash($ip), PDO::PARAM_LOB);
            $del('DELETE FROM signup_attempts WHERE ip_hash = :v', $hasher->hash($ip), PDO::PARAM_LOB);
        }
    }
}
