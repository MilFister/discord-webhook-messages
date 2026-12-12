<?php

declare(strict_types=1);

namespace App;

/**
 * Configuration de l'application (docs/architecture.md, § 3).
 *
 * Bloc « db » : si DB_NAME est définie et non vide dans l'environnement, tout le bloc
 * vient de l'environnement (« non configurée » si DB_USER manque, sans jamais lire le
 * fichier) ; sinon, de config/config.local.php ; sinon la base est « non configurée ».
 * On ne mélange jamais les deux sources.
 */
final class Config
{
    /**
     * @param array{host: string, port: int, name: string, user: string, password: string}|null $db
     */
    private function __construct(
        private readonly string $root,
        private readonly ?array $db,
        private readonly string $basePath,
        private readonly string $appKey,
    ) {
    }

    public static function load(string $root): self
    {
        $local = self::readLocalFile($root);

        // DB_NAME non vide : l'environnement fait seul foi, même incomplet (pas de repli sur le fichier).
        $envName = getenv('DB_NAME');
        $db = is_string($envName) && $envName !== ''
            ? self::dbFromEnvironment()
            : self::dbFromArray($local['db'] ?? null);

        $env = getenv('MILFORGE_BASE_PATH');
        $rawBase = is_string($env) && $env !== ''
            ? $env
            : (is_string($local['app']['base_path'] ?? null) ? $local['app']['base_path'] : '/');

        $key = $local['app']['key'] ?? '';
        $key = is_string($key) ? $key : '';
        if (!self::isValidKey($key)) {
            $key = self::readBackupKey($root); // copie de secours (§ 17.6.1)
        }

        return new self($root, $db, self::normalizeBasePath($rawBase), $key);
    }

    /** Clé valide : base64 strict de 32 octets (§ 17.6.1). */
    private static function isValidKey(string $key): bool
    {
        $raw = $key === '' ? false : base64_decode($key, true);

        return $raw !== false && strlen($raw) === 32;
    }

    /** Clé de storage/app-key.php si elle est valide, sinon une chaîne vide. */
    private static function readBackupKey(string $root): string
    {
        $file = $root . '/storage/app-key.php';
        if (!is_file($file)) {
            return '';
        }
        if (!defined('APP_ROOT')) {
            define('APP_ROOT', $root);
        }
        $data = (static fn (): mixed => @include $file)();
        $key = is_array($data) ? ($data['key'] ?? '') : '';

        return is_string($key) && self::isValidKey($key) ? $key : '';
    }

    /** Normalise un chemin de base : barre au début et à la fin, « / » si vide. */
    public static function normalizeBasePath(string $path): string
    {
        $path = trim($path);
        // On ne garde que le chemin : pas de domaine, de requête ni de fragment.
        $path = (string) preg_replace('#^[a-z][a-z0-9+.-]*://[^/]*#i', '', $path);
        $path = (string) preg_replace('/[?#].*$/', '', $path);
        $path = trim($path, '/');
        $path = (string) preg_replace('#/{2,}#', '/', $path);

        return $path === '' ? '/' : '/' . $path . '/';
    }

    public function root(): string
    {
        return $this->root;
    }

    public function version(): string
    {
        $file = $this->root . '/VERSION';
        $version = is_file($file) ? trim((string) file_get_contents($file)) : '';

        return $version !== '' ? $version : '0.0.0';
    }

    public function basePath(): string
    {
        return $this->basePath;
    }

    public function appKey(): string
    {
        return $this->appKey;
    }

    public function isDatabaseConfigured(): bool
    {
        return $this->db !== null;
    }

    /**
     * @return array{host: string, port: int, name: string, user: string, password: string}|null
     */
    public function database(): ?array
    {
        return $this->db;
    }

    public function lockFile(): string
    {
        return $this->root . '/storage/install.lock';
    }

    /** @return array<string, mixed> */
    private static function readLocalFile(string $root): array
    {
        $file = $root . '/config/config.local.php';
        if (!is_file($file)) {
            return [];
        }
        if (!defined('APP_ROOT')) {
            define('APP_ROOT', $root);
        }
        $data = (static fn (): mixed => require $file)();

        return is_array($data) ? $data : [];
    }

    /** @return array{host: string, port: int, name: string, user: string, password: string}|null */
    private static function dbFromEnvironment(): ?array
    {
        $name = getenv('DB_NAME');
        if (!is_string($name) || $name === '') {
            return null;
        }
        $port = getenv('DB_PORT');

        return self::dbFromArray([
            'host' => self::envOr('DB_HOST', 'localhost'),
            'port' => is_string($port) && ctype_digit($port) ? (int) $port : 3306,
            'name' => $name,
            'user' => self::envOr('DB_USER', ''),
            'password' => self::envOr('DB_PASSWORD', ''),
        ]);
    }

    private static function envOr(string $name, string $default): string
    {
        $value = getenv($name);

        return is_string($value) && $value !== '' ? $value : $default;
    }

    /** @return array{host: string, port: int, name: string, user: string, password: string}|null */
    private static function dbFromArray(mixed $db): ?array
    {
        if (!is_array($db)) {
            return null;
        }
        $name = $db['name'] ?? '';
        $user = $db['user'] ?? '';
        if (!is_string($name) || $name === '' || !is_string($user) || $user === '') {
            return null; // le nom et l'utilisateur sont obligatoires
        }
        $host = $db['host'] ?? 'localhost';
        $port = $db['port'] ?? 3306;
        $password = $db['password'] ?? '';

        return [
            'host' => is_string($host) && $host !== '' ? $host : 'localhost',
            'port' => is_int($port) || (is_string($port) && ctype_digit($port)) ? (int) $port : 3306,
            'name' => $name,
            'user' => $user,
            'password' => is_string($password) ? $password : '',
        ];
    }
}
