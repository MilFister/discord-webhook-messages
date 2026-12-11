<?php

declare(strict_types=1);

namespace App\Install;

/**
 * Écrit config/config.local.php (docs/architecture.md, § 3.4) : var_export() d'un tableau,
 * donc une valeur saisie ne peut jamais devenir du code ; écriture atomique.
 */
final class ConfigWriter
{
    /**
     * @param array{host: string, port: int, name: string, user: string, password: string}|null $db null si les accès viennent de l'environnement
     * @throws \RuntimeException
     */
    public static function write(string $root, ?array $db, string $key, string $basePath): void
    {
        $data = [];
        if ($db !== null) {
            $data['db'] = $db;
        }
        $data['app'] = ['key' => $key, 'base_path' => $basePath];

        $content = "<?php\n\n// Écrit par install.php. Contient des secrets : ne jamais publier ce fichier.\n\n"
            . "declare(strict_types=1);\n\n"
            . "if (!defined('APP_ROOT')) {\n    http_response_code(404);\n    exit;\n}\n\n"
            . 'return ' . var_export($data, true) . ";\n";

        $dir = $root . '/config';
        $tmp = @tempnam($dir, '.cfg');
        if ($tmp === false) {
            throw new \RuntimeException('Écriture impossible dans config/.');
        }
        @chmod($tmp, 0600);
        if (@file_put_contents($tmp, $content) === false || !@rename($tmp, $dir . '/config.local.php')) {
            @unlink($tmp);
            throw new \RuntimeException('Écriture de la configuration impossible.');
        }
        @chmod($dir . '/config.local.php', 0600);
    }

    public static function generateKey(): string
    {
        return base64_encode(random_bytes(SODIUM_CRYPTO_SECRETBOX_KEYBYTES));
    }
}
