<?php

/**
 * Messages suivis, modification seule (lot 6, § 18). Scénarios avec un TestEnv : en mémoire (toujours, vrai routeur, vrais gardes),
 * puis sur MariaDB quand DB_* est défini, sinon ils sont sautés avec un message.
 */

declare(strict_types=1);

use App\Http\Api;
use App\Quotas;
use App\SchemaMigrator;
use Tests\Doubles\TestClient;
use Tests\Doubles\TestEnv;

const TR_MSG = '1203947561820334821';
const TR_THREAD = '1203947561820334999';
const TR_ID_WH = '223456789012345678';
const TR_TOKEN = 'TrackedTOKEN-0123456789abcdefSECRET-z9y8';
const TR_URL = 'https://discord.com/api/webhooks/' . TR_ID_WH . '/' . TR_TOKEN;

/** Identifiant de message valide et distinct pour chaque n. */
$mid = static fn (int $n): string => '3' . str_pad((string) $n, 17, '0', STR_PAD_LEFT);
/** Enregistre un webhook et renvoie son id. */
$hook = static fn (TestClient $c, string $name = 'Annonces'): int => $c->post('webhook-ajout', ['name' => $name, 'url' => TR_URL])->body['data']['webhook']['id'];

$tests = []; // ne pas hériter des scénarios du fichier précédent (le lanceur réutilise la variable)
/** @var array<string, callable(TestEnv): void> $scenarios */
$scenarios = [
    'suivi : déclaration avec un webhook enregistré, liste, aucune fuite du lien' => function (TestEnv $e) use ($hook): void {
        $c = $e->account();
        $w = $hook($c);
        $r = $c->post('suivi-ajout', ['name' => '  Règlement ', 'webhook_id' => $w, 'message_id' => TR_MSG, 'thread_id' => TR_THREAD, 'verified' => true]);
        assertSame(201, $r->status);
        $s = $r->body['data']['suivi'];
        assertSame('Règlement', $s['name']);
        assertSame(['id' => $w, 'name' => 'Annonces', 'hint' => substr(TR_TOKEN, -4)], $s['webhook']);
        assertSame(TR_MSG, $s['message_id']);
        assertSame(TR_THREAD, $s['thread_id']);
        assertTrue($s['last_checked_at'] !== null, 'verified : date de vérification posée');
        assertSame(false, $r->body['data']['webhook_created']);
        assertSame(['used' => 1, 'max' => 100], $r->body['data']['quota']);
        $list = $c->get('suivis');
        assertSame(200, $list->status);
        assertSame([$s], $list->body['data']['suivis']);
        assertSame(['used' => 1, 'max' => 100], $list->body['data']['quota']);
        assertSame(['used' => 1, 'max' => 100], $c->data($c->get('moi'))['quotas']['tracked_messages']);
        foreach ([$r->json(), $list->json()] as $json) {
            assertTrue(!str_contains($json, TR_TOKEN) && !str_contains($json, TR_ID_WH) && !str_contains($json, 'discord.com'), 'aucun lien dans la réponse');
        }
        $r2 = $c->post('suivi-ajout', ['name' => 'B', 'webhook_id' => $w, 'message_id' => '1203947561820334822', 'verified' => false]);
        assertSame(null, $r2->body['data']['suivi']['last_checked_at']);
        assertSame(null, $r2->body['data']['suivi']['thread_id']);
    },
    'suivi : webhook collé à la main, ajouté d\'office (chiffré), puis réutilisé sans doublon' => function (TestEnv $e) use ($mid): void {
        $c = $e->account();
        $r = $c->post('suivi-ajout', ['name' => 'A', 'webhook_url' => TR_URL, 'webhook_name' => 'Forge Bot', 'message_id' => $mid(1)]);
        assertSame(201, $r->status);
        assertSame(true, $r->body['data']['webhook_created']);
        assertSame('Forge Bot', $r->body['data']['webhook']['name']);
        assertSame(['used' => 1, 'max' => 50], $r->body['data']['webhooks_quota']);
        assertTrue(!str_contains($r->json(), TR_TOKEN), 'le lien collé ne revient pas');
        $r = $c->post('suivi-ajout', ['name' => 'B', 'webhook_url' => TR_URL, 'webhook_name' => 'Autre nom', 'message_id' => $mid(2)]);
        assertSame(201, $r->status);
        assertSame(false, $r->body['data']['webhook_created']);
        assertSame('Forge Bot', $r->body['data']['webhook']['name'], 'webhook existant réutilisé, nom inchangé');
        assertSame(['used' => 1, 'max' => 50], $r->body['data']['webhooks_quota']);
        // Nom Discord absent : « Webhook …a1b2 ».
        $other = 'https://discord.com/api/webhooks/323456789012345678/OtherTOKEN-0123456789abcdefghij-q1w2';
        $r = $c->post('suivi-ajout', ['name' => 'C', 'webhook_url' => $other, 'message_id' => $mid(3)]);
        assertSame('Webhook …q1w2', $r->body['data']['webhook']['name']);
        // Le lien est bien stocké chiffré.
        $reveal = $c->post('suivi-lien', ['id' => $r->body['data']['suivi']['id']]);
        assertSame($other, $reveal->body['data']['url']);
    },
    'suivi : choix du webhook invalide, lien collé invalide, webhook d\'un autre compte → 404' => function (TestEnv $e) use ($hook, $mid): void {
        $a = $e->account();
        $b = $e->account();
        $w = $hook($a);
        foreach ([[], ['webhook_id' => $w, 'webhook_url' => TR_URL], ['webhook_id' => null, 'webhook_url' => '']] as $choice) {
            $r = $a->post('suivi-ajout', ['name' => 'X', 'message_id' => $mid(1)] + $choice);
            assertSame(422, $r->status);
            assertSame('invalid_webhook_choice', $r->body['error']['code']);
        }
        $r = $a->post('suivi-ajout', ['name' => 'X', 'message_id' => $mid(1), 'webhook_url' => 'https://exemple.fr/x/' . TR_TOKEN]);
        assertSame('invalid_webhook_url', $r->body['error']['code']);
        assertTrue(!str_contains($r->json(), TR_TOKEN), 'le jeton ne revient pas dans l\'erreur');
        $r = $b->post('suivi-ajout', ['name' => 'X', 'message_id' => $mid(1), 'webhook_id' => $w]);
        assertSame(404, $r->status, 'webhook d\'autrui');
        assertSame('not_found', $r->body['error']['code']);
        assertSame('Ce webhook n\'existe pas ou plus.', $r->body['error']['message']);
        assertSame(0, $b->get('suivis')->body['data']['quota']['used']);
        assertSame('invalid_webhook_choice', $a->post('suivi-ajout', ['name' => 'X', 'message_id' => $mid(1), 'webhook_id' => null])->body['error']['code']);
        foreach ([0, -1, 1.5, '5', '0', true] as $bad) {
            assertSame('invalid_id', $a->post('suivi-ajout', ['name' => 'X', 'message_id' => $mid(1), 'webhook_id' => $bad])->body['error']['code'], var_export($bad, true));
        }
    },
    'suivi : identifiants Discord (chiffres seulement, 17 à 20) refusés en 422 en français' => function (TestEnv $e) use ($hook): void {
        $c = $e->account();
        $w = $hook($c);
        $bad = ['', '123', str_repeat('1', 16), str_repeat('1', 21), '12345678901234567a', ' ' . TR_MSG, TR_MSG . "\n", '１２３４５６７８９０１２３４５６７８', 1203947561820334821, 12.5, true, [TR_MSG], null];
        foreach ($bad as $value) {
            $r = $c->post('suivi-ajout', ['name' => 'X', 'webhook_id' => $w, 'message_id' => $value]);
            assertSame(422, $r->status, 'message_id ' . var_export($value, true));
            assertSame('invalid_discord_id', $r->body['error']['code']);
            assertSame('message_id', $r->body['error']['field']);
            assertSame('L\'identifiant Discord doit contenir uniquement des chiffres, de 17 à 20.', $r->body['error']['message']);
        }
        foreach (['abc', str_repeat('1', 21), ' ' . TR_THREAD, 1203947561820334821, true, [TR_THREAD]] as $value) {
            $r = $c->post('suivi-ajout', ['name' => 'X', 'webhook_id' => $w, 'message_id' => TR_MSG, 'thread_id' => $value]);
            assertSame(422, $r->status, 'thread_id ' . var_export($value, true));
            assertSame('thread_id', $r->body['error']['field']);
        }
        foreach ([str_repeat('1', 17), str_repeat('9', 20)] as $ok) {
            assertSame(201, $c->post('suivi-ajout', ['name' => 'Limite', 'webhook_id' => $w, 'message_id' => $ok, 'thread_id' => $ok])->status, 'bornes 17 et 20 acceptées');
        }
        foreach ([null, ''] as $none) {
            $r = $c->post('suivi-ajout', ['name' => 'Sans fil', 'webhook_id' => $w, 'message_id' => '4' . str_repeat('1', 18), 'thread_id' => $none]);
            assertSame(null, $r->body['data']['suivi']['thread_id'], 'thread_id absent, null ou vide : pas de fil');
        }
        foreach (['', '   ', str_repeat('é', 81), 12, null] as $name) {
            assertSame('invalid_name', $c->post('suivi-ajout', ['name' => $name, 'webhook_id' => $w, 'message_id' => TR_MSG])->body['error']['code']);
        }
        assertSame(3, $c->get('suivis')->body['data']['quota']['used'], 'rien d\'autre n\'a été écrit');
    },
    'suivi : un même message ne se suit qu\'une fois (409, nom réel)' => function (TestEnv $e) use ($hook): void {
        $c = $e->account();
        $w = $hook($c);
        $c->post('suivi-ajout', ['name' => 'Règlement', 'webhook_id' => $w, 'message_id' => TR_MSG]);
        $r = $c->post('suivi-ajout', ['name' => 'Autre', 'webhook_id' => $w, 'message_id' => TR_MSG, 'thread_id' => TR_THREAD]);
        assertSame(409, $r->status);
        assertSame('tracked_exists', $r->body['error']['code']);
        assertSame('Ce message est déjà suivi sous le nom « Règlement ». ', $r->body['error']['message'] . ' ');
        assertSame('Règlement', $r->body['error']['existing']['name']);
        // Un autre compte peut suivre le même message.
        $b = $e->account();
        $wb = $b->post('webhook-ajout', ['name' => 'W', 'url' => TR_URL])->body['data']['webhook']['id'];
        assertSame(201, $b->post('suivi-ajout', ['name' => 'Mien', 'webhook_id' => $wb, 'message_id' => TR_MSG])->status);
    },
    'suivi : quota de 100 (le 100e est accepté, le 101e refusé, rien n\'est écrit)' => function (TestEnv $e) use ($hook, $mid): void {
        assertSame(100, Quotas::TRACKED_MESSAGES);
        $c = $e->account();
        $w = $hook($c);
        for ($i = 1; $i <= 100; $i++) {
            $r = $c->post('suivi-ajout', ['name' => 'S' . $i, 'webhook_id' => $w, 'message_id' => $mid($i)]);
            assertSame(201, $r->status, 'suivi ' . $i);
        }
        $r = $c->post('suivi-ajout', ['name' => 'S101', 'webhook_id' => $w, 'message_id' => $mid(101)]);
        assertSame(409, $r->status);
        assertSame('quota_exceeded', $r->body['error']['code']);
        assertSame('Vous suivez déjà 100 messages. Retirez-en un de la liste pour en suivre un nouveau : rien ne sera supprimé sur Discord.', $r->body['error']['message']);
        assertSame(['used' => 100, 'max' => 100], $c->get('suivis')->body['data']['quota']);
        // Un lien collé refusé par le quota ne laisse aucun webhook orphelin.
        $other = 'https://discord.com/api/webhooks/423456789012345678/OrphanTOKEN-0123456789abcdefghij-o1o2';
        assertSame(409, $c->post('suivi-ajout', ['name' => 'S102', 'webhook_url' => $other, 'message_id' => $mid(102)])->status);
        assertSame(1, count($c->get('webhooks')->body['data']['webhooks']), 'aucun webhook orphelin');
        // Retirer un suivi libère une place.
        $id = $c->get('suivis')->body['data']['suivis'][0]['id'];
        assertSame(200, $c->post('suivi-retrait', ['id' => $id])->status);
        assertSame(201, $c->post('suivi-ajout', ['name' => 'S101', 'webhook_id' => $w, 'message_id' => $mid(101)])->status);
        // Le quota est par compte.
        $b = $e->account();
        $wb = $b->post('webhook-ajout', ['name' => 'W', 'url' => TR_URL])->body['data']['webhook']['id'];
        assertSame(201, $b->post('suivi-ajout', ['name' => 'Autre compte', 'webhook_id' => $wb, 'message_id' => $mid(1)])->status);
    },
    'suivi : quota de 50 webhooks avec un lien collé, rien n\'est écrit' => function (TestEnv $e) use ($mid): void {
        $c = $e->account();
        $uid = $e->userId($c->get('moi')->body['data']['user']['username']);
        for ($i = 1; $i <= 50; $i++) {
            $e->seedWebhook($uid, 'W' . $i, 'https://discord.com/api/webhooks/5' . str_pad((string) $i, 17, '0', STR_PAD_LEFT) . '/tok' . $i . 'XyZ-secret');
        }
        $r = $c->post('suivi-ajout', ['name' => 'A', 'webhook_url' => TR_URL, 'message_id' => $mid(1)]);
        assertSame(409, $r->status);
        assertSame('quota_exceeded', $r->body['error']['code']);
        assertTrue(str_starts_with($r->body['error']['message'], 'Vous avez atteint 50 webhooks enregistrés : le webhook collé ne peut pas être gardé'));
        assertSame(0, $c->get('suivis')->body['data']['quota']['used']);
        assertSame(50, count($c->get('webhooks')->body['data']['webhooks']));
    },
    'suivi : renommage, vérification (updated_at inchangé), retrait' => function (TestEnv $e) use ($hook): void {
        $c = $e->account();
        $w = $hook($c);
        $s = $c->post('suivi-ajout', ['name' => 'Règlement', 'webhook_id' => $w, 'message_id' => TR_MSG, 'verified' => false])->body['data']['suivi'];
        $e->clock?->advance(3600);
        $r = $c->post('suivi-renommage', ['id' => $s['id'], 'name' => ' Nouveau nom '])->body['data']['suivi'];
        assertSame('Nouveau nom', $r['name']);
        assertTrue($r['updated_at'] !== $s['updated_at'] || $e->clock === null, 'updated_at change au renommage');
        assertSame(200, $c->post('suivi-renommage', ['id' => $s['id'], 'name' => 'Nouveau nom'])->status, 'même nom : pas un 404');
        assertSame('invalid_name', $c->post('suivi-renommage', ['id' => $s['id'], 'name' => ''])->body['error']['code']);
        foreach ([0, -1, '1', 1.5, null] as $bad) {
            assertSame('invalid_id', $c->post('suivi-renommage', ['id' => $bad, 'name' => 'X'])->body['error']['code']);
            assertSame('invalid_id', $c->post('suivi-retrait', ['id' => $bad])->body['error']['code']);
            assertSame('invalid_id', $c->post('suivi-verification', ['id' => $bad])->body['error']['code']);
            assertSame('invalid_id', $c->post('suivi-lien', ['id' => $bad])->body['error']['code']);
        }
        $before = $c->get('suivis')->body['data']['suivis'][0];
        assertSame(null, $before['last_checked_at']);
        $e->clock?->advance(3600);
        $v = $c->post('suivi-verification', ['id' => $s['id'], 'last_checked_at' => '2001-01-01T00:00:00Z'])->body['data']['suivi'];
        assertTrue($v['last_checked_at'] !== null && !str_starts_with($v['last_checked_at'], '2001'), 'la date vient du serveur');
        assertSame($before['updated_at'], $v['updated_at'], 'updated_at ne change pas à la vérification');
        $d = $c->post('suivi-retrait', ['id' => $s['id']]);
        assertSame(['removed' => true, 'quota' => ['used' => 0, 'max' => 100]], $d->body['data']);
        assertSame(404, $c->post('suivi-retrait', ['id' => $s['id']])->status);
        assertSame(1, count($c->get('webhooks')->body['data']['webhooks']), 'le webhook n\'est pas touché par le retrait');
    },
    'suivi : isolation, un autre compte reçoit 404 (lecture, renommage, retrait, vérification, lien)' => function (TestEnv $e) use ($hook): void {
        $a = $e->account();
        $b = $e->account();
        $w = $hook($a);
        $s = $a->post('suivi-ajout', ['name' => 'Privé', 'webhook_id' => $w, 'message_id' => TR_MSG])->body['data']['suivi'];
        $id = $s['id'];
        assertSame([], $b->get('suivis')->body['data']['suivis'], 'lecture');
        assertSame(0, $b->get('suivis')->body['data']['quota']['used']);
        $expected = 'Ce message suivi n\'existe pas ou plus dans votre liste.';
        foreach ([
            'renommage' => ['suivi-renommage', ['id' => $id, 'name' => 'Pris']],
            'retrait' => ['suivi-retrait', ['id' => $id]],
            'vérification' => ['suivi-verification', ['id' => $id]],
            'lien du webhook' => ['suivi-lien', ['id' => $id]],
        ] as $cas => [$route, $body]) {
            $r = $b->post($route, $body);
            assertSame(404, $r->status, $cas);
            assertSame('not_found', $r->body['error']['code'], $cas);
            assertSame($expected, $r->body['error']['message'], $cas);
            assertTrue(!str_contains($r->json(), TR_TOKEN) && !str_contains($r->json(), TR_MSG), $cas . ' : rien ne fuit');
            // Même réponse qu'un identifiant qui n'existe pas.
            $absent = $b->post($route, ['id' => 999999] + $body);
            assertSame($r->body['error'], $absent->body['error'], $cas . ' : indiscernable d\'un suivi absent');
        }
        // Le suivi n'a pas bougé pour son propriétaire.
        $now = $a->get('suivis')->body['data']['suivis'];
        assertSame($s, $now[0]);
        assertSame(TR_URL, $a->post('suivi-lien', ['id' => $id])->body['data']['url']);
    },
    'suivi-lien : propriétaire seulement, en POST, no-store, lien et identifiants' => function (TestEnv $e) use ($hook): void {
        $c = $e->account();
        $w = $hook($c);
        $id = $c->post('suivi-ajout', ['name' => 'R', 'webhook_id' => $w, 'message_id' => TR_MSG, 'thread_id' => TR_THREAD])->body['data']['suivi']['id'];
        $r = $c->post('suivi-lien', ['id' => $id]);
        assertSame(200, $r->status);
        assertSame(['url' => TR_URL, 'message_id' => TR_MSG, 'thread_id' => TR_THREAD], $r->body['data']);
        assertSame('no-store, private', $r->headers['Cache-Control']);
        assertSame('no-cache', $r->headers['Pragma']);
        assertSame(405, $c->get('suivi-lien')->status, 'jamais en GET');
        assertSame(403, $c->post('suivi-lien', ['id' => $id], [], false)->status, 'sans jeton CSRF');
        assertSame(401, $e->client()->post('suivi-lien', ['id' => $id])->status, 'anonyme');
    },
    'suivi : webhook supprimé du site → suivi gardé sans webhook, lien en 409, renommage et retrait permis' => function (TestEnv $e) use ($hook, $mid): void {
        $c = $e->account();
        $w = $hook($c);
        $id = $c->post('suivi-ajout', ['name' => 'Orphelin', 'webhook_id' => $w, 'message_id' => $mid(1)])->body['data']['suivi']['id'];
        $c->post('suivi-ajout', ['name' => 'Autre', 'webhook_id' => $w, 'message_id' => $mid(2)]);
        $d = $c->post('webhook-suppression', ['id' => $w]);
        assertSame(2, $d->body['data']['detached_tracked']);
        $list = $c->get('suivis')->body['data'];
        assertSame(2, count($list['suivis']));
        assertSame(null, $list['suivis'][0]['webhook']);
        $r = $c->post('suivi-lien', ['id' => $id]);
        assertSame(409, $r->status);
        assertSame('tracked_webhook_missing', $r->body['error']['code']);
        assertSame(200, $c->post('suivi-renommage', ['id' => $id, 'name' => 'Renommé'])->status);
        assertSame(200, $c->post('suivi-retrait', ['id' => $id])->status);
    },
    'suivi : routes et gardes (401 sans session, CSRF, 405, 415)' => function (TestEnv $e) use ($hook): void {
        $c = $e->account();
        $w = $hook($c);
        $anon = $e->client();
        assertSame(401, $anon->get('suivis')->status);
        $posts = ['suivi-ajout' => ['name' => 'X', 'webhook_id' => $w, 'message_id' => TR_MSG], 'suivi-renommage' => ['id' => 1, 'name' => 'X'], 'suivi-retrait' => ['id' => 1], 'suivi-verification' => ['id' => 1], 'suivi-lien' => ['id' => 1]];
        foreach ($posts as $route => $body) {
            assertSame(405, $c->get($route)->status, $route . ' : pas en GET');
            assertSame(401, $anon->post($route, $body)->status, $route . ' : sans session');
            assertSame(403, $c->post($route, $body, [], false)->status, $route . ' : sans jeton CSRF');
            assertSame(403, $c->post($route, $body, ['HTTP_ORIGIN' => 'https://autre.test', 'HTTP_SEC_FETCH_SITE' => 'cross-site'])->status, $route . ' : autre origine');
            assertSame(415, $c->post($route, $body, ['CONTENT_TYPE' => 'text/plain'])->status, $route . ' : pas JSON');
        }
        assertSame(405, $c->post('suivis', [])->status, 'suivis : lecture seule');
        foreach (['PUT', 'PATCH', 'DELETE'] as $method) {
            foreach (array_keys($posts) as $route) {
                assertSame(405, Api::dispatch($method, $route, $e->config)->status, $method . ' ' . $route);
            }
        }
        assertSame(0, $c->get('suivis')->body['data']['quota']['used'], 'aucun de ces refus n\'a écrit');
    },
    'suivi : export (tracked_messages), sans lien ni contenu, et suppression du compte efface les suivis' => function (TestEnv $e) use ($hook, $mid): void {
        $c = $e->account();
        $user = $c->get('moi')->body['data']['user']['username'];
        $uid = $e->userId($user);
        $w = $hook($c);
        $c->post('suivi-ajout', ['name' => 'Règlement', 'webhook_id' => $w, 'message_id' => TR_MSG, 'thread_id' => TR_THREAD, 'verified' => true]);
        $c->post('suivi-ajout', ['name' => 'Autre', 'webhook_id' => $w, 'message_id' => $mid(2)]);
        $b = $e->account();
        $wb = $hook($b, 'B');
        $b->post('suivi-ajout', ['name' => 'Celui de B', 'webhook_id' => $wb, 'message_id' => $mid(3)]);

        $doc = json_decode($c->post('compte-export', [])->json(), true, 32, JSON_THROW_ON_ERROR);
        assertSame(1, $doc['format_version']);
        assertSame(['Autre', 'Règlement'], array_column($doc['tracked_messages'], 'name'));
        $reg = $doc['tracked_messages'][1];
        assertSame(['name', 'webhook_name', 'message_id', 'thread_id', 'last_checked_at', 'created_at', 'updated_at'], array_keys($reg));
        assertSame('Annonces', $reg['webhook_name']);
        assertSame(TR_MSG, $reg['message_id']);
        assertSame(TR_THREAD, $reg['thread_id']);
        assertSame(null, $doc['tracked_messages'][0]['last_checked_at']);
        assertSame(['webhooks', 'messages', 'tracked_messages'], array_slice(array_keys($doc), -3), 'tracked_messages après messages');
        assertTrue(!str_contains(json_encode($doc['tracked_messages']), 'discord.com'), 'le lien n\'est pas répété dans tracked_messages');

        assertSame(2, $e->rowsFor('tracked_messages', $uid));
        $r = $c->post('compte-suppression', ['password' => TestEnv::PASSWORD, 'confirm' => true]);
        assertSame(200, $r->status);
        assertSame(0, $e->rowsFor('tracked_messages', $uid), 'la cascade efface les suivis');
        assertSame(1, $b->get('suivis')->body['data']['quota']['used'], 'ceux des autres comptes restent');
    },
    'suivi : suivi sans webhook dans l\'export, webhook_name null' => function (TestEnv $e) use ($hook): void {
        $c = $e->account();
        $w = $hook($c);
        $c->post('suivi-ajout', ['name' => 'Orphelin', 'webhook_id' => $w, 'message_id' => TR_MSG]);
        $c->post('webhook-suppression', ['id' => $w]);
        $doc = json_decode($c->post('compte-export', [])->json(), true, 32, JSON_THROW_ON_ERROR);
        assertSame(null, $doc['tracked_messages'][0]['webhook_name']);
    },
];

$memoryOnly = [
    'suivi : aucun journal ni réponse d\'erreur ne contient le lien du webhook' => function (): void {
        $e = TestEnv::memory();
        $c = $e->account();
        $id = $c->post('suivi-ajout', ['name' => 'R', 'webhook_url' => TR_URL, 'message_id' => TR_MSG])->body['data']['suivi']['id'];
        $log = tempnam(sys_get_temp_dir(), 'dwm-log');
        $previous = ini_set('error_log', $log);
        try {
            $outs = [
                $c->post('suivi-ajout', ['name' => 'D', 'webhook_url' => TR_URL, 'message_id' => TR_MSG])->json(), // doublon
                $c->post('suivi-ajout', ['name' => 'E', 'webhook_url' => 'pas un lien ' . TR_TOKEN, 'message_id' => TR_MSG])->json(),
            ];
            $e->store->webhooks[0]['url_ciphertext'] = random_bytes(48); // chiffré corrompu
            $r = $c->post('suivi-lien', ['id' => $id]);
            $outs[] = $r->json();
        } finally {
            ini_set('error_log', $previous === false ? '' : $previous);
        }
        $logged = (string) file_get_contents($log);
        unlink($log);
        assertSame(500, $r->status);
        assertSame('webhook_unreadable', $r->body['error']['code']);
        assertTrue(str_contains($logged, 'suivi ' . $id), 'l\'identifiant du suivi est journalisé');
        assertTrue(!str_contains($logged . implode('', $outs), TR_TOKEN) && !str_contains($logged, TR_ID_WH), 'aucun lien dans les journaux ni les réponses');
    },
    'suivi : le lien du webhook n\'est jamais en clair dans le stockage' => function (): void {
        $e = TestEnv::memory();
        $c = $e->account();
        $c->post('suivi-ajout', ['name' => 'R', 'webhook_url' => TR_URL, 'message_id' => TR_MSG]);
        $dump = serialize([$e->store->webhooks, $e->store->tracked]);
        assertTrue(!str_contains($dump, TR_TOKEN) && !str_contains($dump, TR_ID_WH), 'ni dans webhooks, ni dans tracked_messages');
    },
    'suivi : sans clé de chiffrement, un lien collé est refusé en 503 et rien n\'est écrit' => function (): void {
        $e = TestEnv::memory(false);
        $c = $e->account();
        $r = $c->post('suivi-ajout', ['name' => 'R', 'webhook_url' => TR_URL, 'message_id' => TR_MSG]);
        assertSame(503, $r->status);
        assertSame('encryption_key_missing', $r->body['error']['code']);
        assertSame(0, $c->get('suivis')->body['data']['quota']['used']);
    },
    'suivi : le dépôt n\'a aucune méthode d\'envoi vers Discord et toute méthode prend userId en premier' => function (): void {
        $ref = new ReflectionClass(App\Repository\TrackedMessageRepository::class);
        foreach ($ref->getMethods() as $m) {
            assertTrue(preg_match('/send|post|execute|discord/i', $m->getName()) !== 1, $m->getName());
            $first = $m->getParameters()[0] ?? null;
            assertTrue($first !== null && $first->getName() === 'userId' && (string) $first->getType() === 'int', $m->getName() . ' : int $userId en premier');
        }
    },
    'schéma v3 : une seule table ajoutée, user_id en cascade, webhook_id en SET NULL, instructions rejouables' => function (): void {
        $sql = (string) file_get_contents(APP_ROOT . '/database/schema.sql');
        assertSame(3, SchemaMigrator::version($sql));
        $parts = array_values(array_filter(SchemaMigrator::split($sql), static fn (string $p): bool => str_contains($p, 'tracked_messages')));
        assertSame(2, count($parts), 'la table et son index');
        assertTrue(str_starts_with($parts[0], 'CREATE TABLE IF NOT EXISTS tracked_messages'));
        assertTrue(str_starts_with($parts[1], 'CREATE INDEX IF NOT EXISTS tracked_messages_user_name'));
        assertTrue(str_contains($parts[0], 'FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE'));
        assertTrue(str_contains($parts[0], 'FOREIGN KEY (webhook_id) REFERENCES webhooks (id) ON DELETE SET NULL'));
        assertTrue(str_contains($parts[0], 'discord_message_id VARCHAR(20)') && str_contains($parts[0], 'UNIQUE KEY tracked_messages_user_message (user_id, discord_message_id)'));
        // Aucune colonne de contenu.
        assertTrue(preg_match('/\b(content|embeds?|avatar|attachments?)\b/i', preg_replace('/--.*$/m', '', $parts[0]) ?? '') !== 1, 'aucun contenu de message');
        // Rien ne modifie ni ne supprime les tables existantes : toutes les autres instructions sont celles de la v2.
        foreach (SchemaMigrator::split($sql) as $p) {
            assertTrue(preg_match('/\b(DROP|TRUNCATE|INSERT)\b|(?<!ON )DELETE/i', $p) !== 1, 'aucune instruction destructive');
            assertTrue(preg_match('/^ALTER TABLE (users|webhooks|messages|settings|login_attempts|signup_attempts)\b/i', $p) !== 1, 'aucune table v2 modifiée');
        }
    },
    'schéma v3 : migration automatique v2 → v3 au premier appel (doublure de base)' => function (): void {
        // ensureUpToDate : lit settings.schema_version, rejoue le fichier sous verrou, écrit la version du fichier.
        $statements = [];
        $stored = '2';
        $pdo = new class ($statements, $stored) extends PDO {
            public function __construct(public array &$log, public string &$stored)
            {
            }

            public function exec(string $statement): int|false
            {
                $this->log[] = $statement;

                return 0;
            }

            public function prepare(string $query, array $options = []): PDOStatement|false
            {
                return false;
            }
        };
        // La partie qui dépend d'une vraie base (settings, verrou) est couverte par le scénario MariaDB ci-dessous ;
        // ici : le rejeu d'une base v2 ne contient que des CREATE, dont celui de tracked_messages.
        SchemaMigrator::apply($pdo);
        assertTrue(count($statements) > 0);
        foreach ($statements as $s) {
            assertTrue(preg_match('/^(CREATE TABLE IF NOT EXISTS|CREATE INDEX IF NOT EXISTS)/', $s) === 1, 'rejouable : ' . strtok($s, "\n"));
        }
        assertTrue(count(array_filter($statements, static fn (string $s): bool => str_contains($s, 'tracked_messages'))) === 2);
    },
    'schéma v3 : rejeu deux fois et migration d\'une base v2 (MariaDB)' => function (): void {
        $pdo = testPdo();
        SchemaMigrator::apply($pdo);
        SchemaMigrator::apply($pdo);
        assertSame('tracked_messages', $pdo->query("SHOW TABLES LIKE 'tracked_messages'")->fetchColumn());
        $rules = $pdo->query("SELECT CONSTRAINT_NAME, DELETE_RULE FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'tracked_messages'")->fetchAll(PDO::FETCH_KEY_PAIR);
        assertSame('CASCADE', $rules['tracked_messages_user_fk']);
        assertSame('SET NULL', $rules['tracked_messages_webhook_fk']);
        $before = App\Installation::getSetting($pdo, 'schema_version');
        try {
            // Base v2 : la table n'existe pas, la version enregistrée vaut 2.
            $pdo->exec('DROP TABLE tracked_messages');
            App\Installation::setSetting($pdo, 'schema_version', '2');
            assertTrue(SchemaMigrator::ensureUpToDate($pdo), 'v2 → v3 rejoue le fichier');
            assertSame('3', App\Installation::getSetting($pdo, 'schema_version'));
            assertSame('tracked_messages', $pdo->query("SHOW TABLES LIKE 'tracked_messages'")->fetchColumn());
            assertTrue(!SchemaMigrator::ensureUpToDate($pdo), 'puis plus rien à faire');
        } finally {
            if ($before !== null) {
                App\Installation::setSetting($pdo, 'schema_version', $before);
            }
        }
    },
];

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
    $tests[$name . (str_contains($name, 'MariaDB') ? '' : ' (mémoire)')] = $scenario;
}

return $tests;
