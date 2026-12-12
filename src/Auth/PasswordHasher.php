<?php

declare(strict_types=1);

namespace App\Auth;

/** Hachage des mots de passe (§ 17.4) : Argon2id, repli bcrypt avec pré-hachage. */
final class PasswordHasher
{
    /** Hash d'une chaîne aléatoire jetée : sans valeur secrète, sert à égaliser la durée d'un identifiant inconnu. */
    private const DUMMY_HASH = '$argon2id$v=19$m=65536,t=4,p=1$TUNKTXFiNEVDVjluMVZlMQ$Qnyq1Vj/Eoh3nJK+WRfk6SKr3FWE48sWQlHy8JZYg2E';
    /** Idem pour le repli bcrypt (coût 12) : sans Argon2id, vérifier le hash Argon2id ci-dessus échouerait aussitôt. */
    private const DUMMY_HASH_BCRYPT = '$2y$12$rzq6Ti1M0BlUHlPpE.QYue2HxeJrjPfgHYAL2qxFQKkOUquqFNWAa';

    public function __construct(
        private readonly int $memoryCost = 65536,
        private readonly int $timeCost = 4,
        private readonly bool $forceBcrypt = false,
    ) {
    }

    public function usesArgon2id(): bool
    {
        return !$this->forceBcrypt && defined('PASSWORD_ARGON2ID');
    }

    public function hash(string $password): string
    {
        if ($this->usesArgon2id()) {
            return password_hash($password, PASSWORD_ARGON2ID, [
                'memory_cost' => $this->memoryCost,
                'time_cost' => $this->timeCost,
                'threads' => 1,
            ]);
        }

        return password_hash(self::prehash($password), PASSWORD_BCRYPT, ['cost' => 12]);
    }

    public function verify(string $password, string $hash): bool
    {
        $isBcrypt = (password_get_info($hash)['algoName'] ?? '') === 'bcrypt';

        return password_verify($isBcrypt ? self::prehash($password) : $password, $hash);
    }

    public function needsRehash(string $hash): bool
    {
        if ($this->usesArgon2id()) {
            return password_needs_rehash($hash, PASSWORD_ARGON2ID, [
                'memory_cost' => $this->memoryCost,
                'time_cost' => $this->timeCost,
                'threads' => 1,
            ]);
        }

        return password_needs_rehash($hash, PASSWORD_BCRYPT, ['cost' => 12]);
    }

    /** Vérification factice pour un identifiant inconnu : même travail, toujours faux. */
    public function verifyDummy(string $password): bool
    {
        $this->verify($password, $this->dummyHash());

        return false;
    }

    /**
     * Hash factice du même algorithme que les comptes créés par ce serveur : la durée d'un identifiant
     * inconnu reste celle d'un mauvais mot de passe, même avec le repli bcrypt.
     */
    public function dummyHash(): string
    {
        return $this->usesArgon2id() ? self::DUMMY_HASH : self::DUMMY_HASH_BCRYPT;
    }

    /** Évite que bcrypt coupe en silence au-delà de 72 octets. */
    private static function prehash(string $password): string
    {
        return base64_encode(hash_hmac('sha384', $password, 'dwm-bcrypt-prehash', true));
    }
}
