<?php

declare(strict_types=1);

namespace App\Security;

/** Contrôle d'origine et jeton de session (docs/architecture.md, § 17.3). Fonctions pures, testées sans serveur. */
final class Csrf
{
    /**
     * @param array<string, mixed> $server $_SERVER (ou équivalent)
     * @return bool true si la requête peut venir de ce site
     */
    public static function originAllowed(array $server): bool
    {
        $site = $server['HTTP_SEC_FETCH_SITE'] ?? null;
        if ($site !== null && $site !== 'same-origin') {
            return false;
        }
        $origin = $server['HTTP_ORIGIN'] ?? null;
        if ($origin === null) {
            return true; // client hors navigateur : le jeton décide pour les routes connectées
        }
        if (!is_string($origin) || $origin === 'null') {
            return false;
        }
        $parts = parse_url($origin);
        if ($parts === false || !isset($parts['host'])) {
            return false;
        }
        $originHost = self::hostPort(strtolower($parts['host']), $parts['port'] ?? null);

        return $originHost === self::requestHost($server);
    }

    /** Hôte vu par le navigateur : première valeur de X-Forwarded-Host (proxy de l'aperçu), sinon Host. */
    public static function requestHost(array $server): string
    {
        $forwarded = $server['HTTP_X_FORWARDED_HOST'] ?? '';
        $host = is_string($forwarded) && trim($forwarded) !== ''
            ? trim(explode(',', $forwarded)[0])
            : (is_string($server['HTTP_HOST'] ?? null) ? $server['HTTP_HOST'] : '');
        $parts = parse_url('//' . strtolower($host));

        return self::hostPort($parts['host'] ?? '', $parts['port'] ?? null);
    }

    /** Le schéma n'est pas comparé (terminaison TLS au proxy) : les ports par défaut sont donc ignorés. */
    private static function hostPort(string $host, ?int $port): string
    {
        return $port === null || $port === 80 || $port === 443 ? $host : $host . ':' . $port;
    }

    public static function tokenValid(mixed $expected, mixed $given): bool
    {
        return is_string($expected) && $expected !== '' && is_string($given) && hash_equals($expected, $given);
    }

    public static function newToken(): string
    {
        return bin2hex(random_bytes(32));
    }
}
