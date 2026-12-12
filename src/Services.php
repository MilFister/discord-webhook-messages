<?php

declare(strict_types=1);

namespace App;

use App\Auth\PasswordHasher;
use App\Repository\AttemptRepository;
use App\Repository\MessageRepository;
use App\Repository\Pdo\PdoAttemptRepository;
use App\Repository\Pdo\PdoMessageRepository;
use App\Repository\Pdo\PdoTrackedMessageRepository;
use App\Repository\Pdo\PdoUserRepository;
use App\Repository\Pdo\PdoWebhookRepository;
use App\Repository\Pdo\PdoSettingsRepository;
use App\Repository\SettingsRepository;
use App\Repository\TrackedMessageRepository;
use App\Repository\UserRepository;
use App\Repository\WebhookRepository;
use App\Http\ApiError;
use App\Security\AppKey;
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
        public readonly TrackedMessageRepository $trackedMessages,
        public readonly Clock $clock,
        public readonly ?WebhookCipher $cipher,
        public readonly PasswordHasher $hasher,
        private readonly \Closure $transaction,
        ?string $keyStatus = null,
        public readonly ?SettingsRepository $settings = null,
    ) {
        $this->keyStatus = $keyStatus ?? ($cipher === null ? AppKey::MISSING : AppKey::OK);
    }

    /** ok, missing ou mismatch (§ 17.6.4) : seul « ok » autorise chiffrer et déchiffrer les webhooks. */
    public readonly string $keyStatus;

    /** Le chiffreur, ou l'erreur 503 qui explique pourquoi il est indisponible. */
    public function usableCipher(): WebhookCipher
    {
        if ($this->keyStatus === AppKey::MISMATCH) {
            throw ApiError::of('encryption_key_mismatch');
        }

        return $this->cipher ?? throw ApiError::of('encryption_key_missing');
    }

    public static function fromPdo(PDO $pdo, Config $config, ?Clock $clock = null, ?PasswordHasher $hasher = null, ?AppKey $appKey = null): self
    {
        return new self(
            new PdoUserRepository($pdo),
            new PdoAttemptRepository($pdo),
            new PdoWebhookRepository($pdo),
            new PdoMessageRepository($pdo),
            new PdoTrackedMessageRepository($pdo),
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
            $appKey?->status(),
            new PdoSettingsRepository($pdo),
        );
    }

    /** Purge RGPD des comptes inactifs ; sans dépôt des réglages (doubles de test), elle ne fait rien. */
    public function inactivePurger(): ?InactiveAccountPurger
    {
        return $this->settings === null ? null : new InactiveAccountPurger($this->users, $this->settings, $this->clock);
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
