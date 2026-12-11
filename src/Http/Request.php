<?php

declare(strict_types=1);

namespace App\Http;

/**
 * Lecture prudente de la requête courante ($_SERVER) : HTTPS, chemin de base vu par le navigateur.
 * Aucune valeur n'est jamais utilisée telle quelle dans un en-tête ou une URL sans filtrage.
 */
final class Request
{
    /**
     * Connexion HTTPS vue par le visiteur : HTTPS du serveur, ou X-Forwarded-Proto d'un proxy
     * (aperçu MilForge). Ne sert qu'à durcir (cookie Secure, HSTS), jamais à relâcher une protection.
     *
     * @param array<string, mixed>|null $server
     */
    public static function isHttps(?array $server = null): bool
    {
        $server ??= $_SERVER;
        if (self::isDirectHttps($server)) {
            return true;
        }
        $proto = $server['HTTP_X_FORWARDED_PROTO'] ?? '';
        if (is_string($proto) && strtolower(trim(explode(',', $proto)[0])) === 'https') {
            return true;
        }

        return ($server['SERVER_PORT'] ?? '') === '443';
    }

    /**
     * Connexion HTTPS entre le client immédiat et CE serveur (sans tenir compte d'un proxy).
     *
     * @param array<string, mixed>|null $server
     */
    public static function isDirectHttps(?array $server = null): bool
    {
        $server ??= $_SERVER;
        $https = $server['HTTPS'] ?? '';

        return is_string($https) && $https !== '' && strtolower($https) !== 'off';
    }

    /**
     * Dossier du script tel que le navigateur le voit, avec une barre au début et à la fin :
     * « /install.php » → « / », « /projet/install.php » → « /projet/ ».
     *
     * On part de REQUEST_URI (l'URL d'origine) et non de SCRIPT_NAME, qui contient « /public/ »
     * quand le .htaccess racine réécrit les adresses (montage de repli). Tout caractère
     * inattendu ramène à « / » : le résultat sert de chemin de cookie et d'URL d'auto-test.
     *
     * @param array<string, mixed>|null $server
     */
    public static function baseDir(?array $server = null): string
    {
        $server ??= $_SERVER;
        $uri = is_string($server['REQUEST_URI'] ?? null) ? $server['REQUEST_URI'] : '';
        $path = (string) parse_url('http://localhost' . (str_starts_with($uri, '/') ? $uri : '/' . $uri), PHP_URL_PATH);
        $script = is_string($server['SCRIPT_NAME'] ?? null) ? basename($server['SCRIPT_NAME']) : '';

        if ($script !== '' && str_ends_with($script, '.php')) {
            $pos = strpos($path, '/' . $script);
            if ($pos !== false) {
                $path = substr($path, 0, $pos + 1);
            } elseif (!str_ends_with($path, '/')) {
                $path = dirname($path);
            }
        } elseif (!str_ends_with($path, '/')) {
            $path = dirname($path);
        }

        $path = '/' . trim(str_replace('\\', '/', $path), '/');
        $path = (string) preg_replace('#/{2,}#', '/', $path);
        if (preg_match('#^[A-Za-z0-9._~%/-]*$#', $path) !== 1 || preg_match('#(^|/)\.\.?(/|$)#', $path) === 1) {
            return '/';
        }

        return $path === '/' ? '/' : $path . '/';
    }
}
