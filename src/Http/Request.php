<?php

declare(strict_types=1);

namespace App\Http;

/**
 * Lecture prudente de la requête courante ($_SERVER) : HTTPS, chemin de base vu par le navigateur.
 * Aucune valeur n'est jamais utilisée telle quelle dans un en-tête ou une URL sans filtrage.
 */
final class Request
{
    public const MAX_BODY = 131072; // 128 Kio (§ 17.7.1)

    /** @var array<string, mixed>|null */
    private ?array $json = null;

    /**
     * @param array<string, mixed> $server $_SERVER
     * @param array<string, mixed> $query $_GET
     * @param string|null $body corps brut ; null = lu dans php://input, borné
     */
    public function __construct(
        private readonly array $server = [],
        private readonly array $query = [],
        private ?string $body = null,
    ) {
    }

    public static function fromGlobals(): self
    {
        return new self($_SERVER, $_GET);
    }

    /** @return array<string, mixed> */
    public function server(): array
    {
        return $this->server;
    }

    public function method(): string
    {
        return strtoupper(is_string($this->server['REQUEST_METHOD'] ?? null) ? $this->server['REQUEST_METHOD'] : 'GET');
    }

    public function query(string $name): ?string
    {
        $value = $this->query[$name] ?? null;

        return is_string($value) ? $value : null;
    }

    /** En-tête HTTP (nom en minuscules avec tirets : « x-csrf-token »). */
    public function header(string $name): ?string
    {
        $value = $this->server['HTTP_' . strtoupper(str_replace('-', '_', $name))] ?? null;

        return is_string($value) ? $value : null;
    }

    public function isJsonContentType(): bool
    {
        $type = $this->server['CONTENT_TYPE'] ?? ($this->server['HTTP_CONTENT_TYPE'] ?? '');

        return is_string($type) && strtolower(trim(explode(';', $type)[0])) === 'application/json';
    }

    /**
     * IP du client : REMOTE_ADDR seulement, validée. X-Forwarded-For est ignoré : n'importe qui peut l'écrire (§ 17.5).
     */
    public function clientIp(): string
    {
        $ip = $this->server['REMOTE_ADDR'] ?? '';

        return is_string($ip) && filter_var($ip, FILTER_VALIDATE_IP) !== false ? $ip : '0.0.0.0';
    }

    /**
     * Corps JSON, lu une seule fois : un objet, profondeur 16 au plus.
     *
     * @return array<string, mixed>
     * @throws ApiError 413 trop gros, 400 illisible ou pas un objet
     */
    public function json(): array
    {
        if ($this->json !== null) {
            return $this->json;
        }
        $this->body ??= (string) file_get_contents('php://input', false, null, 0, self::MAX_BODY + 1);
        if (strlen($this->body) > self::MAX_BODY) {
            throw ApiError::of('body_too_large');
        }
        try {
            $data = json_decode($this->body, true, 16, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw ApiError::of('invalid_json');
        }
        // Un objet JSON vide « {} » donne [] : acceptable ; une liste ou un scalaire est refusé.
        if (!is_array($data) || ($data !== [] && array_is_list($data))) {
            throw ApiError::of('invalid_json');
        }

        return $this->json = $data;
    }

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
