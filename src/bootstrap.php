<?php

/**
 * Amorçage : seul fichier de src/ qui a des effets (chemins, erreurs, fuseau, autoload).
 * Voir docs/architecture.md, § 6.1.
 */

declare(strict_types=1);

if (!defined('APP_ROOT')) {
    define('APP_ROOT', dirname(__DIR__));
}

// Les erreurs ne s'affichent jamais au visiteur : journalisation seulement.
error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('display_startup_errors', '0');
ini_set('html_errors', '0');
ini_set('log_errors', '1');

$dwmLogDir = APP_ROOT . '/storage/logs';
if (is_dir($dwmLogDir) || (is_writable(APP_ROOT . '/storage') && @mkdir($dwmLogDir, 0750))) {
    if (is_writable($dwmLogDir)) {
        // Un fichier par jour : App\LogPurger efface ceux de plus de 90 jours (cahier des charges § 4).
        ini_set('error_log', $dwmLogDir . '/php-' . gmdate('Y-m-d') . '.log');
    }
}
unset($dwmLogDir);

// Tout est stocké et calculé en UTC ; l'interface convertit à l'affichage (architecture § 6.1).
date_default_timezone_set('UTC');

if (is_file(APP_ROOT . '/vendor/autoload.php')) {
    require APP_ROOT . '/vendor/autoload.php';
} else {
    // Autoloader de secours : App\Foo\Bar → src/Foo/Bar.php, et rien d'autre.
    spl_autoload_register(static function (string $class): void {
        $prefix = 'App\\';
        if (strncmp($class, $prefix, strlen($prefix)) !== 0) {
            return;
        }
        $relative = substr($class, strlen($prefix));
        if (!preg_match('/^[A-Za-z0-9_\\\\]+$/', $relative)) {
            return;
        }
        $file = APP_ROOT . '/src/' . str_replace('\\', '/', $relative) . '.php';
        if (is_file($file)) {
            require $file;
        }
    });
}
