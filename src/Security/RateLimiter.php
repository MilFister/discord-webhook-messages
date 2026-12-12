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

    /**
     * Réserve un essai AVANT de vérifier le mot de passe : l'échec est noté d'avance, puis compté.
     * Des requêtes simultanées ne peuvent donc pas passer toutes le contrôle « moins de 5 échecs »
     * avant qu'aucune ne soit notée : la 6e voit les 5 premières et est refusée sans vérification.
     * En cas de succès, clearLogin() efface la réservation avec les autres échecs de l'identifiant.
     *
     * @return \DateTimeImmutable|null date de déblocage si cette réservation dépasse la limite
     */
    public function reserveLogin(string $usernameKey, string $ip): ?\DateTimeImmutable
    {
        $this->recordLoginFailure($usernameKey, $ip);
        $since = $this->clock->now()->modify('-' . self::LOGIN_WINDOW . ' seconds');
        $until = null;
        foreach ([
            $this->attempts->loginFailuresByUser($usernameKey, $since),
            $this->attempts->loginFailuresByIp($this->ips->hash($ip), $since),
        ] as $times) {
            if (count($times) > self::LOGIN_MAX) {
                $until = self::later($until, self::unblockAt($times, self::LOGIN_MAX, self::LOGIN_WINDOW));
            }
        }

        return $until;
    }

    /**
     * Efface les traces expirées (échecs de connexion après 24 h, inscriptions après 48 h). Appelée à chaque
     * chargement de session (route « moi », donc à chaque ouverture du site) en plus de chaque écriture :
     * sans cela, une IP hachée restait en base tant qu'aucun nouvel essai n'était noté.
     */
    public function purgeExpired(): void
    {
        $now = $this->clock->now();
        $this->attempts->purgeLogin($now->modify('-1 day'));
        $this->attempts->purgeSignup($now->modify('-2 days'));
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
     * Réserve une inscription AVANT de créer le compte (même raison que reserveLogin) ; une réservation
     * qui dépasse la limite reste comptée.
     *
     * @return \DateTimeImmutable|null date de déblocage si cette réservation dépasse la limite
     */
    public function reserveSignup(string $ip): ?\DateTimeImmutable
    {
        $this->recordSignup($ip);
        $times = $this->attempts->signupTimes($this->ips->hash($ip), $this->clock->now()->modify('-' . self::SIGNUP_WINDOW . ' seconds'));

        return count($times) > self::SIGNUP_MAX ? self::unblockAt($times, self::SIGNUP_MAX, self::SIGNUP_WINDOW) : null;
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
