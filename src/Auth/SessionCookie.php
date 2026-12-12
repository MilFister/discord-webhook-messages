<?php

declare(strict_types=1);

namespace App\Auth;

/** Attributs du cookie de session (§ 17.2) : fonction pure, testée sans serveur. */
final class SessionCookie
{
    public const NAME = 'dwm_session';
    public const LIFETIME = 2592000; // 30 jours

    /**
     * @param array<string, mixed> $server
     * @return array{lifetime: int, path: string, secure: bool, httponly: bool, samesite: string}
     */
    public static function params(string $basePath, array $server, bool $https): array
    {
        return [
            'lifetime' => self::LIFETIME,
            'path' => self::path($basePath, $server),
            'secure' => $https,
            'httponly' => true,
            'samesite' => 'Strict',
        ];
    }

    /**
     * Chemin de base, sauf si l'adresse demandée n'est pas dessous (site déplacé sans mise à jour de la
     * configuration) : « / », sinon le cookie ne reviendrait jamais.
     *
     * @param array<string, mixed> $server
     */
    public static function path(string $basePath, array $server): string
    {
        $uri = is_string($server['REQUEST_URI'] ?? null) ? $server['REQUEST_URI'] : '';
        if ($uri === '') {
            return $basePath; // pas d'adresse (ligne de commande) : on fait confiance à la configuration
        }
        $requested = (string) parse_url('http://localhost' . (str_starts_with($uri, '/') ? $uri : '/' . $uri), PHP_URL_PATH);

        return str_starts_with($requested, $basePath) || $requested . '/' === $basePath ? $basePath : '/';
    }
}
