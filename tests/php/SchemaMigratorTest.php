<?php

declare(strict_types=1);

use App\SchemaMigrator;

return [
    'découpe, ignore les commentaires et les lignes vides' => function (): void {
        $sql = "-- schema_version: 3\n-- commentaire\n\nCREATE TABLE IF NOT EXISTS a (\n  id INT, -- pas un commentaire de ligne entière\n  -- commentaire interne\n  v TEXT\n);\n\nALTER TABLE a ADD COLUMN IF NOT EXISTS b INT;\n";
        $parts = SchemaMigrator::split($sql);
        assertSame(2, count($parts));
        assertTrue(str_starts_with($parts[0], 'CREATE TABLE IF NOT EXISTS a ('));
        assertTrue(!str_ends_with($parts[0], ';'));
        assertTrue(!str_contains($parts[0], 'commentaire interne'));
        assertSame('ALTER TABLE a ADD COLUMN IF NOT EXISTS b INT', $parts[1]);
        assertSame(3, SchemaMigrator::version($sql));
    },
    'un « ; » en milieu de ligne ne coupe pas' => function (): void {
        $parts = SchemaMigrator::split("INSERT INTO t VALUES ('a;b');\n");
        assertSame(["INSERT INTO t VALUES ('a;b')"], $parts);
    },
    'schema.sql réel : idempotent et crée settings' => function (): void {
        $sql = (string) file_get_contents(APP_ROOT . '/database/schema.sql');
        assertSame(3, SchemaMigrator::version($sql));
        $parts = SchemaMigrator::split($sql);
        assertTrue(count($parts) >= 1);
        foreach ($parts as $p) {
            assertTrue(
                preg_match('/^(CREATE TABLE IF NOT EXISTS|CREATE INDEX IF NOT EXISTS|ALTER TABLE \w+ ADD COLUMN IF NOT EXISTS)/i', $p) === 1,
                'instruction non idempotente : ' . strtok($p, "\n")
            );
            assertTrue(preg_match('/\b(DROP|TRUNCATE)\b/i', $p) !== 1, 'DROP/TRUNCATE interdit');
        }
        foreach (['settings', 'users', 'webhooks', 'messages', 'login_attempts', 'signup_attempts', 'tracked_messages'] as $table) {
            assertTrue(str_contains($sql, 'CREATE TABLE IF NOT EXISTS ' . $table), 'table manquante : ' . $table);
        }
        assertTrue(substr_count($sql, 'ON DELETE CASCADE') === 3, 'webhooks, messages et tracked_messages : cascade depuis users');
    },
    'rejeu deux fois sur une vraie base (DB_*)' => function (): void {
        $name = getenv('DB_NAME');
        if (!is_string($name) || $name === '') {
            throw new SkipTest('DB_* absentes');
        }
        $pdo = (new App\Database(App\Config::load(APP_ROOT)))->pdo();
        SchemaMigrator::apply($pdo);
        SchemaMigrator::apply($pdo);
        App\Installation::setSetting($pdo, 'test_dwm', 'a');
        App\Installation::setSetting($pdo, 'test_dwm', 'b');
        assertSame('b', App\Installation::getSetting($pdo, 'test_dwm'));
        $pdo->exec("DELETE FROM settings WHERE name = 'test_dwm'");
    },
    'ensureUpToDate : rejoue si la version diffère, puis ne fait plus rien (DB_*)' => function (): void {
        $name = getenv('DB_NAME');
        if (!is_string($name) || $name === '') {
            throw new SkipTest('DB_* absentes');
        }
        $pdo = (new App\Database(App\Config::load(APP_ROOT)))->pdo();
        SchemaMigrator::apply($pdo);
        $previous = App\Installation::getSetting($pdo, 'schema_version');
        $expected = (string) SchemaMigrator::version((string) file_get_contents(SchemaMigrator::defaultFile()));
        try {
            App\Installation::setSetting($pdo, 'schema_version', '0');
            assertTrue(SchemaMigrator::ensureUpToDate($pdo), 'devait rejouer');
            assertSame($expected, App\Installation::getSetting($pdo, 'schema_version'));
            assertTrue(!SchemaMigrator::ensureUpToDate($pdo), 'ne devait rien faire');
            // le verrou est bien libéré
            assertSame('1', (string) $pdo->query("SELECT IS_FREE_LOCK('dwm_schema')")->fetchColumn());
        } finally {
            if ($previous === null) {
                $pdo->exec("DELETE FROM settings WHERE name = 'schema_version'");
            } else {
                App\Installation::setSetting($pdo, 'schema_version', $previous);
            }
        }
    },
];
