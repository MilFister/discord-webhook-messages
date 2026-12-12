<?php

declare(strict_types=1);

namespace App\Auth;

use App\Config;
use App\Http\Request;
use App\Install\Installer;

/**
 * Session PHP réelle (§ 17.2) : cookie dwm_session, fichiers dans storage/sessions/.
 * Aucune session n'est créée pour un visiteur anonyme : resume() ne démarre que si le cookie est présent.
 */
final class PhpSessionStore implements SessionStore
{
    private bool $active = false;
    /** @var array{lifetime: int, path: string, secure: bool, httponly: bool, samesite: string} */
    private array $cookie;

    /** @param array<string, mixed>|null $server */
    public function __construct(private readonly Config $config, ?array $server = null)
    {
        $server ??= $_SERVER;
        $this->cookie = SessionCookie::params($config->basePath(), $server, Request::isHttps($server));
        if ($this->cookie['path'] !== $config->basePath()) {
            error_log('Chemin de base du site différent de l\'adresse demandée : cookie de session posé sur « / ».');
        }
    }

    /** @return array{lifetime: int, path: string, secure: bool, httponly: bool, samesite: string} */
    public function cookieParams(): array
    {
        return $this->cookie;
    }

    public function resume(): bool
    {
        if ($this->active) {
            return isset($_SESSION['uid']);
        }
        $id = $_COOKIE[SessionCookie::NAME] ?? null;
        if (!is_string($id) || preg_match('/^[A-Za-z0-9,-]{22,128}$/D', $id) !== 1) {
            return false;
        }
        $this->start();
        if (!isset($_SESSION['uid'])) {
            $this->destroy(); // cookie périmé ou inventé : on le retire
            return false;
        }

        return true;
    }

    public function create(): void
    {
        if (!$this->active) {
            $this->start();
        }
    }

    public function get(string $key): mixed
    {
        return $this->active ? ($_SESSION[$key] ?? null) : null;
    }

    public function set(string $key, mixed $value): void
    {
        if ($this->active) {
            $_SESSION[$key] = $value;
        }
    }

    public function regenerate(): void
    {
        if ($this->active) {
            session_regenerate_id(true);
        }
    }

    public function destroy(): void
    {
        if ($this->active) {
            $_SESSION = [];
            if (session_status() === PHP_SESSION_ACTIVE) {
                session_destroy();
            }
            $this->active = false;
        }
        if (!headers_sent()) {
            setcookie(SessionCookie::NAME, '', $this->cookieOptions(1)); // mêmes chemin et attributs
        }
        unset($_COOKIE[SessionCookie::NAME]);
    }

    public function close(): void
    {
        if ($this->active && session_status() === PHP_SESSION_ACTIVE) {
            session_write_close();
        }
    }

    public function refreshCookie(): void
    {
        if ($this->active && !headers_sent()) {
            setcookie(SessionCookie::NAME, session_id(), $this->cookieOptions(time() + SessionCookie::LIFETIME));
        }
    }

    /** @return array{expires: int, path: string, secure: bool, httponly: bool, samesite: string} */
    private function cookieOptions(int $expires): array
    {
        return [
            'expires' => $expires,
            'path' => $this->cookie['path'],
            'secure' => $this->cookie['secure'],
            'httponly' => true,
            'samesite' => 'Strict',
        ];
    }

    private function start(): void
    {
        $dir = self::storageDirectory($this->config->root());
        if ($dir !== null) {
            session_save_path($dir);
        } else {
            error_log('storage/sessions/ inutilisable : dossier de sessions par défaut de PHP.');
        }
        // Réglages posés avant session_start() ; le ramasse-miettes est activé par nous (§ 17.2).
        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        ini_set('session.use_trans_sid', '0');
        ini_set('session.cache_limiter', 'nocache');
        ini_set('session.gc_maxlifetime', (string) SessionCookie::LIFETIME);
        ini_set('session.gc_probability', '1');
        ini_set('session.gc_divisor', '100');
        session_name(SessionCookie::NAME);
        session_set_cookie_params($this->cookie);
        if (!session_start()) {
            throw new \RuntimeException('Session impossible à démarrer.');
        }
        $this->active = true;
    }

    /** Dossier storage/sessions/, créé avec son .htaccess « refus total » s'il manque ; null s'il n'est pas inscriptible. */
    public static function storageDirectory(string $root): ?string
    {
        $dir = $root . '/storage/sessions';
        if (!is_dir($dir) && is_dir($root . '/storage') && is_writable($root . '/storage')) {
            @mkdir($dir, 0700);
        }
        if (!is_dir($dir) || !is_writable($dir)) {
            return null;
        }
        if (!is_file($dir . '/.htaccess')) {
            @file_put_contents($dir . '/.htaccess', Installer::DENY_ALL);
        }

        return $dir;
    }
}
