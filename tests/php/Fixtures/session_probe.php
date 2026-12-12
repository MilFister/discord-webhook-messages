<?php

/**
 * Sonde lancée dans un processus à part par AccountTest : ouvre une vraie session PHP et décrit
 * les paramètres du cookie et les fichiers créés. Arguments : racine temporaire, « https » ou « http », URI.
 */

declare(strict_types=1);

define('APP_ROOT', dirname(__DIR__, 3));
require APP_ROOT . '/src/bootstrap.php';

[, $root, $scheme, $uri] = $argv;
$_SERVER['REQUEST_URI'] = $uri;
$_SERVER['SCRIPT_NAME'] = '/api/index.php';
if ($scheme === 'https') {
    $_SERVER['HTTPS'] = 'on';
}
$config = App\Config::load($root);
$store = new App\Auth\PhpSessionStore($config);
$store->create();
$store->set('uid', 1);
$first = session_id();
$store->regenerate();
$store->set('csrf', 'x');
$second = session_id();
// La CLI ne garde pas les en-têtes : on lit les paramètres que PHP appliquera au Set-Cookie.
$cookie = session_get_cookie_params() + ['name' => session_name()];
$store->close();
$files = array_map('basename', glob($root . '/storage/sessions/sess_*') ?: []);
echo json_encode([
    'cookie' => $cookie,
    'regenerated' => $first !== $second,
    'files' => $files,
    'second' => $second,
    'htaccess' => is_file($root . '/storage/sessions/.htaccess'),
]);
