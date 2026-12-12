<?php

/**
 * Comptes, sessions, CSRF et limites (lot 5, § 17). Les scénarios reçoivent un TestEnv : ils tournent
 * en mémoire (toujours) puis sur MariaDB quand DB_* est défini, sinon ils sont sautés avec un message.
 */

declare(strict_types=1);

use App\Auth\PasswordHasher;
use App\Auth\PasswordPolicy;
use App\Auth\SessionCookie;
use App\Auth\UsernamePolicy;
use App\Config;
use App\Http\Api;
use App\Repository\Pdo\PdoDates;
use App\Security\Csrf;
use App\Security\IpHasher;
use App\SchemaMigrator;
use Tests\Doubles\TestClient;
use Tests\Doubles\TestEnv;

$PW = TestEnv::PASSWORD;
$reg = static fn (TestClient $c, string $user, array $extra = []) => $c->post('compte-inscription', $extra + [
    'username' => $user, 'password' => TestEnv::PASSWORD, 'accept_terms' => true, 'honeypot' => '',
]);
$login = static fn (TestClient $c, string $user, string $pw = TestEnv::PASSWORD) => $c->post('compte-connexion', ['username' => $user, 'password' => $pw]);

/** @var array<string, callable(TestEnv): void> $scenarios */
$scenarios = [
    'inscription : compte créé, session ouverte, jeton CSRF, mot de passe haché' => function (TestEnv $e) use ($reg): void {
        $c = $e->client();
        $name = $e->username();
        $r = $reg($c, $name, ['theme' => 'dark']);
        assertSame(201, $r->status);
        $d = $r->body['data'];
        assertSame(true, $d['authenticated']);
        assertSame($name, $d['user']['username']);
        assertSame('dark', $d['user']['theme']);
        assertSame(64, strlen($d['csrf_token']));
        assertSame(0, $d['quotas']['webhooks']['used']);
        assertSame(50, $d['quotas']['webhooks']['max']);
        assertSame(200, $d['quotas']['messages']['max']);
        assertTrue($c->session->regenerations >= 1, 'identifiant de session régénéré');
        assertTrue(!str_contains($r->json(), TestEnv::PASSWORD), 'le mot de passe ne revient jamais');
        $user = $e->services->users->findByKey($name);
        assertTrue(str_starts_with($user['password_hash'], '$argon2id$') || str_starts_with($user['password_hash'], '$2y$'));
        assertTrue($user['password_hash'] !== TestEnv::PASSWORD);
    },
    'inscription : refus d\'identifiant, de mot de passe et de conditions' => function (TestEnv $e) use ($reg): void {
        $c = $e->client();
        $name = $e->username();
        $cases = [
            [['username' => 'ab'], 422, 'invalid_username'],
            [['username' => 'é-accent'], 422, 'invalid_username'],
            [['password' => 'court'], 422, 'password_too_short'],
            [['password' => str_repeat('a', 129)], 422, 'password_too_long'],
            [['accept_terms' => false], 422, 'terms_not_accepted'],
            [['theme' => 'rose'], 422, 'invalid_theme'],
        ];
        foreach ($cases as [$override, $status, $code]) {
            $r = $reg($c, $override['username'] ?? $name, $override);
            assertSame($status, $r->status, $code);
            assertSame($code, $r->body['error']['code']);
        }
        // Mot de passe égal à l'identifiant (sans casse) : l'identifiant de test fait 12 caractères.
        $long = 't-' . bin2hex(random_bytes(5));
        $e->username(); // suivi pour le nettoyage
        $r = $reg($c, $long, ['password' => strtoupper($long)]);
        assertSame('password_same_as_username', $r->body['error']['code']);
        assertSame(null, $e->services->users->findByKey($name), 'aucun compte créé par les refus');
    },
    'inscription : identifiant unique sans tenir compte de la casse (409)' => function (TestEnv $e) use ($reg): void {
        $name = $e->username();
        $e->account($name);
        $r = $reg($e->client(), strtoupper($name));
        assertSame(409, $r->status);
        assertSame('username_taken', $r->body['error']['code']);
        assertSame('Cet identifiant est déjà pris. Choisissez-en un autre.', $r->body['error']['message']);
    },
    'inscription : champ piège rempli refusé et compté' => function (TestEnv $e) use ($reg): void {
        $c = $e->client();
        $name = $e->username();
        $r = $reg($c, $name, ['honeypot' => 'http://spam.example']);
        assertSame(400, $r->status);
        assertSame('registration_refused', $r->body['error']['code']);
        assertSame(null, $e->services->users->findByKey($name), 'aucun compte créé');
        for ($i = 0; $i < 4; $i++) {
            $reg($c, $e->username(), ['honeypot' => 'x']);
        }
        $r = $reg($c, $e->username()); // 5 essais piégés : la limite par IP est atteinte
        assertSame(429, $r->status);
    },
    'inscription : 5 comptes par IP, le 6e est refusé en 429 avec retry_at' => function (TestEnv $e) use ($reg): void {
        $c = $e->client();
        for ($i = 0; $i < 5; $i++) {
            assertSame(201, $reg($c, $e->username())->status, 'inscription ' . ($i + 1));
        }
        $r = $reg($c, $e->username());
        assertSame(429, $r->status);
        assertSame('too_many_registrations', $r->body['error']['code']);
        assertTrue(isset($r->body['error']['retry_at']) && isset($r->headers['Retry-After']));
        assertTrue(str_contains($r->body['error']['message'], 'Réessayez plus tard'));
        // Une autre IP n'est pas touchée.
        assertSame(201, $reg($e->client(), $e->username())->status);
    },
    'connexion : bonne identité, casse ignorée, session neuve' => function (TestEnv $e) use ($login): void {
        $name = $e->username();
        $e->account($name);
        $c = $e->client();
        $r = $login($c, strtoupper($name));
        assertSame(200, $r->status);
        assertSame(true, $r->body['data']['authenticated']);
        assertTrue($c->session->regenerations >= 1);
        assertSame(true, $c->get('moi')->body['data']['authenticated']);
    },
    'connexion : même message pour identifiant inconnu et mauvais mot de passe' => function (TestEnv $e) use ($login): void {
        $name = $e->username();
        $e->account($name);
        $a = $login($e->client(), $name, 'mauvais mot de passe');
        $b = $login($e->client(), $e->username(), 'mauvais mot de passe');
        assertSame(401, $a->status);
        assertSame(401, $b->status);
        assertSame($a->body['error'], $b->body['error']);
        assertSame('invalid_credentials', $a->body['error']['code']);
        assertSame(4, $a->body['error']['remaining_attempts']);
        assertTrue(str_ends_with($a->body['error']['message'], 'Il vous reste 4 essais.'));
    },
    'connexion : le 5e échec répond 429, la 6e tentative aussi (même avec le bon mot de passe)' => function (TestEnv $e) use ($login): void {
        $name = $e->username();
        $e->account($name);
        $c = $e->client();
        for ($i = 1; $i <= 4; $i++) {
            $r = $login($c, $name, 'faux ' . $i);
            assertSame(401, $r->status, 'échec ' . $i);
            assertSame(5 - $i, $r->body['error']['remaining_attempts']);
        }
        $r = $login($c, $name, 'faux 5');
        assertSame(429, $r->status);
        assertSame('too_many_attempts', $r->body['error']['code']);
        assertTrue(str_contains($r->body['error']['message'], 'Réessayez dans'));
        assertTrue(preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/', $r->body['error']['retry_at']) === 1);
        assertTrue((int) $r->headers['Retry-After'] > 0);
        $sixth = $login($c, $name, TestEnv::PASSWORD);
        assertSame(429, $sixth->status, 'la 6e tentative est refusée sans vérifier le mot de passe');
        // Un autre appareil (autre IP) visant le même identifiant est bloqué aussi : limite par identifiant.
        assertSame(429, $login($e->client(), $name, TestEnv::PASSWORD)->status);
    },
    'connexion : 5 échecs depuis une IP bloquent cette IP, même pour un autre identifiant' => function (TestEnv $e) use ($login): void {
        $other = $e->username();
        $e->account($other);
        $c = $e->client();
        for ($i = 0; $i < 5; $i++) {
            $login($c, $e->username(), 'faux');
        }
        assertSame(429, $login($c, $other, TestEnv::PASSWORD)->status);
        assertSame(200, $login($e->client(), $other, TestEnv::PASSWORD)->status, 'une autre IP passe');
    },
    'connexion : la fenêtre glisse (15 minutes) et un succès efface les échecs' => function (TestEnv $e) use ($login): void {
        if ($e->clock === null) {
            throw new SkipTest('horloge réelle : scénario en mémoire seulement');
        }
        $name = $e->username();
        $e->account($name);
        $c = $e->client();
        for ($i = 0; $i < 5; $i++) {
            $login($c, $name, 'faux');
        }
        assertSame(429, $login($c, $name)->status);
        $e->clock->advance(899);
        assertSame(429, $login($c, $name)->status);
        $e->clock->advance(2);
        assertSame(200, $login($c, $name)->status);
        // Succès : les échecs de l'identifiant sont effacés.
        $login($c, $name, 'faux');
        $r = $login($c, $name, 'faux');
        assertSame(3, $r->body['error']['remaining_attempts']);
    },
    'connexion : un hash bcrypt est rehaché en Argon2id' => function (TestEnv $e) use ($login): void {
        if (!defined('PASSWORD_ARGON2ID')) {
            throw new SkipTest('Argon2id absent');
        }
        $name = $e->username();
        $id = $e->services->users->create($name, $name, (new PasswordHasher(forceBcrypt: true))->hash(TestEnv::PASSWORD), 'auto', new DateTimeImmutable('now', new DateTimeZone('UTC')));
        assertTrue($id !== null);
        assertTrue(str_starts_with($e->services->users->findById($id)['password_hash'], '$2y$'));
        assertSame(200, $login($e->client(), $name)->status);
        assertTrue(str_starts_with($e->services->users->findById($id)['password_hash'], '$argon2id$'), 'rehaché');
        assertSame(200, $login($e->client(), $name)->status, 'le nouveau hash fonctionne');
    },
    'CSRF : écriture sans jeton, avec un faux jeton, ou d\'une autre origine → 403' => function (TestEnv $e): void {
        $c = $e->account();
        $good = $c->csrf;
        foreach ([
            'sans jeton' => $c->post('compte-theme', ['theme' => 'dark'], [], false),
            'faux jeton' => $c->post('compte-theme', ['theme' => 'dark'], ['HTTP_X_CSRF_TOKEN' => str_repeat('0', 64)]),
            'autre origine' => $c->post('compte-theme', ['theme' => 'dark'], ['HTTP_ORIGIN' => 'https://evil.example']),
            'Origin null' => $c->post('compte-theme', ['theme' => 'dark'], ['HTTP_ORIGIN' => 'null']),
            'Sec-Fetch-Site cross-site' => $c->post('compte-theme', ['theme' => 'dark'], ['HTTP_SEC_FETCH_SITE' => 'cross-site']),
        ] as $label => $r) {
            assertSame(403, $r->status, $label);
            assertSame('csrf_failed', $r->body['error']['code'], $label);
            assertTrue(str_contains($r->body['error']['message'], 'Rechargez la page'), $label);
        }
        $c->csrf = $good;
        assertSame(200, $c->post('compte-theme', ['theme' => 'dark'])->status, 'le bon jeton passe');
        assertSame('dark', $c->get('moi')->body['data']['user']['theme'], 'refusé = rien modifié, accepté = modifié');
    },
    'CSRF : origine étrangère refusée même sur la connexion et l\'inscription' => function (TestEnv $e) use ($login, $reg): void {
        $name = $e->username();
        $e->account($name);
        $c = $e->client();
        $evil = ['HTTP_ORIGIN' => 'https://evil.example'];
        assertSame(403, $c->post('compte-connexion', ['username' => $name, 'password' => TestEnv::PASSWORD], $evil)->status);
        assertSame(403, $c->post('compte-inscription', ['username' => $e->username(), 'password' => TestEnv::PASSWORD, 'accept_terms' => true], $evil)->status);
        assertSame(false, $c->get('moi')->body['data']['authenticated']);
    },
    'écritures : non connecté → 401, JSON exigé → 415, corps illisible → 400, GET refusé → 405' => function (TestEnv $e): void {
        $c = $e->client();
        $r = $c->post('compte-theme', ['theme' => 'dark']);
        assertSame(401, $r->status);
        assertSame('not_authenticated', $r->body['error']['code']);
        assertSame(415, $c->post('compte-theme', ['theme' => 'dark'], ['CONTENT_TYPE' => 'text/plain'])->status);
        assertSame(400, $c->post('compte-connexion', null)->status);
        assertSame(405, $c->get('compte-theme')->status);
        assertSame(405, Api::dispatch('POST', 'moi', $e->config)->status);
    },
    'moi : anonyme sans créer de session, connecté avec quotas' => function (TestEnv $e): void {
        $anon = $e->client();
        $r = $anon->get('moi');
        assertSame(200, $r->status);
        assertSame(['accounts_available' => true, 'authenticated' => false], $r->body['data']);
        assertSame(0, $anon->session->regenerations, 'aucune session pour un anonyme');
        $c = $e->account();
        $d = $c->get('moi')->body['data'];
        assertSame(true, $d['authenticated']);
        assertSame(65536, $d['max_message_bytes']);
        assertSame(true, $d['webhooks_available']);
        assertSame(64, strlen($d['csrf_token']));
    },
    'déconnexion : session détruite ; sans session, 200 quand même ; jeton exigé si session' => function (TestEnv $e): void {
        $c = $e->account();
        assertSame(403, $c->post('compte-deconnexion', [], [], false)->status);
        $r = $c->post('compte-deconnexion', []);
        assertSame(200, $r->status);
        assertSame(false, $r->body['data']['authenticated']);
        assertTrue($c->session->destroyed);
        assertSame(false, $c->get('moi')->body['data']['authenticated']);
        assertSame(200, $c->post('compte-deconnexion', [])->status);
    },
    'mot de passe : ancien exigé, session régénérée, autres sessions invalidées' => function (TestEnv $e) use ($login): void {
        $name = $e->username();
        $a = $e->account($name);
        $b = $e->client();
        assertSame(200, $login($b, $name)->status);
        $oldToken = $a->csrf;
        $before = $a->session->regenerations;

        $r = $a->post('compte-mot-de-passe', ['current_password' => 'pas le bon mot de passe', 'new_password' => 'nouveau mot de passe 42']);
        assertSame(401, $r->status);
        assertSame('wrong_password', $r->body['error']['code']);
        assertSame('Le mot de passe actuel est incorrect.', $r->body['error']['message']);
        assertSame(422, $a->post('compte-mot-de-passe', ['current_password' => TestEnv::PASSWORD, 'new_password' => 'court'])->status);

        $r = $a->post('compte-mot-de-passe', ['current_password' => TestEnv::PASSWORD, 'new_password' => 'nouveau mot de passe 42']);
        assertSame(200, $r->status);
        assertTrue($r->body['data']['csrf_token'] !== $oldToken, 'nouveau jeton');
        assertTrue($a->session->regenerations > $before, 'identifiant de session régénéré');
        assertSame(true, $a->get('moi')->body['data']['authenticated'], 'la session courante reste valable');

        $other = $b->post('compte-theme', ['theme' => 'dark']);
        assertSame(401, $other->status, 'l\'autre session tombe');
        assertSame('Votre session a pris fin. Reconnectez-vous.', $other->body['error']['message']);
        assertSame(false, $b->get('moi')->body['data']['authenticated']);

        $c = $e->client();
        assertSame(401, $login($c, $name)->status, 'l\'ancien mot de passe ne marche plus');
        assertSame(200, $login($e->client(), $name, 'nouveau mot de passe 42')->status);
    },
    'mot de passe : 5 mauvais « mot de passe actuel » bloquent comme une connexion' => function (TestEnv $e): void {
        $c = $e->account();
        for ($i = 0; $i < 4; $i++) {
            assertSame(401, $c->post('compte-mot-de-passe', ['current_password' => 'faux', 'new_password' => 'nouveau mot de passe 42'])->status);
        }
        $r = $c->post('compte-mot-de-passe', ['current_password' => 'faux', 'new_password' => 'nouveau mot de passe 42']);
        assertSame(429, $r->status);
        assertSame(429, $c->post('compte-mot-de-passe', ['current_password' => TestEnv::PASSWORD, 'new_password' => 'nouveau mot de passe 42'])->status);
    },
    'thème : auto, light, dark acceptés, le reste refusé' => function (TestEnv $e): void {
        $c = $e->account();
        foreach (['light', 'dark', 'auto'] as $t) {
            $r = $c->post('compte-theme', ['theme' => $t]);
            assertSame(200, $r->status);
            assertSame($t, $r->body['data']['theme']);
        }
        $r = $c->post('compte-theme', ['theme' => 'rose']);
        assertSame(422, $r->status);
        assertSame('invalid_theme', $r->body['error']['code']);
        assertSame(422, $c->post('compte-theme', [])->status);
        assertSame('auto', $c->get('moi')->body['data']['user']['theme']);
    },
    'suppression : mot de passe et case exigés, cascade complète, session détruite' => function (TestEnv $e) use ($login): void {
        $name = $e->username();
        $c = $e->account($name);
        $id = $e->userId($name);
        $e->seedWebhook($id, 'Annonces', 'https://discord.com/api/webhooks/123456789012345678/abcDEF_ghi-jkl');
        $e->seedMessage($id, 'Soirée', '{"v":3,"content":"salut"}');
        assertSame(1, $e->rowsFor('webhooks', $id));
        assertSame(1, $e->rowsFor('messages', $id));

        assertSame(422, $c->post('compte-suppression', ['password' => TestEnv::PASSWORD])->status);
        assertSame('confirmation_required', $c->post('compte-suppression', ['password' => TestEnv::PASSWORD])->body['error']['code']);
        $r = $c->post('compte-suppression', ['password' => 'faux', 'confirm' => true]);
        assertSame(401, $r->status);
        assertSame(1, $e->rowsFor('users', $id), 'rien n\'est supprimé avec un mauvais mot de passe');

        $r = $c->post('compte-suppression', ['password' => TestEnv::PASSWORD, 'confirm' => true]);
        assertSame(200, $r->status);
        assertSame(['deleted' => true], $r->body['data']);
        foreach (['users', 'webhooks', 'messages'] as $table) {
            assertSame(0, $e->rowsFor($table, $id), 'plus de ligne dans ' . $table);
        }
        assertSame(null, $e->services->users->findByKey($name));
        assertTrue($c->session->destroyed);
        assertSame(401, $c->post('compte-theme', ['theme' => 'dark'])->status);
        assertSame(401, $login($e->client(), $name)->status, 'le compte n\'existe plus');
    },
    'suppression : une autre session du même compte tombe en 401' => function (TestEnv $e) use ($login): void {
        $name = $e->username();
        $a = $e->account($name);
        $b = $e->client();
        $login($b, $name);
        $a->post('compte-suppression', ['password' => TestEnv::PASSWORD, 'confirm' => true]);
        $r = $b->post('compte-theme', ['theme' => 'dark']);
        assertSame(401, $r->status);
        assertSame('Votre session a pris fin. Reconnectez-vous.', $r->body['error']['message']);
    },
    'isolation : deux comptes ne voient ni n\'effacent les données de l\'autre' => function (TestEnv $e): void {
        $na = $e->username();
        $nb = $e->username();
        $a = $e->account($na);
        $b = $e->account($nb);
        $ia = $e->userId($na);
        $ib = $e->userId($nb);
        $e->seedWebhook($ia, 'Webhook de A', 'https://discord.com/api/webhooks/111111111111111111/tokenAAAA');
        $e->seedMessage($ia, 'Message de A', '{"v":3,"content":"secret de A"}');
        $e->seedWebhook($ib, 'Webhook de B', 'https://discord.com/api/webhooks/222222222222222222/tokenBBBB');

        $da = $a->get('moi')->body['data']['quotas'];
        $db = $b->get('moi')->body['data']['quotas'];
        assertSame([1, 1], [$da['webhooks']['used'], $da['messages']['used']]);
        assertSame([1, 0], [$db['webhooks']['used'], $db['messages']['used']]);

        $exportB = $b->post('compte-export', []);
        assertSame(200, $exportB->status);
        assertTrue(!str_contains($exportB->json(), 'secret de A') && !str_contains($exportB->json(), 'tokenAAAA') && !str_contains($exportB->json(), 'Webhook de A'));
        assertTrue(str_contains($exportB->json(), 'tokenBBBB'));

        $a->post('compte-suppression', ['password' => TestEnv::PASSWORD, 'confirm' => true]);
        assertSame(1, $e->rowsFor('webhooks', $ib), 'les données de B sont intactes');
        assertSame(1, $e->rowsFor('users', $ib));
        assertSame(true, $b->get('moi')->body['data']['authenticated']);
    },
    'export : JSON lisible, téléchargé, liens en entier, sans identifiant interne' => function (TestEnv $e): void {
        $name = $e->username();
        $c = $e->account($name);
        $id = $e->userId($name);
        $url = 'https://discord.com/api/webhooks/123456789012345678/abcDEF_ghi-jkl';
        $e->seedWebhook($id, 'Annonces', $url);
        $e->seedMessage($id, 'Soirée jeux é', '{"v":3,"content":"Bonjour à tous","embeds":[]}');

        assertSame(403, $c->post('compte-export', [], [], false)->status, 'jeton exigé');
        $r = $c->post('compte-export', []);
        assertSame(200, $r->status);
        assertTrue(str_starts_with($r->headers['Content-Disposition'], 'attachment; filename="mes-donnees-' . $name . '-'));
        assertTrue(str_ends_with($r->headers['Content-Disposition'], '.json"'));
        $text = $r->json();
        assertTrue(str_contains($text, "\n    \"format\""), 'indenté');
        assertTrue(str_contains($text, 'Bonjour à tous') && !str_contains($text, '\u00e0'), 'UTF-8 lisible');
        assertTrue(str_contains($text, 'https://discord.com/api/webhooks/123456789012345678/abcDEF_ghi-jkl'), 'liens non échappés');
        $d = json_decode($text, true, 512, JSON_THROW_ON_ERROR);
        assertSame('discord-webhook-messages-export', $d['format']);
        assertSame(1, $d['format_version']);
        assertSame($name, $d['account']['username']);
        assertSame($url, $d['webhooks'][0]['url']);
        assertSame('Annonces', $d['webhooks'][0]['name']);
        assertSame('Bonjour à tous', $d['messages'][0]['content']['content']);
        assertSame([], $d['messages'][0]['content']['embeds']);
        assertTrue(str_contains($d['notice'], 'quiconque les a peut écrire dans vos salons'));
        assertTrue(preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/', $d['exported_at']) === 1);
        assertTrue(!array_key_exists('id', $d['webhooks'][0]) && !array_key_exists('id', $d['messages'][0]) && !str_contains($text, 'password'));
    },
    'dates : ISO 8601 UTC' => function (TestEnv $e): void {
        $c = $e->account();
        assertTrue(preg_match('/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/', $c->get('moi')->body['data']['user']['created_at']) === 1);
        assertSame('2026-12-12T09:30:00Z', PdoDates::iso('2026-12-12 09:30:00'));
    },
];

/** Scénarios propres à la mémoire (horloge, absence de clé). */
$memoryOnly = [
    'export : sans clé de chiffrement, url vide et avertissement' => function () use ($reg): void {
        $e = TestEnv::memory(false);
        $c = $e->account();
        $id = $e->userId(array_values($e->store->users)[0]['username']);
        $e->store->webhooks[] = ['user_id' => $id, 'name' => 'Annonces', 'url_ciphertext' => 'x', 'url_nonce' => str_repeat('n', 24), 'created_at' => '2026-12-01 10:00:00', 'updated_at' => '2026-12-01 10:00:00'];
        $d = json_decode($c->post('compte-export', [])->json(), true);
        assertSame(null, $d['webhooks'][0]['url']);
        assertSame(true, $d['webhooks'][0]['url_unavailable']);
        assertTrue(str_contains($d['notice'], 'n\'ont pas pu être lus'));
        assertSame(false, $c->get('moi')->body['data']['webhooks_available']);
    },
    'session : 30 jours sans activité ou 90 jours en tout → session finie' => function (): void {
        $e = TestEnv::memory();
        $c = $e->account();
        $e->clock->advance(31 * 86400);
        $r = $c->post('compte-theme', ['theme' => 'dark']);
        assertSame(401, $r->status);
        assertSame('Votre session a pris fin. Reconnectez-vous.', $r->body['error']['message']);

        $c = $e->account();
        for ($i = 0; $i < 4; $i++) { // une visite tous les 25 jours : jamais inactive, mais 100 jours depuis la connexion
            $e->clock->advance(25 * 86400);
            $r = $c->get('moi');
        }
        assertSame(false, $r->body['data']['authenticated']);
    },
    'last_seen_at : mis à jour au plus une fois par 24 h' => function (): void {
        $e = TestEnv::memory();
        $name = $e->username();
        $c = $e->account($name);
        $id = $e->userId($name);
        $first = $e->services->users->findById($id)['last_seen_at'];
        $e->clock->advance(3600);
        $c->get('moi');
        assertSame($first, $e->services->users->findById($id)['last_seen_at'], 'pas avant 24 h');
        $e->clock->advance(86400);
        $c->get('moi');
        assertTrue($e->services->users->findById($id)['last_seen_at'] !== $first, 'mis à jour après 24 h');
    },
    'les anciennes lignes de limites sont purgées à l\'écriture' => function (): void {
        $e = TestEnv::memory();
        $c = $e->client();
        $name = $e->username();
        $c->post('compte-connexion', ['username' => $name, 'password' => 'faux']);
        $e->clock->advance(86400 + 60);
        $c->post('compte-connexion', ['username' => $name, 'password' => 'faux']);
        assertSame(1, count($e->store->login));
    },
];

$tests = [
    'identifiant : règle de l\'architecture' => function (): void {
        foreach (['abc', 'Mil-Fister', 'a1b', str_repeat('a', 32), 'a-b-c'] as $ok) {
            assertTrue(UsernamePolicy::isValid($ok), $ok);
        }
        foreach (['ab', str_repeat('a', 33), '-abc', 'abc-', 'a--b', 'a b', 'é-abc', "abc\n", 'a_b', 'аbc' /* a cyrillique */, '', 12, null] as $bad) {
            assertTrue(!UsernamePolicy::isValid($bad), var_export($bad, true));
        }
        assertSame('milfister', UsernamePolicy::key('MilFister'));
    },
    'mot de passe : 10 à 128 caractères, jamais l\'identifiant, aucun trim' => function (): void {
        assertSame('password_too_short', PasswordPolicy::check('123456789'));
        assertSame(null, PasswordPolicy::check('1234567890'));
        assertSame(null, PasswordPolicy::check(str_repeat('é', 128)), 'comptés en caractères');
        assertSame('password_too_long', PasswordPolicy::check(str_repeat('é', 129)));
        assertSame(null, PasswordPolicy::check('          '), 'les espaces comptent');
        assertSame('password_same_as_username', PasswordPolicy::check('MilFister42', 'milfister42'));
        assertSame('invalid_password', PasswordPolicy::check(['x']));
        assertSame('invalid_password', PasswordPolicy::check("\xff\xfe\xfd\xfc\xfb\xfa\xf9\xf8\xf7\xf6"));
    },
    'hachage : Argon2id, vérification, rehachage' => function (): void {
        if (!defined('PASSWORD_ARGON2ID')) {
            throw new SkipTest('Argon2id absent');
        }
        $h = new PasswordHasher();
        $hash = $h->hash('un mot de passe solide');
        assertTrue(str_starts_with($hash, '$argon2id$v=19$m=65536,t=4,p=1$'), 'paramètres de l\'architecture');
        assertTrue($h->verify('un mot de passe solide', $hash));
        assertTrue(!$h->verify('un autre mot de passe', $hash));
        assertTrue(!$h->needsRehash($hash));
        assertTrue((new PasswordHasher(8192, 2))->needsRehash($hash), 'paramètres différents : à refaire');
        assertTrue(!$h->verifyDummy('x'), 'le hash factice ne valide jamais');
    },
    'hachage : repli bcrypt pré-haché (au-delà de 72 octets) et passage à Argon2id' => function (): void {
        $b = new PasswordHasher(forceBcrypt: true);
        $long = str_repeat('a', 80);
        $hash = $b->hash($long);
        assertTrue(str_starts_with($hash, '$2y$12$'));
        assertTrue($b->verify($long, $hash));
        assertTrue(!$b->verify(str_repeat('a', 79) . 'b', $hash), 'bcrypt ne coupe pas en silence');
        assertTrue(!$b->verify(substr($long, 0, 72), $hash));
        if (defined('PASSWORD_ARGON2ID')) {
            assertTrue((new PasswordHasher())->needsRehash($hash), 'un compte bcrypt passe en Argon2id');
            assertTrue((new PasswordHasher())->verify($long, $hash), 'vérification d\'après l\'algorithme du hash');
        }
    },
    'CSRF : contrôle d\'origine' => function (): void {
        $base = ['HTTP_HOST' => 'site.test'];
        assertTrue(Csrf::originAllowed($base), 'ni Origin ni Sec-Fetch-Site : client hors navigateur');
        assertTrue(Csrf::originAllowed($base + ['HTTP_ORIGIN' => 'https://site.test', 'HTTP_SEC_FETCH_SITE' => 'same-origin']));
        assertTrue(Csrf::originAllowed($base + ['HTTP_ORIGIN' => 'http://SITE.test']), 'schéma et casse ignorés');
        assertTrue(!Csrf::originAllowed($base + ['HTTP_ORIGIN' => 'https://evil.test']));
        assertTrue(!Csrf::originAllowed($base + ['HTTP_ORIGIN' => 'https://site.test:8443']), 'port différent');
        assertTrue(!Csrf::originAllowed($base + ['HTTP_ORIGIN' => 'null']));
        assertTrue(!Csrf::originAllowed($base + ['HTTP_ORIGIN' => 'https://sub.site.test']));
        assertTrue(!Csrf::originAllowed($base + ['HTTP_SEC_FETCH_SITE' => 'same-site']));
        assertTrue(!Csrf::originAllowed($base + ['HTTP_SEC_FETCH_SITE' => 'cross-site']));
        assertTrue(!Csrf::originAllowed($base + ['HTTP_SEC_FETCH_SITE' => 'none']));
        $proxy = ['HTTP_HOST' => 'interne:8080', 'HTTP_X_FORWARDED_HOST' => 'apercu.test, autre', 'HTTP_ORIGIN' => 'https://apercu.test'];
        assertTrue(Csrf::originAllowed($proxy), 'X-Forwarded-Host prime derrière le proxy de l\'aperçu');
    },
    'CSRF : jeton comparé en temps constant' => function (): void {
        $t = Csrf::newToken();
        assertSame(64, strlen($t));
        assertTrue(Csrf::tokenValid($t, $t));
        assertTrue(!Csrf::tokenValid($t, strtoupper($t) === $t ? 'x' : strtoupper($t)));
        assertTrue(!Csrf::tokenValid($t, null) && !Csrf::tokenValid(null, null) && !Csrf::tokenValid('', ''));
    },
    'cookie : attributs HttpOnly, SameSite, Secure en HTTPS, chemin de base' => function (): void {
        $https = SessionCookie::params('/projet/', ['REQUEST_URI' => '/projet/api/index.php?route=moi'], true);
        assertSame(['lifetime' => 2592000, 'path' => '/projet/', 'secure' => true, 'httponly' => true, 'samesite' => 'Strict'], $https);
        assertSame(false, SessionCookie::params('/', ['REQUEST_URI' => '/api/index.php'], false)['secure']);
        assertSame('/', SessionCookie::params('/projet/', ['REQUEST_URI' => '/autre/api/index.php'], false)['path'], 'site déplacé : repli sur /');
        assertSame('dwm_session', SessionCookie::NAME);
    },
    'cookie : session PHP réelle (processus à part) dans storage/sessions/, identifiant régénéré' => function (): void {
        foreach ([['https', '/projet/api/index.php?route=moi', '/projet/', true], ['http', '/api/index.php', '/', false]] as [$scheme, $uri, $path, $secure]) {
            $root = makeTempRoot();
            $cmd = [PHP_BINARY, __DIR__ . '/Fixtures/session_probe.php', $root, $scheme, $uri];
            $proc = proc_open($cmd, [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, null, ['MILFORGE_BASE_PATH' => $path, 'PATH' => (string) getenv('PATH')]);
            assertTrue(is_resource($proc));
            $out = (string) stream_get_contents($pipes[1]);
            proc_close($proc);
            $d = json_decode($out, true);
            assertTrue(is_array($d), 'sortie de la sonde : ' . $out);
            assertSame('dwm_session', $d['cookie']['name']);
            assertSame($path, $d['cookie']['path']);
            assertSame($secure, $d['cookie']['secure']);
            assertSame(true, $d['cookie']['httponly']);
            assertSame('Strict', $d['cookie']['samesite']);
            assertSame('', $d['cookie']['domain']);
            assertSame(true, $d['regenerated']);
            assertSame(['sess_' . $d['second']], $d['files'], 'un seul fichier : l\'ancien est effacé');
            assertSame(true, $d['htaccess'], 'dossier protégé');
        }
    },
    'IP : hachée sur 16 octets, /64 pour IPv6' => function (): void {
        $h = new IpHasher(random_bytes(32));
        assertSame(16, strlen($h->hash('203.0.113.9')));
        assertTrue($h->hash('203.0.113.9') !== $h->hash('203.0.113.10'));
        assertSame($h->hash('2001:db8:1:2:aaaa::1'), $h->hash('2001:db8:1:2:bbbb::2'), 'même /64');
        assertTrue($h->hash('2001:db8:1:2::1') !== $h->hash('2001:db8:1:3::1'));
        assertTrue(!str_contains($h->hash('203.0.113.9'), '203'), 'jamais en clair');
        assertSame(16, strlen((new IpHasher(''))->hash('203.0.113.9')), 'sel fixe sans clé');
    },
    'site non installé : 503 sur les routes de compte, 200 « indisponible » sur moi' => function (): void {
        $config = Config::load(makeTempRoot());
        $r = Api::dispatch('POST', 'compte-connexion', $config, new App\Http\Context($config, new App\Http\Request([
            'REQUEST_METHOD' => 'POST', 'CONTENT_TYPE' => 'application/json', 'HTTP_HOST' => 'a.test',
        ], [], '{"username":"abc","password":"x"}'), new Tests\Doubles\ArraySessionStore()));
        assertSame(503, $r->status);
        assertSame('not_installed', $r->body['error']['code']);
        assertSame('30', $r->headers['Retry-After']);
        assertSame('Le site n\'est pas encore installé : les comptes ne sont pas disponibles.', $r->body['error']['message']);
        $r = Api::dispatch('GET', 'moi', $config, new App\Http\Context($config, new App\Http\Request(['REQUEST_METHOD' => 'GET']), new Tests\Doubles\ArraySessionStore()));
        assertSame(200, $r->status);
        assertSame(['accounts_available' => false, 'reason' => 'not_installed', 'authenticated' => false], $r->body['data']);
    },
    'base injoignable : 503 propre, sans identifiant dans la réponse' => function (): void {
        $root = makeTempRoot();
        file_put_contents($root . '/storage/install.lock', '{}');
        setEnv(['DB_HOST' => '127.0.0.1', 'DB_PORT' => '1', 'DB_NAME' => 'nom_secret', 'DB_USER' => 'util_secret', 'DB_PASSWORD' => 'mdp_secret']);
        $config = Config::load($root);
        $post = new App\Http\Request(['REQUEST_METHOD' => 'POST', 'CONTENT_TYPE' => 'application/json'], [], '{"username":"abc","password":"x"}');
        $r = Api::dispatch('POST', 'compte-connexion', $config, new App\Http\Context($config, $post, new Tests\Doubles\ArraySessionStore()));
        assertSame(503, $r->status);
        assertSame('database_unavailable', $r->body['error']['code']);
        foreach (['nom_secret', 'util_secret', 'mdp_secret'] as $s) {
            assertTrue(!str_contains($r->json(), $s), 'fuite : ' . $s);
        }
        $r = Api::dispatch('GET', 'moi', $config, new App\Http\Context($config, new App\Http\Request(['REQUEST_METHOD' => 'GET']), new Tests\Doubles\ArraySessionStore()));
        assertSame(200, $r->status);
        assertSame('database_unavailable', $r->body['data']['reason']);
    },
    'aucun mot de passe ni jeton dans les erreurs et les réponses d\'échec' => function (): void {
        $e = TestEnv::memory();
        $c = $e->client();
        $secret = 'secret-unique-à-chercher-9876';
        $logs = tempnam(sys_get_temp_dir(), 'dwm-log');
        $previous = ini_set('error_log', $logs);
        $outs = [
            $c->post('compte-connexion', ['username' => $e->username(), 'password' => $secret])->json(),
            $c->post('compte-inscription', ['username' => 'x', 'password' => $secret])->json(),
            $c->post('compte-theme', ['theme' => $secret])->json(),
        ];
        ini_set('error_log', (string) $previous);
        foreach ($outs as $json) {
            assertTrue(!str_contains($json, $secret));
        }
        assertTrue(!str_contains((string) file_get_contents($logs), $secret), 'journal propre');
        unlink($logs);
    },
    'schéma v3 : rejoué deux fois, puis migration d\'une base v1 (MariaDB)' => function (): void {
        $pdo = testPdo();
        SchemaMigrator::apply($pdo);
        SchemaMigrator::apply($pdo);
        foreach (['users', 'webhooks', 'messages', 'login_attempts', 'signup_attempts'] as $t) {
            $row = $pdo->query("SHOW TABLES LIKE '$t'")->fetchColumn();
            assertSame($t, $row);
        }
        // La cascade existe vraiment : une clé étrangère ON DELETE CASCADE sur webhooks et messages.
        $fk = $pdo->query("SELECT COUNT(*) FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND DELETE_RULE = 'CASCADE' AND REFERENCED_TABLE_NAME = 'users'")->fetchColumn();
        assertTrue((int) $fk >= 3, 'webhooks, messages et tracked_messages');
        $before = App\Installation::getSetting($pdo, 'schema_version');
        App\Installation::setSetting($pdo, 'schema_version', '1');
        assertTrue(SchemaMigrator::ensureUpToDate($pdo), 'v1 → v3 rejoue le fichier');
        assertSame('3', App\Installation::getSetting($pdo, 'schema_version'));
        if ($before !== null) {
            App\Installation::setSetting($pdo, 'schema_version', $before);
        }
    },
];

/** Connexion MariaDB d'après l'environnement tel que donné au lanceur ; saute le test sinon. */
function testPdo(): PDO
{
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }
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
}

foreach ($scenarios as $name => $scenario) {
    $tests[$name . ' (mémoire)'] = function () use ($scenario): void {
        $scenario(TestEnv::memory());
    };
    $tests[$name . ' (MariaDB)'] = function () use ($scenario): void {
        $env = TestEnv::pdo(testPdo());
        try {
            $scenario($env);
        } finally {
            $env->cleanup();
        }
    };
}
foreach ($memoryOnly as $name => $scenario) {
    $tests[$name . ' (mémoire)'] = $scenario;
}

return $tests;
