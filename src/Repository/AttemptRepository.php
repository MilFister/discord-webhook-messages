<?php

declare(strict_types=1);

namespace App\Repository;

/** login_attempts et signup_attempts (§ 17.1.5). Les IP arrivent déjà hachées (16 octets). */
interface AttemptRepository
{
    public function addLoginFailure(string $usernameKey, string $ipHash, \DateTimeImmutable $now): void;

    /** @return list<\DateTimeImmutable> */
    public function loginFailuresByUser(string $usernameKey, \DateTimeImmutable $since): array;

    /** @return list<\DateTimeImmutable> */
    public function loginFailuresByIp(string $ipHash, \DateTimeImmutable $since): array;

    /** Efface les échecs d'un identifiant (succès de connexion, suppression du compte). */
    public function deleteLoginFor(string $usernameKey): void;

    public function purgeLogin(\DateTimeImmutable $before): void;

    public function addSignup(string $ipHash, \DateTimeImmutable $now): void;

    /** @return list<\DateTimeImmutable> */
    public function signupTimes(string $ipHash, \DateTimeImmutable $since): array;

    public function purgeSignup(\DateTimeImmutable $before): void;
}
