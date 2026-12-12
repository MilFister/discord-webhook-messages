<?php

declare(strict_types=1);

namespace App;

use App\Auth\PasswordHasher;
use App\Repository\AttemptRepository;
use App\Repository\MessageRepository;
use App\Repository\Pdo\PdoAttemptRepository;
use App\Repository\Pdo\PdoMessageRepository;
use App\Repository\Pdo\PdoUserRepository;
use App\Repository\Pdo\PdoWebhookRepository;
use App\Repository\UserRepository;
use App\Repository\WebhookRepository;
use App\Security\IpHasher;
use App\Security\RateLimiter;
use App\Security\WebhookCipher;
use PDO;

/**
 * Conteneur des dépôts, de l'horloge, du chiffrement et des limites (§ 17.9.1).
 * fromPdo() sert en production et dans les tests MariaDB ; les tests sans base construisent
 * Services avec des doubles en mémoire (tests/php/Doubles/TestServices.php).
 */
final class Services
{
    private ?RateLimiter $limiter = null;

    /** @param \Closure(callable(): mixed): mixed $transaction */
    public function __construct(
        public readonly UserRepository $users,
        public readonly AttemptRepository $attempts,
        public readonly WebhookRepository $webhooks,
        public readonly MessageRepository $messages,
        public readonly Clock $clock,
        public readonly ?WebhookCipher $cipher,
        public readonly PasswordHasher $hasher,
        private readonly \Closure $transaction,
    ) {
    }

    public static function fromPdo(PDO $pdo, Config $config, ?Clock $clock = null, ?PasswordHasher $hasher = null): self
    {
        return new self(
            new PdoUserRepository($pdo),
            new PdoAttemptRepository($pdo),
            new PdoWebhookRepository($pdo),
            new PdoMessageRepository($pdo),
            $clock ?? new SystemClock(),
            WebhookCipher::fromBase64($config->appKey()),
            $hasher ?? new PasswordHasher(),
            static function (callable $work) use ($pdo): mixed {
                $pdo->beginTransaction();
                try {
                    $result = $work();
                    $pdo->commit();

                    return $result;
                } catch (\Throwable $e) {
                    if ($pdo->inTransaction()) {
                        $pdo->rollBack();
                    }
                    throw $e;
                }
            },
        );
    }

    public function transaction(): \Closure
    {
        return $this->transaction;
    }

    public function limiter(): RateLimiter
    {
        return $this->limiter ??= new RateLimiter(
            $this->attempts,
            $this->clock,
            new IpHasher($this->cipher?->rawKey() ?? ''),
        );
    }
}
