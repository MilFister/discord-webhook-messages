<?php

/**
 * Lanceur de tests sans dépendance : php tests/run.php
 * Chaque tests/php/*Test.php renvoie un tableau « nom => fonction ». Une fonction qui
 * lève une exception échoue ; une SkipTest l'ignore. Code de sortie 1 s'il y a un échec.
 */

declare(strict_types=1);

define('APP_ROOT', dirname(__DIR__));
require APP_ROOT . '/src/bootstrap.php';

final class SkipTest extends RuntimeException
{
}

function assertSame(mixed $expected, mixed $actual, string $message = ''): void
{
    if ($expected !== $actual) {
        throw new RuntimeException(($message !== '' ? $message . ' — ' : '') . 'attendu ' . var_export($expected, true) . ', obtenu ' . var_export($actual, true));
    }
}

function assertTrue(bool $condition, string $message = 'condition fausse'): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

/** Crée un dossier racine temporaire (VERSION + éventuel config.local.php) ; renvoie son chemin. */
function makeTempRoot(?string $localConfig = null): string
{
    $dir = sys_get_temp_dir() . '/dwm-test-' . bin2hex(random_bytes(6));
    mkdir($dir . '/config', 0777, true);
    mkdir($dir . '/storage', 0777, true);
    file_put_contents($dir . '/VERSION', "0.1.0\n");
    if ($localConfig !== null) {
        file_put_contents($dir . '/config/config.local.php', $localConfig);
    }

    return $dir;
}

/** Fixe ou retire des variables d'environnement ; renvoie l'état précédent. */
function setEnv(array $vars): array
{
    $previous = [];
    foreach ($vars as $name => $value) {
        $old = getenv($name);
        $previous[$name] = $old === false ? null : $old;
        putenv($value === null ? $name : $name . '=' . $value);
    }

    return $previous;
}

// Doubles en mémoire des tests de comptes (dépôts, horloge, session, client).
foreach (glob(__DIR__ . '/php/Doubles/*.php') ?: [] as $double) {
    require_once $double;
}

/** Valeur d'une variable d'environnement TELLE QUE DONNÉE à php tests/run.php (chaque test part d'un environnement vide). */
function realEnv(string $name): ?string
{
    return $GLOBALS['realEnv'][$name] ?? null;
}

$files = glob(__DIR__ . '/php/*Test.php') ?: [];
sort($files);
$passed = $failed = $skipped = 0;
$cleanEnv = ['DB_HOST' => null, 'DB_NAME' => null, 'DB_USER' => null, 'DB_PASSWORD' => null, 'DB_PORT' => null, 'MILFORGE_BASE_PATH' => null];
$realEnv = [];
foreach (array_keys($cleanEnv) as $n) {
    $v = getenv($n);
    $realEnv[$n] = $v === false ? null : $v;
}

foreach ($files as $file) {
    $tests = require $file;
    foreach ($tests as $name => $test) {
        setEnv($cleanEnv); // chaque test part d'un environnement vide
        try {
            $test();
            $passed++;
            echo "  ok      " . basename($file, '.php') . ' : ' . $name . "\n";
        } catch (SkipTest $e) {
            $skipped++;
            echo "  ignoré  " . basename($file, '.php') . ' : ' . $name . ' (' . $e->getMessage() . ")\n";
        } catch (Throwable $e) {
            $failed++;
            echo "  ÉCHEC   " . basename($file, '.php') . ' : ' . $name . ' — ' . $e->getMessage() . "\n";
        }
    }
}
setEnv($realEnv);

echo "\n$passed réussi(s), $failed échec(s), $skipped ignoré(s)\n";
exit($failed > 0 ? 1 : 0);
