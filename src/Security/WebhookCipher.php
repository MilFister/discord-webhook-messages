<?php

declare(strict_types=1);

namespace App\Security;

/**
 * Chiffrement des liens de webhook (§ 17.6.2). Seul le déchiffrement sert au lot courant (export) ;
 * le chiffrement est là pour que la tâche suivante n'ait qu'à l'utiliser. Aucun lien ne figure dans une exception.
 */
final class WebhookCipher
{
    private function __construct(private readonly string $key)
    {
    }

    /** Clé valide : base64 strict de 32 octets (§ 17.6.1). Sinon null. */
    public static function fromBase64(string $encoded): ?self
    {
        $raw = $encoded === '' ? false : base64_decode($encoded, true);

        return $raw !== false && strlen($raw) === SODIUM_CRYPTO_SECRETBOX_KEYBYTES ? new self($raw) : null;
    }

    /** @return array{ciphertext: string, nonce: string, lookup: string, hint: string} */
    public function encrypt(string $canonicalUrl): array
    {
        $nonce = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);

        return [
            'ciphertext' => sodium_crypto_secretbox($canonicalUrl, $nonce, $this->key),
            'nonce' => $nonce,
            'lookup' => $this->lookup($canonicalUrl),
            'hint' => substr($canonicalUrl, -4),
        ];
    }

    public function decrypt(string $ciphertext, string $nonce): ?string
    {
        if (strlen($nonce) !== SODIUM_CRYPTO_SECRETBOX_NONCEBYTES) {
            return null;
        }
        $plain = sodium_crypto_secretbox_open($ciphertext, $nonce, $this->key);

        return $plain === false ? null : $plain;
    }

    public function lookup(string $canonicalUrl): string
    {
        return sodium_crypto_generichash($canonicalUrl, sodium_crypto_kdf_derive_from_key(32, 1, 'dwm-keys', $this->key), 32);
    }

    /** Clé brute, pour IpHasher. */
    public function rawKey(): string
    {
        return $this->key;
    }
}
