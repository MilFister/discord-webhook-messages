<?php

declare(strict_types=1);

use App\Config;
use App\Database;

const LOCAL_CONFIG = <<<'PHP'
<?php
return ['db' => ['host' => 'fichier-host', 'port' => 3307, 'name' => 'base_fichier', 'user' => 'user_fichier', 'password' => 'mdp-fichier'],
        'app' => ['base_path' => '/depuis-fichier']];
PHP;

return [
    'sans env ni fichier : base non configurée, version lue' => function (): void {
        $c = Config::load(makeTempRoot());
        assertTrue(!$c->isDatabaseConfigured());
        assertSame('0.1.0', $c->version());
        assertSame('/', $c->basePath());
    },
    'le fichier config.local.php sert en l\'absence d\'environnement' => function (): void {
        $c = Config::load(makeTempRoot(LOCAL_CONFIG));
        assertSame('base_fichier', $c->database()['name'] ?? null);
        assertSame(3307, $c->database()['port'] ?? null);
        assertSame('/depuis-fichier/', $c->basePath());
    },
    'getenv prioritaire sur config.local.php, sans mélange' => function (): void {
        setEnv(['DB_HOST' => '127.0.0.1', 'DB_NAME' => 'base_env', 'DB_USER' => 'user_env']);
        $c = Config::load(makeTempRoot(LOCAL_CONFIG));
        assertSame(['host' => '127.0.0.1', 'port' => 3306, 'name' => 'base_env', 'user' => 'user_env', 'password' => ''], $c->database());
    },
    'DB_NAME sans DB_USER : non configurée' => function (): void {
        setEnv(['DB_NAME' => 'x']);
        assertTrue(!Config::load(makeTempRoot())->isDatabaseConfigured());
    },
    'DB_NAME sans DB_USER avec un config.local.php : non configurée, le fichier est ignoré' => function (): void {
        setEnv(['DB_NAME' => 'x']);
        $c = Config::load(makeTempRoot(LOCAL_CONFIG));
        assertTrue(!$c->isDatabaseConfigured());
        assertSame(null, $c->database());
    },
    'MILFORGE_BASE_PATH l\'emporte et est normalisé' => function (): void {
        setEnv(['MILFORGE_BASE_PATH' => 'projet']);
        assertSame('/projet/', Config::load(makeTempRoot(LOCAL_CONFIG))->basePath());
    },
    'normalisation du chemin de base' => function (): void {
        assertSame('/', Config::normalizeBasePath(''));
        assertSame('/', Config::normalizeBasePath('///'));
        assertSame('/a/b/', Config::normalizeBasePath('a//b'));
        assertSame('/a/', Config::normalizeBasePath('https://x.fr/a?q=1'));
    },
    'redact retire tous les identifiants' => function (): void {
        $db = ['host' => 'h.exemple', 'port' => 3306, 'name' => 'nombase', 'user' => 'util', 'password' => 'S3cr3t!'];
        $out = Database::redact("Access denied for user 'util'@'h.exemple' (using password: S3cr3t!) db nombase", $db);
        foreach (['util', 'S3cr3t!', 'nombase', 'h.exemple'] as $secret) {
            assertTrue(!str_contains($out, $secret), "« $secret » fuite");
        }
    },
];
