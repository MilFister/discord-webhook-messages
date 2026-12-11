<?php

declare(strict_types=1);

namespace App\Install;

use App\Http\Request;

/**
 * Auto-test d'exposition (faisabilité N1 ; docs/securite.md, § 5) : l'installeur demande
 * lui-même, en HTTP, les adresses où le code et la configuration seraient visibles si la racine
 * web était le dossier du projet (montage de repli) sans le .htaccess racine.
 *
 * Attendu : 403 ou 404. Une réponse 2xx (ou toute autre) est signalée en rouge et bloque l'étape.
 * Un échec réseau (requêtes vers soi-même filtrées) n'est qu'un avertissement orange.
 *
 * Anti-SSRF : la connexion part toujours vers l'adresse de CE serveur (SERVER_ADDR:SERVER_PORT),
 * jamais vers l'hôte annoncé par le navigateur, qui ne sert que d'en-tête Host. Aucune redirection
 * n'est suivie, rien n'est envoyé, au plus 64 Ko sont lus par réponse.
 */
final class ExposureCheck
{
    private const CONNECT_TIMEOUT = 3;
    private const TIMEOUT = 5;
    private const MAX_BODY = 65536;

    /** Adresses testées avant d'écrire la configuration : chemin relatif à la base → libellé. */
    public const BEFORE_CONFIG = [
        'config/config.example.php' => 'Dossier config/ (configuration)',
        'src/bootstrap.php' => 'Code serveur (dossier src/)',
        'src/Config.php' => 'Code serveur (dossier src/)',
        'database/schema.sql' => 'Schéma de la base (dossier database/)',
        'composer.json' => 'Fichier composer.json',
    ];

    public const CONFIG_FILE = 'config/config.local.php';

    /**
     * Lance le test sur les chemins donnés.
     *
     * Les adresses sont construites à partir du dossier de install.php. S'il s'appelle « public/ »
     * (install.php ouvert en …/public/install.php : racine imposée SANS le .htaccess racine),
     * le dossier parent, où le code serait réellement exposé, est testé aussi.
     *
     * @param array<string, string> $paths chemin relatif à la base → libellé
     * @param array<string, mixed>|null $server
     * @param (callable(string): array{code: ?int, body: string})|null $fetch client HTTP (chemin absolu demandé ; remplaçable en test)
     * @return list<array{status: string, title: string, text: string, path: string}>
     */
    public static function run(array $paths, ?array $server = null, ?callable $fetch = null): array
    {
        $target = self::target($server ?? $_SERVER);
        $fetch ??= static fn (string $requestPath): array => self::fetch($target, $requestPath);

        $bases = ['' => $target['base']];
        if (str_ends_with($target['base'], '/public/')) {
            $bases['../'] = substr($target['base'], 0, -strlen('public/'));
        }

        $results = [];
        foreach ($bases as $prefix => $base) {
            // La page d'accueil sert de référence : un serveur qui la renvoie pour toute adresse
            // inconnue (repli « SPA ») n'expose pas le fichier demandé.
            $home = $fetch($base);
            $homeBody = ($home['code'] !== null && $home['code'] >= 200 && $home['code'] < 300) ? $home['body'] : null;
            $unreachable = $home['code'] === null;

            foreach ($paths as $path => $label) {
                $response = $unreachable ? ['code' => null, 'body' => ''] : $fetch($base . $path);
                $status = self::classify($response['code'], $response['body'], $homeBody);
                $results[] = [
                    'status' => $status,
                    'title' => $label . ' — ' . $prefix . $path,
                    'text' => self::explain($status, $response['code']),
                    'path' => $prefix . $path,
                ];
            }
        }

        return $results;
    }

    /** « ok » (403/404/410), « warn » (test impossible) ou « bad » (réponse autre que 403/404). */
    public static function classify(?int $code, string $body, ?string $homeBody): string
    {
        if ($code === null || $code === 401) {
            return 'warn';
        }
        if (in_array($code, [403, 404, 410], true)) {
            return 'ok';
        }
        if ($code >= 200 && $code < 300 && $homeBody !== null && $body !== '' && $body === $homeBody) {
            return 'ok';
        }

        return 'bad';
    }

    /**
     * Où se connecter et quoi demander, déduit de la requête courante.
     *
     * @param array<string, mixed> $server
     * @return array{scheme: string, host: string, connectHost: string, port: int, base: string}
     */
    public static function target(array $server): array
    {
        $https = Request::isDirectHttps($server);
        $port = is_string($server['SERVER_PORT'] ?? null) && ctype_digit($server['SERVER_PORT'])
            ? (int) $server['SERVER_PORT']
            : ($https ? 443 : 80);
        if ($port < 1 || $port > 65535) {
            $port = $https ? 443 : 80;
        }

        $host = 'localhost';
        foreach (['HTTP_HOST', 'SERVER_NAME'] as $key) {
            $candidate = $server[$key] ?? null;
            if (is_string($candidate) && preg_match('/^(?:[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*|\[[0-9A-Fa-f:.]+\])(?::\d{1,5})?$/', $candidate) === 1) {
                $host = (string) preg_replace('/:\d{1,5}$/', '', $candidate);
                break;
            }
        }

        $addr = $server['SERVER_ADDR'] ?? null;
        $addr = is_string($addr) && filter_var($addr, FILTER_VALIDATE_IP) !== false ? $addr : '127.0.0.1';
        $connectHost = str_contains($addr, ':') ? '[' . $addr . ']' : $addr;

        return [
            'scheme' => $https ? 'https' : 'http',
            'host' => $host,
            'connectHost' => $connectHost,
            'port' => $port,
            'base' => Request::baseDir($server),
        ];
    }

    /**
     * Requête GET vers CE serveur. Renvoie le code HTTP (null si aucune réponse) et le début du corps.
     *
     * @param array{scheme: string, host: string, connectHost: string, port: int, base: string} $t
     * @param string $requestPath chemin absolu (« /projet/config/config.local.php »)
     * @return array{code: ?int, body: string}
     */
    public static function fetch(array $t, string $requestPath): array
    {
        $defaultPort = $t['scheme'] === 'https' ? 443 : 80;
        $authority = $t['host'] . ($t['port'] === $defaultPort ? '' : ':' . $t['port']);
        $requestPath = '/' . ltrim($requestPath, '/');

        if (function_exists('curl_init')) {
            return self::fetchWithCurl($t['scheme'] . '://' . $authority . $requestPath, $t['connectHost'], $t['port']);
        }

        return self::fetchWithStream($t, $authority, $requestPath);
    }

    /** @return array{code: ?int, body: string} */
    private static function fetchWithCurl(string $url, string $connectHost, int $port): array
    {
        $body = '';
        $ch = curl_init();
        if ($ch === false) {
            return ['code' => null, 'body' => ''];
        }
        curl_setopt_array($ch, [
            CURLOPT_URL => $url,
            // Toujours CE serveur, quel que soit l'hôte annoncé (anti-SSRF).
            CURLOPT_CONNECT_TO => ['::' . $connectHost . ':' . $port],
            CURLOPT_NOPROXY => '*',
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_CONNECTTIMEOUT => self::CONNECT_TIMEOUT,
            CURLOPT_TIMEOUT => self::TIMEOUT,
            // Certificat parfois pas encore émis sur un sous-domaine neuf ; rien n'est transmis.
            CURLOPT_SSL_VERIFYPEER => false,
            CURLOPT_SSL_VERIFYHOST => 0,
            CURLOPT_USERAGENT => 'DWM-install-autotest',
            CURLOPT_HTTPHEADER => ['Accept: */*'],
            CURLOPT_WRITEFUNCTION => static function ($handle, string $chunk) use (&$body): int {
                $body .= $chunk;

                return strlen($body) > self::MAX_BODY ? 0 : strlen($chunk); // 0 : on arrête de lire
            },
        ]);
        curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);

        return ['code' => $code > 0 ? $code : null, 'body' => substr($body, 0, self::MAX_BODY)];
    }

    /**
     * @param array{scheme: string, host: string, connectHost: string, port: int, base: string} $t
     * @return array{code: ?int, body: string}
     */
    private static function fetchWithStream(array $t, string $authority, string $requestPath): array
    {
        $context = stream_context_create([
            'http' => [
                'method' => 'GET',
                'header' => "Host: " . $authority . "\r\nAccept: */*\r\nUser-Agent: DWM-install-autotest\r\nConnection: close\r\n",
                'follow_location' => 0,
                'max_redirects' => 0,
                'ignore_errors' => true,
                'timeout' => self::TIMEOUT,
                'proxy' => '',
            ],
            'ssl' => [
                'verify_peer' => false,
                'verify_peer_name' => false,
                'peer_name' => $t['host'],
                'SNI_enabled' => true,
            ],
        ]);
        $url = $t['scheme'] . '://' . $t['connectHost'] . ':' . $t['port'] . $requestPath;
        $stream = @fopen($url, 'rb', false, $context);
        if ($stream === false) {
            return ['code' => null, 'body' => ''];
        }
        $meta = stream_get_meta_data($stream);
        $body = (string) @stream_get_contents($stream, self::MAX_BODY);
        fclose($stream);
        $code = null;
        foreach ((array) ($meta['wrapper_data'] ?? []) as $line) {
            if (is_string($line) && preg_match('#^HTTP/\S+\s+(\d{3})#', $line, $m) === 1) {
                $code = (int) $m[1];
            }
        }

        return ['code' => $code, 'body' => $body];
    }

    private static function explain(string $status, ?int $code): string
    {
        return match (true) {
            $status === 'ok' && in_array($code, [403, 404, 410], true) => 'Inaccessible depuis le web (réponse ' . $code . '). C’est ce qu’il faut.',
            $status === 'ok' => 'Le serveur répond par la page d’accueil : le fichier n’est pas exposé.',
            $code === 401 => 'Le site est protégé par un mot de passe : vérification automatique impossible. Ouvrez le lien vous-même : il doit afficher une erreur 403 ou 404.',
            $status === 'warn' => 'Test automatique impossible (le serveur ne peut pas s’appeler lui-même). Ce n’est pas bloquant : ouvrez le lien vous-même, il doit afficher une erreur 403 ou 404.',
            $code !== null && $code >= 200 && $code < 300 => 'EXPOSÉ : ce fichier est lisible depuis le web (réponse ' . $code . '). Le fichier .htaccess à la racine du projet manque ou n’est pas pris en compte, ou la racine du domaine est mal réglée (elle doit pointer sur le dossier public/).',
            default => 'Réponse inattendue (' . $code . ') au lieu de 403 ou 404. Vérifiez que le fichier .htaccess à la racine du projet a bien été envoyé, puis ouvrez le lien vous-même.',
        };
    }
}
