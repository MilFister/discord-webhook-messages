<?php

/**
 * Durcissement de la sécurité des comptes (lot 5, audit de sécurité) : chaque correction a son test ici.
 * Voir docs/securite.md, § 10.
 */

declare(strict_types=1);

use App\Auth\PasswordHasher;
use App\Http\Api;
use App\Http\Guard;
use App\Repository\UserRepository;
use App\Security\IpHasher;
use App\Security\RateLimiter;
use App\Services;
use Tests\Doubles\FixedClock;
use Tests\Doubles\MemoryAttemptRepository;
use Tests\Doubles\MemoryStore;
use Tests\Doubles\MemoryUserRepository;
use Tests\Doubles\TestClient;
use Tests\Doubles\TestEnv;

/**
 * Dépôt d'utilisateurs espion : compte les appels et peut lancer une requête « simultanée » au milieu
 * d'une autre (juste avant la vérification du mot de passe, ou juste avant la création du compte).
 */
final class EspionUtilisateurs implements UserRepository
{
    public int $findByKey = 0;
    public int $create = 0;
    /** @var (\Closure(): void)|null */
    public ?\Closure $pendantFindByKey = null;
    /** @var (\Closure(): void)|null */
    public ?\Closure $pendantCreate = null;

    public function __construct(private readonly UserRepository $inner)
    {
    }

    public function create(string $username, string $usernameKey, string $passwordHash, string $theme, \DateTimeImmutable $now): ?int
    {
        $this->create++;
        if ($this->pendantCreate !== null) {
            ($this->pendantCreate)();
        }

        return $this->inner->create($username, $usernameKey, $passwordHash, $theme, $now);
    }

    public function findByKey(string $usernameKey): ?array
    {
        $this->findByKey++;
        if ($this->pendantFindByKey !== null) {
            ($this->pendantFindByKey)();
        }

        return $this->inner->findByKey($usernameKey);
    }

    public function findById(int $id): ?array
    {
        return $this->inner->findById($id);
    }

    public function changePassword(int $id, string $passwordHash, \DateTimeImmutable $now): int
    {
        return $this->inner->changePassword($id, $passwordHash, $now);
    }

    public function rehash(int $id, string $passwordHash): void
    {
        $this->inner->rehash($id, $passwordHash);
    }

    public function setTheme(int $id, string $theme, \DateTimeImmutable $now): void
    {
        $this->inner->setTheme($id, $theme, $now);
    }

    public function touchLastSeen(int $id, \DateTimeImmutable $now): void
    {
        $this->inner->touchLastSeen($id, $now);
    }

    public function delete(int $id): bool
    {
        return $this->inner->delete($id);
    }

    public function deleteInactiveBefore(\DateTimeImmutable $cutoff): int
    {
        return $this->inner->deleteInactiveBefore($cutoff);
    }
}

/** Environnement en mémoire dont le dépôt d'utilisateurs est espionné. @return array{TestEnv, EspionUtilisateurs} */
function envEspionne(): array
{
    $e = TestEnv::memory();
    $s = $e->services;
    $espion = new EspionUtilisateurs($s->users);
    $e->services = new Services($espion, $s->attempts, $s->webhooks, $s->messages, $s->trackedMessages, $s->clock, $s->cipher, $s->hasher, $s->transaction());

    return [$e, $espion];
}

$PW = TestEnv::PASSWORD;

return [
    'limites : une réservation au-delà de 5 essais est refusée, même sans contrôle préalable' => function (): void {
        $store = new MemoryStore();
        $limiter = new RateLimiter(new MemoryAttemptRepository($store), new FixedClock(), new IpHasher());
        // Six requêtes simultanées : toutes ont passé loginBlockedUntil() avant qu'aucune ne soit notée.
        for ($i = 1; $i <= 6; $i++) {
            assertSame(null, $limiter->loginBlockedUntil('cible', '10.0.0.' . $i));
        }
        for ($i = 1; $i <= 5; $i++) {
            assertSame(null, $limiter->reserveLogin('cible', '10.0.0.' . $i), 'réservation ' . $i);
        }
        assertTrue($limiter->reserveLogin('cible', '10.0.0.6') !== null, 'la 6e réservation dépasse la limite');
        // Même chose par IP, en changeant d'identifiant à chaque essai.
        for ($i = 1; $i <= 5; $i++) {
            assertSame(null, $limiter->reserveLogin('autre-' . $i, '10.9.9.9'));
        }
        assertTrue($limiter->reserveLogin('autre-6', '10.9.9.9') !== null, 'la 6e réservation de la même IP dépasse la limite');
        // Inscriptions : 5 par IP, la 6e réservation est refusée.
        for ($i = 1; $i <= 5; $i++) {
            assertSame(null, $limiter->reserveSignup('10.1.1.1'));
        }
        assertTrue($limiter->reserveSignup('10.1.1.1') !== null);
    },
    'connexion : des requêtes simultanées ne vérifient jamais plus de 5 mots de passe par quart d\'heure' => function () use ($PW): void {
        [$e, $espion] = envEspionne();
        $name = $e->username();
        $e->account($name);
        $attaquant = $e->client();
        $login = static fn (TestClient $c, string $pw) => $c->post('compte-connexion', ['username' => strtoupper($name), 'password' => $pw]);
        for ($i = 1; $i <= 4; $i++) {
            assertSame(401, $login($attaquant, 'faux ' . $i)->status);
        }
        $avant = $espion->findByKey;
        // Rafale : chaque requête en lance une autre (d'une autre IP) juste avant de vérifier son mot de passe,
        // comme dix requêtes parallèles qui passent toutes le contrôle de limite avant qu'aucune ne soit notée.
        $statuts = [];
        $profondeur = 0;
        $espion->pendantFindByKey = function () use (&$profondeur, &$statuts, $e, $login): void {
            if ($profondeur >= 10) {
                return;
            }
            $profondeur++;
            $statuts[] = $login($e->client(), 'faux parallèle ' . $profondeur)->status;
        };
        $dernier = $login($attaquant, 'faux 5');
        $espion->pendantFindByKey = null;
        assertSame(1, $espion->findByKey - $avant, 'une seule vérification de plus (la 5e) : les requêtes parallèles sont refusées avant');
        assertSame([429], array_values(array_unique($statuts)), 'toutes les requêtes parallèles répondent 429');
        assertSame(429, $dernier->status, 'le 5e échec répond 429');
        assertSame(429, $login($e->client(), $PW)->status, 'même le bon mot de passe attend la fin du blocage');
    },
    'mot de passe actuel : la réservation est effacée par un succès, comme une connexion' => function () use ($PW): void {
        $e = TestEnv::memory();
        $c = $e->account();
        for ($i = 1; $i <= 3; $i++) {
            assertSame(401, $c->post('compte-mot-de-passe', ['current_password' => 'faux ' . $i, 'new_password' => 'nouveau mot de passe'])->status);
        }
        assertSame(3, count($e->store->login));
        assertSame(200, $c->post('compte-mot-de-passe', ['current_password' => $PW, 'new_password' => 'nouveau mot de passe'])->status);
        assertSame(0, count($e->store->login), 'plus aucun échec ni réservation après le succès');
    },
    'inscription : des requêtes simultanées ne créent jamais plus de 5 comptes par IP en 24 h' => function () use ($PW): void {
        [$e, $espion] = envEspionne();
        $c = $e->client();
        $inscrire = static fn (string $nom) => $c->post('compte-inscription', ['username' => $nom, 'password' => $PW, 'accept_terms' => true, 'honeypot' => '']);
        for ($i = 1; $i <= 4; $i++) {
            assertSame(201, $inscrire($e->username())->status);
        }
        // Chaque inscription en lance une autre (même IP) juste avant de créer son compte.
        $statuts = [];
        $profondeur = 0;
        $espion->pendantCreate = function () use (&$profondeur, &$statuts, $e, $inscrire): void {
            if ($profondeur >= 10) {
                return;
            }
            $profondeur++;
            $statuts[] = $inscrire($e->username())->status;
        };
        $r = $inscrire($e->username());
        $espion->pendantCreate = null;
        assertSame(201, $r->status, 'la 5e inscription passe');
        assertSame([429], array_values(array_unique($statuts)), 'les inscriptions parallèles en trop répondent 429');
        assertSame(5, count($e->store->users), '5 comptes au plus pour cette IP');
    },
    'inscription : un identifiant déjà pris est refusé sans calcul de hachage et sans être compté' => function () use ($PW): void {
        [$e, $espion] = envEspionne();
        $name = $e->username();
        $e->account($name);
        $avant = $espion->create;
        $c = $e->client();
        for ($i = 0; $i < 8; $i++) {
            $r = $c->post('compte-inscription', ['username' => strtoupper($name), 'password' => $PW, 'accept_terms' => true, 'honeypot' => '']);
            assertSame(409, $r->status);
            assertSame('username_taken', $r->body['error']['code']);
        }
        assertSame($avant, $espion->create, 'aucune création tentée, donc aucun hachage calculé');
        assertSame(201, $c->post('compte-inscription', ['username' => $e->username(), 'password' => $PW, 'accept_terms' => true, 'honeypot' => ''])->status, 'les refus n\'ont pas été comptés');
    },
    'hachage : le hash factice (identifiant inconnu) suit l\'algorithme du serveur, Argon2id ou bcrypt' => function (): void {
        $argon = new PasswordHasher();
        $bcrypt = new PasswordHasher(65536, 4, true);
        assertSame('argon2id', password_get_info($argon->dummyHash())['algoName']);
        assertSame(['memory_cost' => 65536, 'time_cost' => 4, 'threads' => 1], password_get_info($argon->dummyHash())['options'], 'mêmes paramètres que les vrais comptes');
        assertSame(false, $argon->needsRehash($argon->dummyHash()));
        assertSame('bcrypt', password_get_info($bcrypt->dummyHash())['algoName']);
        assertSame(false, $bcrypt->needsRehash($bcrypt->dummyHash()), 'même coût que les vrais comptes bcrypt');
        // Le hash factice demande vraiment le calcul : un vrai compte bcrypt et un identifiant inconnu coûtent pareil.
        $vrai = $bcrypt->hash('un mot de passe solide');
        $t = hrtime(true);
        $bcrypt->verify('mauvais mot de passe', $vrai);
        $dureeVrai = hrtime(true) - $t;
        $t = hrtime(true);
        $bcrypt->verifyDummy('mauvais mot de passe');
        $dureeFactice = hrtime(true) - $t;
        assertTrue($dureeFactice > $dureeVrai / 4, 'durées comparables (factice ' . intdiv($dureeFactice, 1000000) . ' ms, vrai ' . intdiv($dureeVrai, 1000000) . ' ms)');
    },
    'conservation : les IP hachées sont effacées après 24 h (connexion) et 48 h (inscription), même sans nouvel essai' => function () use ($PW): void {
        $e = TestEnv::memory();
        $c = $e->client();
        $c->post('compte-connexion', ['username' => $e->username(), 'password' => 'faux']);
        $c->post('compte-inscription', ['username' => $e->username(), 'password' => $PW, 'accept_terms' => true, 'honeypot' => '']);
        assertSame(1, count($e->store->login));
        assertSame(1, count($e->store->signup));
        $e->clock->advance(86400 + 60);
        $e->client()->get('moi'); // simple visite d'un autre visiteur, anonyme : aucune écriture de limite
        assertSame(0, count($e->store->login), 'échec de connexion effacé après 24 h');
        assertSame(1, count($e->store->signup), 'inscription gardée jusqu\'à 48 h');
        $e->clock->advance(86400);
        $e->client()->get('moi');
        assertSame(0, count($e->store->signup), 'inscription effacée après 48 h');
    },
    'CSRF : toutes les routes POST de la table refusent une autre origine, et le jeton manquant si connecté' => function (): void {
        $routes = (new ReflectionMethod(Api::class, 'routes'))->invoke(null);
        $posts = [];
        foreach ($routes as $route => $methods) {
            if (isset($methods['POST'])) {
                $posts[$route] = $methods['POST'][2];
                assertTrue(!in_array($methods['POST'][2], [Guard::PUBLIC, Guard::DATABASE, Guard::DATABASE_SOFT], true), $route . ' : une écriture doit passer le contrôle d\'origine');
            }
            foreach (array_keys($methods) as $m) {
                assertTrue(in_array($m, ['GET', 'POST'], true), $route . ' : seules GET (lecture) et POST (écriture) existent');
            }
        }
        assertSame(21, count($posts), 'toutes les écritures du lot 5 et du lot 6 sont recensées');
        $anonymes = ['compte-inscription', 'compte-connexion'];
        $e = TestEnv::memory();
        $etrangers = [
            'autre site' => ['HTTP_ORIGIN' => 'https://evil.example', 'HTTP_SEC_FETCH_SITE' => 'cross-site'],
            'sous-domaine voisin' => ['HTTP_ORIGIN' => 'https://voisin.example.test', 'HTTP_SEC_FETCH_SITE' => 'same-site'],
            'origine null' => ['HTTP_ORIGIN' => 'null', 'HTTP_SEC_FETCH_SITE' => null],
            'Sec-Fetch-Site seul' => ['HTTP_ORIGIN' => null, 'HTTP_SEC_FETCH_SITE' => 'cross-site'],
        ];
        foreach (array_keys($posts) as $route) {
            $c = $e->account();
            foreach ($etrangers as $cas => $server) {
                $r = $c->post($route, ['id' => 1, 'name' => 'x', 'theme' => 'dark'], $server);
                assertSame(403, $r->status, $route . ' (' . $cas . ')');
                assertSame('csrf_failed', $r->body['error']['code'], $route);
            }
            $r = $c->post($route, [], ['CONTENT_TYPE' => 'text/plain'], false);
            assertSame(415, $r->status, $route . ' : formulaire HTML (text/plain) refusé');
            if (!in_array($route, $anonymes, true)) {
                $r = $c->post($route, ['id' => 1, 'name' => 'x', 'theme' => 'dark', 'confirm' => true, 'password' => TestEnv::PASSWORD], [], false);
                assertSame(403, $r->status, $route . ' : connecté, sans jeton');
                $r = $c->post($route, ['id' => 1], ['HTTP_X_CSRF_TOKEN' => str_repeat('0', 64)], false);
                assertSame(403, $r->status, $route . ' : connecté, faux jeton');
            }
            assertSame(true, $c->get('moi')->body['data']['authenticated'], $route . ' : la session a survécu à tous ces refus');
        }
    },
    'lot 6 : les routes des messages suivis sont recensées, réservées à un compte, 401 sans session, 403 sans jeton CSRF' => function (): void {
        $routes = (new ReflectionMethod(Api::class, 'routes'))->invoke(null);
        $ecritures = ['suivi-ajout', 'suivi-renommage', 'suivi-retrait', 'suivi-verification', 'suivi-lien'];
        $suivis = array_values(array_filter(array_keys($routes), static fn (string $r): bool => str_starts_with($r, 'suivi')));
        sort($suivis);
        assertSame(['suivi-ajout', 'suivi-lien', 'suivi-renommage', 'suivi-retrait', 'suivi-verification', 'suivis'], $suivis, 'toute nouvelle route de suivi doit être ajoutée ici et aux scripts externes');
        assertSame(['GET'], array_keys($routes['suivis']), 'suivis : lecture seule');
        assertSame(Guard::USER, $routes['suivis']['GET'][2]);
        foreach ($ecritures as $r) {
            assertSame(['POST'], array_keys($routes[$r]), $r . ' : POST seulement (ni PATCH, ni DELETE)');
            assertSame(Guard::USER, $routes[$r]['POST'][2], $r . ' : réservé à un compte connecté');
        }
        // Les scripts externes (aperçu, production) listent les mêmes routes.
        foreach (['tests/securite/verifier-exposition.sh', 'tests/e2e/apercu.sh'] as $script) {
            $src = (string) file_get_contents(APP_ROOT . '/' . $script);
            foreach ([...$ecritures, 'suivis'] as $r) {
                assertTrue(preg_match('/(?<![\w-])' . preg_quote($r, '/') . '(?![\w-])/', $src) === 1, $script . ' : ' . $r . ' absent');
            }
        }

        $e = TestEnv::memory();
        $anon = $e->client();
        assertSame(401, $anon->get('suivis')->status, 'GET suivis sans session');
        $c = $e->account();
        $webhook = $c->post('webhook-ajout', ['name' => 'Annonces', 'url' => 'https://discord.com/api/webhooks/223456789012345670/jeton-factice_suivis-0123456789'])->body['data']['webhook']['id'];
        $corps = [
            'suivi-ajout' => ['name' => 'Règlement', 'webhook_id' => $webhook, 'message_id' => '1203947561820334823'],
            'suivi-renommage' => ['id' => 1, 'name' => 'Autre nom'],
            'suivi-verification' => ['id' => 1],
            'suivi-lien' => ['id' => 1],
            'suivi-retrait' => ['id' => 1],
        ];
        foreach ($corps as $r => $body) {
            $refus = $anon->post($r, $body);
            assertSame(401, $refus->status, $r . ' : sans session');
            assertSame('not_authenticated', $refus->body['error']['code'], $r);
            foreach ([[[], false], [['HTTP_X_CSRF_TOKEN' => str_repeat('0', 64)], false]] as [$server, $jeton]) {
                $refus = $c->post($r, $body, $server, $jeton);
                assertSame(403, $refus->status, $r . ' : connecté, ' . ($server === [] ? 'sans jeton' : 'faux jeton'));
                assertSame('csrf_failed', $refus->body['error']['code'], $r);
            }
        }
        assertSame(0, $c->get('suivis')->body['data']['quota']['used'], 'aucun de ces refus n\'a écrit');
        // Avec la session et le jeton, les mêmes requêtes passent : les refus ci-dessus viennent bien des gardes.
        $id = $c->post('suivi-ajout', $corps['suivi-ajout'])->body['data']['suivi']['id'];
        foreach (['suivi-renommage', 'suivi-verification', 'suivi-lien', 'suivi-retrait'] as $r) {
            assertSame(200, $c->post($r, ['id' => $id] + $corps[$r])->status, $r . ' : accepté avec session et jeton');
        }
        assertSame(0, $c->get('suivis')->body['data']['quota']['used'], 'retiré de la liste');
    },
    'session : routes de compte sans session → 401, et aucune session n\'est créée pour un anonyme' => function (): void {
        $routes = (new ReflectionMethod(Api::class, 'routes'))->invoke(null);
        $e = TestEnv::memory();
        $c = $e->client();
        foreach ($routes as $route => $methods) {
            if (($methods['GET'][2] ?? null) === Guard::USER) {
                assertSame(401, $c->get($route)->status, 'GET ' . $route);
            }
            if (($methods['POST'][2] ?? null) === Guard::USER) {
                assertSame(401, $c->post($route, ['id' => 1])->status, 'POST ' . $route);
            }
        }
        assertSame(false, $c->get('moi')->body['data']['authenticated']);
        assertSame([null, null], [$c->session->get('uid'), $c->session->get('csrf')], 'rien n\'est écrit en session pour un anonyme');
    },
    'session : fixation impossible avec une vraie session PHP (identifiant inventé refusé, identifiant posé changé)' => function (): void {
        $root = makeTempRoot();
        $proc = proc_open([PHP_BINARY, __DIR__ . '/Fixtures/fixation_probe.php', $root], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, null, ['PATH' => (string) getenv('PATH')]);
        assertTrue(is_resource($proc));
        $out = (string) stream_get_contents($pipes[1]);
        proc_close($proc);
        $d = json_decode($out, true);
        assertTrue(is_array($d), 'sortie de la sonde : ' . $out);
        assertSame(false, $d['forged_resumed'], 'identifiant inventé : pas de session reprise');
        assertSame(false, $d['forged_kept'], 'identifiant inventé : jamais adopté (use_strict_mode)');
        assertSame(false, $d['forged_file'], 'identifiant inventé : aucun fichier créé à ce nom');
        assertSame(true, $d['attacker_resumed'], 'contrôle : la session valide de l\'attaquant est bien reprise avant la connexion');
        assertSame(false, $d['attacker_kept'], 'connexion : nouvel identifiant');
        assertSame(false, $d['attacker_file'], 'connexion : l\'ancien fichier de session est effacé');
        assertSame(['1', '1', '0'], [$d['strict_mode'], $d['only_cookies'], $d['trans_sid']]);
    },
    'webhook : un jeton démesuré (chiffré > 512 octets) est refusé en 422, jamais tronqué ni en 500' => function (): void {
        $e = TestEnv::memory();
        $c = $e->account();
        $long = 'discord.com/api/webhooks/12345678901234567/' . str_repeat('a', 469); // 512 caractères, sans schéma
        assertTrue(mb_strlen($long) <= 512, 'saisie acceptée par la règle commune client/serveur');
        $r = $c->post('webhook-ajout', ['name' => 'Long', 'url' => $long]);
        assertSame(422, $r->status);
        assertSame('invalid_webhook_url', $r->body['error']['code']);
        assertSame(0, count($e->store->webhooks), 'rien n\'est enregistré');
        $ok = 'https://discord.com/api/webhooks/123456789012345678/' . str_repeat('b', 400);
        assertSame(201, $c->post('webhook-ajout', ['name' => 'Assez court', 'url' => $ok])->status, 'un jeton long mais stockable passe');
    },
];
