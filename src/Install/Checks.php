<?php

declare(strict_types=1);

namespace App\Install;

/**
 * Étape 1 : vérification de l'hébergement (docs/architecture.md, § 8.2).
 * Chaque point : statut « ok » (vert), « warn » (orange, non bloquant) ou « bad » (rouge, bloquant).
 */
final class Checks
{
    public const MIN_PHP = '8.2.0';

    /** @return list<array{status: string, title: string, text: string}> */
    public static function run(string $root): array
    {
        $items = [];

        // PHP
        $version = PHP_MAJOR_VERSION . '.' . PHP_MINOR_VERSION;
        if (version_compare(PHP_VERSION, self::MIN_PHP, '<')) {
            $items[] = self::item('bad', 'PHP ' . $version, 'Version trop ancienne : PHP 8.2 ou plus est demandé (8.5 conseillé). Changez la version de PHP dans cPanel, rubrique « Sélectionner la version de PHP ».');
        } elseif (version_compare(PHP_VERSION, '8.5.0', '<')) {
            $items[] = self::item('warn', 'PHP ' . $version, 'Version suffisante (8.2 ou plus demandé), mais PHP 8.5 est conseillé.');
        } else {
            $items[] = self::item('ok', 'PHP ' . $version, 'Version suffisante (8.2 ou plus demandé, 8.5 conseillé).');
        }

        // Extensions
        $extensions = [
            'pdo_mysql' => 'Accès à la base MySQL (PDO)',
            'sodium' => 'Chiffrement (sodium)',
            'json' => 'Format JSON',
            'mbstring' => 'Textes multi-octets (mbstring)',
        ];
        foreach ($extensions as $name => $label) {
            $items[] = extension_loaded($name)
                ? self::item('ok', $label, 'Extension présente.')
                : self::item('bad', $label, 'Extension « ' . $name . ' » absente. Activez-la dans cPanel, rubrique « Sélectionner la version de PHP » > Extensions.');
        }

        // Droits d'écriture
        foreach (['storage' => 'Dossier storage/ (journaux, sessions, verrou)', 'config' => 'Dossier config/ (fichier de configuration)'] as $dir => $label) {
            $path = $root . '/' . $dir;
            $items[] = is_dir($path) && is_writable($path)
                ? self::item('ok', $label, 'Le dossier est accessible en écriture.')
                : self::item('bad', $label, 'Le dossier est absent ou non inscriptible. Donnez-lui les droits d\'écriture (755 ou 775) depuis le gestionnaire de fichiers de cPanel.');
        }

        // HTTPS
        $items[] = self::httpsItem();

        // Configuration hors du site public
        $items[] = self::configLocationItem($root);

        return $items;
    }

    /** @param list<array{status: string, title: string, text: string}> $items */
    public static function hasBlocker(array $items): bool
    {
        foreach ($items as $item) {
            if ($item['status'] === 'bad') {
                return true;
            }
        }

        return false;
    }

    public static function isHttps(): bool
    {
        $https = $_SERVER['HTTPS'] ?? '';
        if (is_string($https) && $https !== '' && strtolower($https) !== 'off') {
            return true;
        }
        $proto = $_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '';
        if (is_string($proto) && strtolower(trim(explode(',', $proto)[0])) === 'https') {
            return true;
        }

        return ($_SERVER['SERVER_PORT'] ?? '') === '443';
    }

    public static function isLocalRequest(): bool
    {
        $host = strtolower((string) ($_SERVER['SERVER_NAME'] ?? ''));
        $addr = (string) ($_SERVER['REMOTE_ADDR'] ?? '');

        return in_array($host, ['localhost', '127.0.0.1', '[::1]', '::1'], true)
            && in_array($addr, ['127.0.0.1', '::1'], true);
    }

    /** @return array{status: string, title: string, text: string} */
    private static function httpsItem(): array
    {
        if (self::isHttps()) {
            return self::item('ok', 'HTTPS', 'Votre site est bien en connexion sécurisée.');
        }
        if (self::isLocalRequest()) {
            return self::item('warn', 'HTTPS', 'Vous travaillez en local (adresse 127.0.0.1) : ce n\'est pas bloquant ici. Sur o2switch, activez le certificat gratuit (AutoSSL) avant d\'installer.');
        }

        return self::item('warn', 'HTTPS', 'Le site n\'est pas en connexion sécurisée : le mot de passe de la base circulerait en clair. Activez le certificat gratuit (AutoSSL) dans cPanel et rouvrez cette page en https://.');
    }

    /** @return array{status: string, title: string, text: string} */
    private static function configLocationItem(string $root): array
    {
        $title = 'Dossier de configuration hors du site public';
        $config = realpath($root . '/config');
        $docRoot = isset($_SERVER['DOCUMENT_ROOT']) && is_string($_SERVER['DOCUMENT_ROOT']) ? realpath($_SERVER['DOCUMENT_ROOT']) : false;

        if ($config === false || !is_writable($config)) {
            return self::item('bad', $title, 'Impossible d\'écrire dans config/ : l\'installation ne peut pas enregistrer la configuration.');
        }
        if ($docRoot !== false && ($config === $docRoot || str_starts_with($config . '/', $docRoot . '/'))) {
            return self::item('warn', $title, 'Pas possible ici. Ce n\'est pas grave : le fichier sera placé dans le site, protégé par une règle d\'accès, et nous vérifierons qu\'il est bien inaccessible.');
        }

        return self::item('ok', $title, 'Le fichier de configuration sera écrit hors du site public.');
    }

    /** @return array{status: string, title: string, text: string} */
    private static function item(string $status, string $title, string $text): array
    {
        return ['status' => $status, 'title' => $title, 'text' => $text];
    }
}
