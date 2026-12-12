<?php

/**
 * Lot 7 (§ 19) : route publique « legal » et purge RGPD des comptes inactifs depuis 24 mois.
 * Les scénarios de purge tournent en mémoire, puis sur MariaDB si DB_* est donné (sinon ils sont ignorés).
 */

declare(strict_types=1);

use App\Config;
use App\Http\Api;
use App\InactiveAccountPurger;
use App\Installation;
use App\SchemaMigrator;
use Tests\Doubles\TestEnv;

/** Date « Y-m-d H:i:s » décalée par rapport à l'horloge du test. */
$at = static fn (TestEnv $e, string $delta): string => $e->services->clock->now()->modify($delta)->format('Y-m-d H:i:s');
$purger = static fn (TestEnv $e): InactiveAccountPurger => $e->services->inactivePurger() ?? throw new RuntimeException('purge indisponible');
$seed = static function (TestEnv $e, string $lastSeen): int {
    $name = $e->username();
    $e->account($name);
    $id = $e->userId($name);
    $e->seedWebhook($id, 'Hook', 'https://discord.com/api/webhooks/123456789012345678/' . bin2hex(random_bytes(20)));
    $e->seedMessage($id, 'Modèle', '{"content":"bonjour"}');
    $e->setLastSeen($id, $lastSeen);

    return $id;
};

/** @var array<string, callable(TestEnv): void> $scenarios */
$scenarios = [
    'purge : 24 mois moins 1 jour conservé, 24 mois plus 1 jour supprimé avec ses données' => function (TestEnv $e) use ($at, $purger, $seed): void {
        $e->resetPurgeSlot();
        $keep = $seed($e, $at($e, '-24 months +1 day'));
        $drop = $seed($e, $at($e, '-24 months -1 day'));
        $deleted = $purger($e)->runIfDue();
        assertTrue($deleted >= 1, 'au moins le compte périmé est supprimé');
        assertSame(1, $e->rowsFor('users', $keep));
        assertSame(1, $e->rowsFor('webhooks', $keep));
        assertSame(1, $e->rowsFor('messages', $keep));
        assertSame(0, $e->rowsFor('users', $drop));
        assertSame(0, $e->rowsFor('webhooks', $drop));
        assertSame(0, $e->rowsFor('messages', $drop));
        assertSame(0, $e->rowsFor('tracked_messages', $drop));
    },
    'purge : une seule fois par 24 h' => function (TestEnv $e) use ($at, $purger, $seed): void {
        $e->resetPurgeSlot();
        $first = $seed($e, $at($e, '-30 months'));
        assertTrue($purger($e)->runIfDue() >= 1);
        assertSame(0, $e->rowsFor('users', $first));
        // Un autre compte périmé apparaît : la purge ne repasse pas avant 24 h.
        $second = $seed($e, $at($e, '-30 months'));
        assertSame(0, $purger($e)->runIfDue(), 'deuxième passage le même jour : rien');
        assertSame(1, $e->rowsFor('users', $second));
        if ($e->clock !== null) { // horloge réglable (mémoire) : le lendemain, la purge repasse
            $e->clock->advance(86400 - 1);
            assertSame(0, $purger($e)->runIfDue(), '23 h 59 min 59 s plus tard : toujours rien');
            $e->clock->advance(1);
            assertSame(1, $purger($e)->runIfDue(), '24 h plus tard : la purge repasse');
            assertSame(0, $e->rowsFor('users', $second));
        }
    },
    'purge : déclenchée par la route « moi », sans jamais la faire échouer' => function (TestEnv $e) use ($at, $seed): void {
        $e->resetPurgeSlot();
        $old = $seed($e, $at($e, '-25 months'));
        $r = $e->client()->get('moi');
        assertSame(200, $r->status);
        assertSame(true, $r->body['data']['accounts_available']);
        assertSame(0, $e->rowsFor('users', $old));
    },
    'purge : un compte actif connecté n\'est pas touché' => function (TestEnv $e) use ($purger): void {
        $e->resetPurgeSlot();
        $name = $e->username();
        $c = $e->account($name);
        $purger($e)->runIfDue();
        assertSame(1, $e->rowsFor('users', $e->userId($name)));
        assertSame(true, $c->get('moi')->body['data']['authenticated']);
    },
];

$tests = [
    'legal : sans base configurée, valeurs vides et aucune erreur' => function (): void {
        $r = Api::dispatch('GET', 'legal', Config::load(makeTempRoot()));
        assertSame(200, $r->status);
        assertSame(true, $r->body['ok']);
        assertSame(['publisher_name' => '', 'contact_email' => ''], $r->body['data']);
    },
    'legal : base injoignable, valeurs vides sans fuite d\'identifiants' => function (): void {
        setEnv(['DB_HOST' => '127.0.0.1', 'DB_PORT' => '1', 'DB_NAME' => 'nom_secret', 'DB_USER' => 'util_secret', 'DB_PASSWORD' => 'mdp_secret']);
        $r = Api::dispatch('GET', 'legal', Config::load(makeTempRoot()));
        assertSame(200, $r->status);
        assertSame(['publisher_name' => '', 'contact_email' => ''], $r->body['data']);
        foreach (['nom_secret', 'util_secret', 'mdp_secret'] as $s) {
            assertTrue(!str_contains($r->json(), $s), "« $s » fuite dans la réponse");
        }
    },
    'legal : lecture seule, POST refusé (405)' => function (): void {
        $r = Api::dispatch('POST', 'legal', Config::load(makeTempRoot()));
        assertSame(405, $r->status);
        assertSame('GET', $r->headers['Allow']);
    },
    'legal : renvoie les valeurs de settings (MariaDB)' => function (): void {
        $name = realEnv('DB_NAME');
        if ($name === null || $name === '') {
            throw new SkipTest('DB_* non défini : test MariaDB ignoré');
        }
        setEnv(['DB_HOST' => realEnv('DB_HOST'), 'DB_NAME' => $name, 'DB_USER' => realEnv('DB_USER'), 'DB_PASSWORD' => realEnv('DB_PASSWORD'), 'DB_PORT' => realEnv('DB_PORT')]);
        $config = Config::load(makeTempRoot());
        $pdo = (new App\Database($config))->pdo();
        SchemaMigrator::apply($pdo);
        $before = [Installation::getSetting($pdo, 'publisher_name'), Installation::getSetting($pdo, 'contact_email')];
        try {
            Installation::setSetting($pdo, 'publisher_name', 'Éditeur <b>test</b>');
            Installation::setSetting($pdo, 'contact_email', 'contact@exemple.fr');
            $r = Api::dispatch('GET', 'legal', $config);
            assertSame(['publisher_name' => 'Éditeur <b>test</b>', 'contact_email' => 'contact@exemple.fr'], $r->body['data']);
        } finally {
            foreach (['publisher_name' => $before[0], 'contact_email' => $before[1]] as $k => $v) {
                if ($v === null) {
                    $pdo->exec("DELETE FROM settings WHERE name = '$k'");
                } else {
                    Installation::setSetting($pdo, $k, $v);
                }
            }
        }
    },
    'purge : dépôt des réglages absent, la purge ne fait rien et ne lève rien' => function (): void {
        $e = TestEnv::memory();
        $services = new App\Services(
            $e->services->users, $e->services->attempts, $e->services->webhooks, $e->services->messages, $e->services->trackedMessages,
            $e->services->clock, null, $e->services->hasher, $e->services->transaction(),
        );
        assertSame(null, $services->inactivePurger());
    },
    'purge : une panne du dépôt est journalisée sans lever d\'exception' => function (): void {
        $e = TestEnv::memory();
        $broken = new class implements App\Repository\SettingsRepository {
            public function claim(string $name, DateTimeImmutable $now, int $seconds): bool
            {
                throw new PDOException('secret-utilisateur');
            }
        };
        $log = tempnam(sys_get_temp_dir(), 'dwm-log');
        $old = ini_set('error_log', $log);
        try {
            assertSame(0, (new InactiveAccountPurger($e->services->users, $broken, $e->services->clock))->runIfDue());
        } finally {
            ini_set('error_log', (string) $old);
        }
        $content = (string) file_get_contents($log);
        unlink($log);
        assertTrue(str_contains($content, 'PDOException'));
        assertTrue(!str_contains($content, 'secret-utilisateur'), 'le message de l\'exception n\'est pas journalisé');
    },
];

/** Connexion MariaDB d'après l'environnement du lanceur ; saute le test sinon (comme AccountTest.php). */
$pdoFor = static function (): PDO {
    $name = realEnv('DB_NAME');
    if ($name === null || $name === '') {
        throw new SkipTest('DB_* non défini : test MariaDB ignoré');
    }
    $previous = setEnv(['DB_HOST' => realEnv('DB_HOST'), 'DB_NAME' => $name, 'DB_USER' => realEnv('DB_USER'), 'DB_PASSWORD' => realEnv('DB_PASSWORD'), 'DB_PORT' => realEnv('DB_PORT')]);
    try {
        $pdo = (new App\Database(Config::load(makeTempRoot())))->pdo();
    } finally {
        setEnv($previous);
    }
    SchemaMigrator::apply($pdo);

    return $pdo;
};

foreach ($scenarios as $name => $scenario) {
    $tests[$name . ' (mémoire)'] = function () use ($scenario): void {
        $scenario(TestEnv::memory());
    };
    $tests[$name . ' (MariaDB)'] = function () use ($scenario, $pdoFor): void {
        $env = TestEnv::pdo($pdoFor());
        try {
            $scenario($env);
        } finally {
            $env->cleanup();
        }
    };
}

return $tests;
