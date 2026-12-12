<?php

/**
 * Sonde lancée dans un processus à part par SecuriteComptesTest : fixation de session impossible avec une
 * vraie session PHP. Argument : racine temporaire. Écrit un JSON de constats.
 */

declare(strict_types=1);

define('APP_ROOT', dirname(__DIR__, 3));
require APP_ROOT . '/src/bootstrap.php';

[, $root] = $argv;
$_SERVER['REQUEST_URI'] = '/api/index.php?route=compte-connexion';
$config = App\Config::load($root);
$out = [];

// 1. Identifiant inventé par un attaquant et posé dans le navigateur de la victime : refusé (use_strict_mode).
$forged = 'attaquant' . str_repeat('0', 23);
$_COOKIE[App\Auth\SessionCookie::NAME] = $forged;
$store = new App\Auth\PhpSessionStore($config);
$out['forged_resumed'] = $store->resume();
$store->create(); // ce que fait la connexion
$out['forged_kept'] = session_id() === $forged;
$out['forged_file'] = is_file($root . '/storage/sessions/sess_' . $forged);
$store->destroy();

// 2. Identifiant VALIDE de l'attaquant (sa propre session) posé chez la victime : la connexion en change.
$store = new App\Auth\PhpSessionStore($config);
$store->create();
$store->set('uid', 999);
$attacker = session_id();
$store->close();
$_COOKIE[App\Auth\SessionCookie::NAME] = $attacker;
$victim = new App\Auth\PhpSessionStore($config);
$victim->create();
$out['attacker_resumed'] = session_id() === $attacker;
$victim->regenerate(); // openSession() : nouvel identifiant, l'ancien fichier est effacé
$victim->set('uid', 1);
$out['attacker_kept'] = session_id() === $attacker;
$victim->close();
$out['attacker_file'] = is_file($root . '/storage/sessions/sess_' . $attacker);
$out['strict_mode'] = ini_get('session.use_strict_mode');
$out['only_cookies'] = ini_get('session.use_only_cookies');
$out['trans_sid'] = ini_get('session.use_trans_sid');

echo json_encode($out);
