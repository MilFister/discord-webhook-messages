<?php

declare(strict_types=1);

namespace App\Security;

/** IP pseudonymisée (§ 17.1.5) : jamais en clair en base. IPv4 entière, ou /64 pour IPv6. */
final class IpHasher
{
    private readonly string $subKey;

    /** @param string $appKey clé brute de 32 octets, ou '' (sel fixe : la limite marche, la pseudonymisation est plus faible) */
    public function __construct(string $appKey = '')
    {
        $this->subKey = strlen($appKey) === SODIUM_CRYPTO_KDF_KEYBYTES
            ? sodium_crypto_kdf_derive_from_key(32, 2, 'dwm-keys', $appKey)
            : hash('sha256', 'dwm-ip-sel-fixe', true);
    }

    /** @return string 16 octets */
    public function hash(string $ip): string
    {
        return sodium_crypto_generichash(self::prefix($ip), $this->subKey, 16);
    }

    public static function prefix(string $ip): string
    {
        $packed = filter_var($ip, FILTER_VALIDATE_IP) !== false ? inet_pton($ip) : false;
        if ($packed === false) {
            return 'inconnue';
        }

        return strlen($packed) === 16 ? substr($packed, 0, 8) : $packed;
    }
}
