<?php

declare(strict_types=1);

namespace App\Security;

use App\Clock;
use App\Repository\AttemptRepository;

/** Limites anti-abus (§ 17.5). Seuils en constantes ; horloge injectée. */
final class RateLimiter
{
    public const LOGIN_MAX = 5;
    public const LOGIN_WINDOW = 900;        // 15 minutes glissantes
    public const SIGNUP_MAX = 5;
    public const SIGNUP_WINDOW = 86400;     // 24 heures glissantes

    public function __construct(
        private readonly AttemptRepository $attempts,
        private readonly Clock $clock,
        private readonly IpHasher $ips,
    ) {
    }

    /** @return \DateTimeImmutable|null date de déblocage si la connexion est bloquée (identifiant OU IP) */
    public function loginBlockedUntil(string $usernameKey, string $ip): ?\DateTimeImmutable
    {
        $now = $this->clock->now();
        $since = $now->modify('-' . self::LOGIN_WINDOW . ' seconds');
        $until = null;
        foreach ([
            $this->attempts->loginFailuresByUser($usernameKey, $since),
            $this->attempts->loginFailuresByIp($this->ips->hash($ip), $since),
        ] as $times) {
            $until = self::later($until, self::unblockAt($times, self::LOGIN_MAX, self::LOGIN_WINDOW));
        }

        return $until;
    }

    /** Essais restants avant blocage : le plus petit reste (identifiant, IP). */
    public function loginRemaining(string $usernameKey, string $ip): int
    {
        $since = $this->clock->now()->modify('-' . self::LOGIN_WINDOW . ' seconds');
        $used = max(
            count($this->attempts->loginFailuresByUser($usernameKey, $since)),
            count($this->attempts->loginFailuresByIp($this->ips->hash($ip), $since)),
        );

        return max(0, self::LOGIN_MAX - $used);
    }

    public function recordLoginFailure(string $usernameKey, string $ip): void
    {
        $now = $this->clock->now();
        $this->attempts->purgeLogin($now->modify('-1 day'));
        $this->attempts->addLoginFailure($usernameKey, $this->ips->hash($ip), $now);
    }

    public function clearLogin(string $usernameKey): void
    {
        $this->attempts->deleteLoginFor($usernameKey);
    }

    public function signupBlockedUntil(string $ip): ?\DateTimeImmutable
    {
        $since = $this->clock->now()->modify('-' . self::SIGNUP_WINDOW . ' seconds');

        return self::unblockAt($this->attempts->signupTimes($this->ips->hash($ip), $since), self::SIGNUP_MAX, self::SIGNUP_WINDOW);
    }

    public function recordSignup(string $ip): void
    {
        $now = $this->clock->now();
        $this->attempts->purgeSignup($now->modify('-2 days'));
        $this->attempts->addSignup($this->ips->hash($ip), $now);
    }

    /**
     * Fenêtre glissante : bloqué quand $max essais ou plus sont dans la fenêtre ; le déblocage est
     * celui du plus ancien des $max derniers essais, plus la fenêtre.
     *
     * @param list<\DateTimeImmutable> $times
     */
    private static function unblockAt(array $times, int $max, int $window): ?\DateTimeImmutable
    {
        if (count($times) < $max) {
            return null;
        }
        usort($times, static fn (\DateTimeImmutable $a, \DateTimeImmutable $b): int => $a <=> $b);
        $oldestOfLast = $times[count($times) - $max];

        return $oldestOfLast->modify('+' . $window . ' seconds');
    }

    private static function later(?\DateTimeImmutable $a, ?\DateTimeImmutable $b): ?\DateTimeImmutable
    {
        return $a === null ? $b : ($b === null || $a >= $b ? $a : $b);
    }
}
