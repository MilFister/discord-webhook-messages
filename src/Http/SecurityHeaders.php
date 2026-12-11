<?php

declare(strict_types=1);

namespace App\Http;

/**
 * En-têtes de sécurité émis par PHP (docs/securite.md, § 2 ; docs/architecture.md, § 10).
 *
 * public/.htaccess pose les mêmes en-têtes sur les fichiers statiques ; il ne touche pas aux
 * réponses PHP, qui les posent elles-mêmes ici. Ainsi un serveur sans .htaccess (Nginx,
 * php -S, autre hébergeur) reste protégé pour l'API et l'installeur, sans doublon sur Apache.
 */
final class SecurityHeaders
{
    /** Fonctions du navigateur interdites à toutes les pages (aucune n'est utilisée par l'application). */
    public const PERMISSIONS_POLICY = 'accelerometer=(), autoplay=(), camera=(), display-capture=(), '
        . 'encrypted-media=(), geolocation=(), gyroscope=(), hid=(), idle-detection=(), magnetometer=(), '
        . 'microphone=(), midi=(), payment=(), publickey-credentials-get=(), screen-wake-lock=(), '
        . 'serial=(), usb=(), xr-spatial-tracking=()';

    public const CSP_API = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

    /**
     * En-têtes communs à toutes les réponses PHP.
     *
     * @return array<string, string>
     */
    public static function common(bool $https, string $version): array
    {
        $headers = [
            'X-Content-Type-Options' => 'nosniff',
            'Referrer-Policy' => 'strict-origin-when-cross-origin',
            'X-Frame-Options' => 'DENY',
            'Permissions-Policy' => self::PERMISSIONS_POLICY,
            'Cross-Origin-Opener-Policy' => 'same-origin',
            'Cross-Origin-Resource-Policy' => 'same-origin',
            'Cache-Control' => 'no-store',
        ];
        // Versions de test (0.x) : jamais indexées (faisabilité S4). Disparaît seul en 1.0.
        if (self::isTestVersion($version)) {
            $headers['X-Robots-Tag'] = 'noindex, nofollow';
        }
        // HSTS seulement quand la page est réellement servie en HTTPS (sinon ignoré, voire trompeur).
        if ($https) {
            $headers['Strict-Transport-Security'] = 'max-age=31536000';
        }

        return $headers;
    }

    /** @return array<string, string> */
    public static function forApi(bool $https, string $version): array
    {
        return self::common($https, $version) + ['Content-Security-Policy' => self::CSP_API];
    }

    /**
     * install.php : page sans JavaScript, styles en ligne autorisés par un nonce à usage unique.
     *
     * @return array<string, string>
     */
    public static function forInstaller(bool $https, string $version, string $nonce): array
    {
        if (preg_match('#^[A-Za-z0-9+/]{16,}={0,2}$#', $nonce) !== 1) {
            throw new \InvalidArgumentException('Nonce CSP invalide.');
        }

        return self::common($https, $version) + [
            'Content-Security-Policy' => "default-src 'none'; style-src 'nonce-" . $nonce . "'; img-src 'self' data:; "
                . "form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
        ];
    }

    public static function newNonce(): string
    {
        return base64_encode(random_bytes(16));
    }

    /** Pose les en-têtes de l'API. Appelé par public/api/index.php avant tout traitement. */
    public static function sendForApi(): void
    {
        self::send(self::forApi(Request::isHttps(), self::currentVersion()));
    }

    /**
     * Pose les en-têtes de l'installeur et renvoie le nonce CSP de la page.
     * Appelé par public/install.php avant tout traitement.
     */
    public static function sendForInstaller(): string
    {
        $nonce = self::newNonce();
        self::send(self::forInstaller(Request::isHttps(), self::currentVersion(), $nonce));

        return $nonce;
    }

    /** @param array<string, string> $headers */
    public static function send(array $headers): void
    {
        if (headers_sent()) {
            return;
        }
        header_remove('X-Powered-By');
        foreach ($headers as $name => $value) {
            header($name . ': ' . $value);
        }
    }

    public static function isTestVersion(string $version): bool
    {
        return preg_match('/^0\./', trim($version)) === 1;
    }

    private static function currentVersion(): string
    {
        $file = (defined('APP_ROOT') ? APP_ROOT : dirname(__DIR__, 2)) . '/VERSION';
        $version = is_file($file) ? trim((string) @file_get_contents($file)) : '';

        return $version !== '' ? $version : '0.0.0';
    }
}
