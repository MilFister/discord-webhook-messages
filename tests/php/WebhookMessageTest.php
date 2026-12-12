<?php

/**
 * Webhooks chiffrés et messages enregistrés (lot 5, § 17.6 à 17.8). Les scénarios reçoivent un TestEnv :
 * en mémoire (toujours), puis sur MariaDB quand DB_* est défini, sinon ils sont sautés avec un message.
 */

declare(strict_types=1);

use App\Http\Api;
use App\Quotas;
use App\Security\WebhookCipher;
use App\Security\WebhookUrl;
use App\Validation\MessageContent;
use App\Validation\Name;
use Tests\Doubles\TestClient;
use Tests\Doubles\TestEnv;

const WH_ID = '123456789012345678';
const WH_TOKEN = 'AbCdEf-gh_IJkl0123456789secretTOKEN-a1b2';
const WH_URL = 'https://discord.com/api/webhooks/' . WH_ID . '/' . WH_TOKEN;

/** Lien valide et distinct pour chaque n. */
$hook = static fn (int $n): string => 'https://discord.com/api/webhooks/' . str_pad((string) $n, 18, '7', STR_PAD_LEFT) . '/tok' . $n . 'XyZ-secret';
$msg = static fn (string $text = 'Bonjour', array $extra = []): array => ['v' => 3, 'content' => $text, 'embeds' => [['title' => 'Titre', 'fields' => [['name' => 'a', 'value' => 'b', 'inline' => true]]]]] + $extra;

$tests = []; // ne pas hériter des scénarios du fichier précédent (le lanceur réutilise la variable)
/** @var array<string, callable(TestEnv): void> $scenarios */
$scenarios = [
    'webhook : ajout, liste (nom et fin du lien seulement), aucun lien en clair dans les réponses' => function (TestEnv $e) use ($hook): void {
        $c = $e->account();
        $r = $c->post('webhook-ajout', ['name' => '  Annonces ', 'url' => WH_URL]);
        assertSame(201, $r->status);
        $w = $r->body['data']['webhook'];
        assertSame('Annonces', $w['name']);
        assertSame('a1b2', $w['hint']);
        assertSame(['used' => 1, 'max' => 50], $r->body['data']['quota']);
        $list = $c->get('webhooks');
        assertSame(200, $list->status);
        assertSame([['id' => $w['id'], 'name' => 'Annonces', 'hint' => 'a1b2', 'created_at' => $w['created_at'], 'updated_at' => $w['updated_at']]], $list->body['data']['webhooks']);
        foreach ([$r->json(), $list->json()] as $json) {
            assertTrue(!str_contains($json, WH_TOKEN) && !str_contains($json, WH_ID) && !str_contains($json, 'discord.com'), 'aucun lien dans la réponse');
        }
    },
    'webhook : lien normalisé (v10, sans schéma) et doublon refusé avec le nom existant' => function (TestEnv $e): void {
        $c = $e->account();
        assertSame(201, $c->post('webhook-ajout', ['name' => 'A', 'url' => 'discordapp.com/api/v10/webhooks/' . WH_ID . '/' . WH_TOKEN . '/'])->status);
        $r = $c->post('webhook-ajout', ['name' => 'B', 'url' => WH_URL]);
        assertSame(409, $r->status);
        assertSame('webhook_exists', $r->body['error']['code']);
        assertTrue(str_contains($r->body['error']['message'], '« A »'));
        assertSame('A', $r->body['error']['existing']['name']);
        $reveal = $c->post('webhook-lien', ['id' => $r->body['error']['existing']['id']]);
        assertSame(WH_URL, $reveal->body['data']['url'], 'le lien stocké est le lien canonique');
    },
    'webhook : lien invalide et nom invalide refusés en français' => function (TestEnv $e): void {
        $c = $e->account();
        $r = $c->post('webhook-ajout', ['name' => 'X', 'url' => 'https://exemple.fr/api/webhooks/' . WH_ID . '/' . WH_TOKEN]);
        assertSame(422, $r->status);
        assertSame('invalid_webhook_url', $r->body['error']['code']);
        assertTrue(str_contains($r->body['error']['message'], '/api/webhooks/'));
        assertTrue(!str_contains($r->json(), WH_TOKEN), 'le jeton ne revient pas dans l\'erreur');
        foreach (['', '   ', str_repeat('é', 81), 12, null] as $bad) {
            $r = $c->post('webhook-ajout', ['name' => $bad, 'url' => WH_URL]);
            assertSame('invalid_name', $r->body['error']['code'], var_export($bad, true));
        }
        assertSame(0, $e->rowsFor('webhooks', $e->userId($c->get('moi')->body['data']['user']['username'])));
    },
    'webhook-lien : POST, CSRF, no-store, propriétaire seulement' => function (TestEnv $e): void {
        $c = $e->account();
        $id = $c->post('webhook-ajout', ['name' => 'A', 'url' => WH_URL])->body['data']['webhook']['id'];
        $r = $c->post('webhook-lien', ['id' => $id]);
        assertSame(200, $r->status);
        assertSame(WH_URL, $r->body['data']['url']);
        assertSame('no-store, private', $r->headers['Cache-Control']);
        assertSame('no-cache', $r->headers['Pragma']);
        assertSame(405, $c->get('webhook-lien')->status, 'jamais en GET (le lien ne passe pas dans une URL)');
        assertSame(403, $c->post('webhook-lien', ['id' => $id], [], false)->status, 'sans jeton CSRF');
        assertSame(403, $c->post('webhook-lien', ['id' => $id], ['HTTP_ORIGIN' => 'https://autre.test', 'HTTP_SEC_FETCH_SITE' => 'cross-site'])->status);
        assertSame(401, $e->client()->post('webhook-lien', ['id' => $id])->status, 'anonyme');
        foreach ([0, -1, '1', 1.5, null] as $bad) {
            assertSame('invalid_id', $c->post('webhook-lien', ['id' => $bad])->body['error']['code']);
        }
    },
    'webhook : renommage et suppression' => function (TestEnv $e): void {
        $c = $e->account();
        $id = $c->post('webhook-ajout', ['name' => 'A', 'url' => WH_URL])->body['data']['webhook']['id'];
        $e->clock?->advance(60);
        $r = $c->post('webhook-renommage', ['id' => $id, 'name' => 'Nouveau']);
        assertSame('Nouveau', $r->body['data']['webhook']['name']);
        assertSame('Nouveau', $c->get('webhooks')->body['data']['webhooks'][0]['name']);
        assertSame(200, $c->post('webhook-renommage', ['id' => $id, 'name' => 'Nouveau'])->status, 'même nom : pas un 404');
        assertSame('invalid_name', $c->post('webhook-renommage', ['id' => $id, 'name' => ''])->body['error']['code']);
        $d = $c->post('webhook-suppression', ['id' => $id]);
        assertSame(['deleted' => true, 'quota' => ['used' => 0, 'max' => 50], 'detached_tracked' => 0], $d->body['data']);
        assertSame(404, $c->post('webhook-suppression', ['id' => $id])->status);
        assertSame(404, $c->post('webhook-lien', ['id' => $id])->status);
    },
    'webhook : quota de 50, le 51e est refusé avec un message clair' => function (TestEnv $e) use ($hook): void {
        $c = $e->account();
        for ($n = 1; $n <= Quotas::WEBHOOKS; $n++) {
            assertSame(201, $c->post('webhook-ajout', ['name' => "W$n", 'url' => $hook($n)])->status, "webhook $n");
        }
        $r = $c->post('webhook-ajout', ['name' => 'W51', 'url' => $hook(51)]);
        assertSame(409, $r->status);
        assertSame('quota_exceeded', $r->body['error']['code']);
        assertSame('Vous avez atteint 50 webhooks enregistrés. Supprimez-en un pour en ajouter un autre.', $r->body['error']['message']);
        $list = $c->get('webhooks');
        assertSame(50, count($list->body['data']['webhooks']));
        assertSame(['used' => 50, 'max' => 50], $list->body['data']['quota']);
        $other = $e->account();
        assertSame(201, $other->post('webhook-ajout', ['name' => 'Autre compte', 'url' => $hook(1)])->status, 'le quota est par compte');
    },
    'messages : création, liste, lecture, modification, renommage, suppression' => function (TestEnv $e) use ($msg): void {
        $c = $e->account();
        $r = $c->post('message-creation', ['name' => 'Soirée', 'content' => $msg('Salut')]);
        assertSame(201, $r->status);
        $m = $r->body['data']['message'];
        assertSame('Soirée', $m['name']);
        assertSame(1, $m['embed_count']);
        assertTrue($m['size_bytes'] > 0 && !array_key_exists('content', $m));
        assertSame(['used' => 1, 'max' => 200], $r->body['data']['quota']);
        $id = $m['id'];

        $e->clock?->advance(60);
        $second = $c->post('message-creation', ['name' => 'Deuxième', 'content' => $msg('Deux')])->body['data']['message'];
        $list = $c->get('messages')->body['data'];
        assertSame([$second['id'], $id], array_column($list['messages'], 'id'), 'le plus récent d\'abord');
        assertSame(65536, $list['max_size_bytes']);
        assertSame(200, $list['quota']['max']);

        assertSame(422, $c->get('message')->status, 'id absent');

        $e->clock?->advance(60);
        $u = $c->post('message-modification', ['id' => $id, 'content' => $msg('Changé')]);
        assertSame(200, $u->status);
        assertSame('Soirée', $u->body['data']['message']['name'], 'sans « name », le nom reste');
        $e->clock?->advance(60);
        $rn = $c->post('message-renommage', ['id' => $id, 'name' => 'Renommé']);
        assertSame('Renommé', $rn->body['data']['message']['name']);
        assertSame($id, $c->get('messages')->body['data']['messages'][0]['id'], 'un message renommé remonte');
        assertSame(200, $c->post('message-renommage', ['id' => $id, 'name' => 'Renommé'])->status, 'même nom : pas un 404');

        $d = $c->post('message-suppression', ['id' => $id]);
        assertSame(['deleted' => true, 'quota' => ['used' => 1, 'max' => 200]], $d->body['data']);
        assertSame(404, $c->post('message-suppression', ['id' => $id])->status);
    },
    'messages : le contenu relu est celui qui a été normalisé (format brouillon v3)' => function (TestEnv $e) use ($msg): void {
        $c = $e->account();
        $id = $c->post('message-creation', ['name' => 'N', 'content' => ['v' => 3, 'content' => 'é / « »']])->body['data']['message']['id'];
        $content = $c->data($c->post('message-duplication', ['id' => $id]))['message'];
        assertSame('N (copie)', $content['name']);
        $stored = $e->services->messages->find($e->userId($c->get('moi')->body['data']['user']['username']), $id);
        assertSame(
            '{"v":3,"content":"é / « »","username":"","avatar_url":"","embeds":[],"proteger":true,"silencieux":false,"masquerLiens":false,"fil":false,"filId":"","forum":false,"forumTitre":""}',
            $stored['content'],
        );
        assertSame(strlen($stored['content']), $stored['size_bytes']);
    },
    'messages : champs interdits refusés, rien n\'est stocké (webhookUrl, fichiers)' => function (TestEnv $e) use ($msg): void {
        $c = $e->account();
        $uid = $e->userId($c->get('moi')->body['data']['user']['username']);
        $bad = [
            $msg('x', ['webhookUrl' => WH_URL]),
            $msg('x', ['fichiers' => [['nom' => 'a.png']]]),
            $msg('x', ['files' => []]),
            $msg('x', ['attachments' => []]),
            $msg('x', ['inconnu' => 1]),
            ['v' => 2, 'content' => 'x'],
            ['content' => 'x'],
            $msg('x', ['proteger' => 'oui']),
            array_replace($msg('x'), ['content' => 12]),
            ['v' => 3, 'embeds' => [['title' => 'a', 'webhook' => 'x']]],
            ['v' => 3, 'embeds' => array_fill(0, 11, [])],
            ['v' => 3, 'embeds' => [['fields' => array_fill(0, 26, ['name' => 'a', 'value' => 'b'])]]],
            ['v' => 3, 'embeds' => [['author' => ['name' => 'a', 'secret' => 'b']]]],
            ['v' => 3, 'embeds' => 'non'],
        ];
        foreach ($bad as $i => $content) {
            $r = $c->post('message-creation', ['name' => 'N', 'content' => $content]);
            assertSame(422, $r->status, "contenu interdit n° $i");
            assertSame('invalid_message_content', $r->body['error']['code']);
        }
        assertSame('invalid_message_content', $c->post('message-creation', ['name' => 'N'])->body['error']['code']);
        assertSame('invalid_name', $c->post('message-creation', ['name' => '', 'content' => $msg()])->body['error']['code']);
        assertSame(0, $e->rowsFor('messages', $uid));
    },
    'messages : 64 Ko acceptés, 64 Ko + 1 octet refusés (création et modification)' => function (TestEnv $e): void {
        $c = $e->account();
        $size = static fn (string $text): int => MessageContent::normalize(['v' => 3, 'content' => $text])['size'];
        $pad = Quotas::MESSAGE_BYTES - $size('');
        $ok = $c->post('message-creation', ['name' => 'Pile', 'content' => ['v' => 3, 'content' => str_repeat('a', $pad)]]);
        assertSame(201, $ok->status);
        assertSame(65536, $ok->body['data']['message']['size_bytes']);
        $big = ['v' => 3, 'content' => str_repeat('a', $pad + 1)];
        $r = $c->post('message-creation', ['name' => 'Trop', 'content' => $big]);
        assertSame(413, $r->status);
        assertSame('message_too_large', $r->body['error']['code']);
        assertSame('Ce message pèse 65 Ko : un message enregistré pèse 64 Ko au maximum. Retirez du texte ou un embed.', $r->body['error']['message']);
        $id = $ok->body['data']['message']['id'];
        assertSame(413, $c->post('message-modification', ['id' => $id, 'content' => $big])->status);
        assertSame(65536, $c->get('messages')->body['data']['messages'][0]['size_bytes'], 'le message précédent est intact');
    },
    'messages : quota de 200, le 201e est refusé (création et duplication)' => function (TestEnv $e) use ($msg): void {
        $c = $e->account();
        $uid = $e->userId($c->get('moi')->body['data']['user']['username']);
        $json = MessageContent::normalize($msg())['json'];
        for ($n = 1; $n < Quotas::MESSAGES; $n++) {
            $e->seedMessage($uid, "M$n", $json);
        }
        $last = $c->post('message-creation', ['name' => 'M200', 'content' => $msg()]);
        assertSame(201, $last->status);
        assertSame(['used' => 200, 'max' => 200], $last->body['data']['quota']);
        $r = $c->post('message-creation', ['name' => 'M201', 'content' => $msg()]);
        assertSame(409, $r->status);
        assertSame('quota_exceeded', $r->body['error']['code']);
        assertSame('Vous avez atteint 200 messages enregistrés. Supprimez-en un pour en enregistrer un autre.', $r->body['error']['message']);
        assertSame(409, $c->post('message-duplication', ['id' => $last->body['data']['message']['id']])->status);
        assertSame(200, $e->rowsFor('messages', $uid));
    },
    'messages : duplication (nom par défaut, nom donné, copie coupée à 80 caractères)' => function (TestEnv $e) use ($msg): void {
        $c = $e->account();
        $id = $c->post('message-creation', ['name' => 'Annonce', 'content' => $msg('Texte')])->body['data']['message']['id'];
        $copy = $c->post('message-duplication', ['id' => $id]);
        assertSame(201, $copy->status);
        assertSame('Annonce (copie)', $copy->body['data']['message']['name']);
        assertSame(['used' => 2, 'max' => 200], $copy->body['data']['quota']);
        assertTrue($copy->body['data']['message']['id'] !== $id);
        $named = $c->post('message-duplication', ['id' => $id, 'name' => 'Autre nom']);
        assertSame('Autre nom', $named->body['data']['message']['name']);
        $long = $c->post('message-creation', ['name' => str_repeat('é', 80), 'content' => $msg()])->body['data']['message']['id'];
        $cut = $c->post('message-duplication', ['id' => $long])->body['data']['message']['name'];
        assertSame(80, mb_strlen($cut));
        assertTrue(str_ends_with($cut, ' (copie)'));
        assertSame('invalid_name', $c->post('message-duplication', ['id' => $id, 'name' => ''])->body['error']['code']);
    },
    'isolation : un autre compte reçoit 404 partout, et ses listes sont vides (critère 14)' => function (TestEnv $e) use ($msg): void {
        $a = $e->account();
        $b = $e->account();
        $wid = $a->post('webhook-ajout', ['name' => 'Privé', 'url' => WH_URL])->body['data']['webhook']['id'];
        $mid = $a->post('message-creation', ['name' => 'Secret', 'content' => $msg('confidentiel')])->body['data']['message']['id'];

        foreach ([
            ['webhook-lien', ['id' => $wid]],
            ['webhook-renommage', ['id' => $wid, 'name' => 'Piraté']],
            ['webhook-suppression', ['id' => $wid]],
            ['message-modification', ['id' => $mid, 'content' => $msg('piraté')]],
            ['message-duplication', ['id' => $mid]],
            ['message-renommage', ['id' => $mid, 'name' => 'Piraté']],
            ['message-suppression', ['id' => $mid]],
        ] as [$route, $body]) {
            $r = $b->post($route, $body);
            assertSame(404, $r->status, $route);
            assertSame('not_found', $r->body['error']['code'], $route);
            assertTrue(!str_contains($r->json(), WH_TOKEN) && !str_contains($r->json(), 'confidentiel'), $route);
        }
        $read = $b->get('message');
        assertSame(422, $read->status, 'id absent');
        $getRoute = static function (TestClient $client, int $id) use ($e): int {
            $ctx = new App\Http\Context($e->config, new App\Http\Request(['REQUEST_METHOD' => 'GET', 'REMOTE_ADDR' => $client->ip, 'HTTP_HOST' => 'example.test'], ['id' => (string) $id], ''), $client->session, $e->services, $e->services->clock);

            return Api::dispatch('GET', 'message', $e->config, $ctx)->status;
        };
        assertSame(404, $getRoute($b, $mid), 'lecture d\'un message d\'autrui');
        assertSame(200, $getRoute($a, $mid), 'le propriétaire le lit');
        assertSame([], $b->get('webhooks')->body['data']['webhooks']);
        assertSame([], $b->get('messages')->body['data']['messages']);
        assertSame(0, $b->get('webhooks')->body['data']['quota']['used']);

        // Les ressources d'A sont intactes, et la même réponse vaut pour un identifiant inexistant.
        assertSame('Privé', $a->get('webhooks')->body['data']['webhooks'][0]['name']);
        assertSame('Secret', $a->get('messages')->body['data']['messages'][0]['name']);
        assertSame(WH_URL, $a->post('webhook-lien', ['id' => $wid])->body['data']['url']);
        $missing = $b->post('webhook-lien', ['id' => 999999]);
        $foreign = $b->post('webhook-lien', ['id' => $wid]);
        assertSame($missing->body, $foreign->body, 'inexistant et étranger : même réponse');
    },
    'export : webhooks (lien en entier) et messages du seul compte' => function (TestEnv $e) use ($msg): void {
        $a = $e->account();
        $b = $e->account();
        $a->post('webhook-ajout', ['name' => 'Annonces', 'url' => WH_URL]);
        $a->post('message-creation', ['name' => 'Soirée', 'content' => $msg('Salut')]);
        $b->post('message-creation', ['name' => 'Chez B', 'content' => $msg('autre')]);
        $r = $a->post('compte-export', []);
        assertSame(200, $r->status);
        $doc = json_decode($r->json(), true, 32, JSON_THROW_ON_ERROR);
        assertSame(1, count($doc['webhooks']));
        assertSame(WH_URL, $doc['webhooks'][0]['url']);
        assertSame('Annonces', $doc['webhooks'][0]['name']);
        assertSame(['name', 'url', 'created_at', 'updated_at'], array_keys($doc['webhooks'][0]));
        assertSame(1, count($doc['messages']));
        assertSame('Soirée', $doc['messages'][0]['name']);
        assertSame('Salut', $doc['messages'][0]['content']['content']);
        assertSame(3, $doc['messages'][0]['content']['v']);
        assertTrue(!str_contains($r->json(), 'Chez B'));
    },
];

$memoryOnly = [
    'chiffrement : aller-retour, nonce différent à chaque lien, clé exacte requise' => function (): void {
        $key = base64_encode(random_bytes(32));
        $cipher = WebhookCipher::fromBase64($key) ?? throw new RuntimeException('clé refusée');
        $one = $cipher->encrypt(WH_URL);
        $two = $cipher->encrypt(WH_URL);
        assertSame(WH_URL, $cipher->decrypt($one['ciphertext'], $one['nonce']));
        assertSame(WH_URL, $cipher->decrypt($two['ciphertext'], $two['nonce']));
        assertSame(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES, strlen($one['nonce']));
        assertTrue($one['nonce'] !== $two['nonce'], 'nonce différent');
        assertTrue($one['ciphertext'] !== $two['ciphertext'], 'chiffré différent pour le même lien');
        assertSame($one['lookup'], $two['lookup'], 'même empreinte pour détecter un doublon');
        assertSame('a1b2', $one['hint']);
        assertTrue(!str_contains($one['ciphertext'], WH_TOKEN) && !str_contains($one['ciphertext'], 'discord'));
        $other = WebhookCipher::fromBase64(base64_encode(random_bytes(32)));
        assertSame(null, $other->decrypt($one['ciphertext'], $one['nonce']), 'autre clé : illisible');
        assertSame(null, $cipher->decrypt($one['ciphertext'], 'court'), 'nonce de mauvaise taille');
        $tampered = $one['ciphertext'];
        $tampered[0] = $tampered[0] === 'a' ? 'b' : 'a';
        assertSame(null, $cipher->decrypt($tampered, $one['nonce']), 'chiffré modifié');
        foreach (['', 'pas du base64 !!', base64_encode(random_bytes(16)), base64_encode(random_bytes(33))] as $bad) {
            assertSame(null, WebhookCipher::fromBase64($bad), 'clé invalide : ' . $bad);
        }
    },
    'webhook : la ligne stockée ne contient ni le lien, ni l\'identifiant, ni le jeton (critère 13)' => function (): void {
        $e = TestEnv::memory();
        $c = $e->account();
        assertSame(201, $c->post('webhook-ajout', ['name' => 'A', 'url' => WH_URL])->status);
        $rows = $e->store->webhooks;
        assertSame(1, count($rows));
        $row = $rows[0];
        $dump = serialize($row) . bin2hex($row['url_ciphertext']);
        foreach ([WH_URL, WH_TOKEN, WH_ID, 'discord.com', 'api/webhooks', base64_encode(WH_URL)] as $clear) {
            assertTrue(!str_contains($dump, $clear), 'en clair : ' . $clear);
        }
        assertSame('a1b2', $row['url_hint']);
        assertSame(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES, strlen($row['url_nonce']));
        assertTrue(strlen($row['url_ciphertext']) <= 512);
        assertSame(32, strlen($row['url_lookup']));
        // Deux liens identiques, deux nonces différents.
        $c2 = $e->account();
        $c2->post('webhook-ajout', ['name' => 'A', 'url' => WH_URL]);
        assertTrue($e->store->webhooks[0]['url_nonce'] !== $e->store->webhooks[1]['url_nonce']);
        assertTrue($e->store->webhooks[0]['url_ciphertext'] !== $e->store->webhooks[1]['url_ciphertext']);
    },
    'webhook : aucun journal ne contient le lien, même en cas d\'erreur interne' => function (): void {
        $e = TestEnv::memory();
        $c = $e->account();
        $id = $c->post('webhook-ajout', ['name' => 'A', 'url' => WH_URL])->body['data']['webhook']['id'];
        $e->store->webhooks[0]['url_ciphertext'] = random_bytes(48); // chiffré corrompu
        $log = tempnam(sys_get_temp_dir(), 'dwm-log');
        $previous = ini_set('error_log', $log);
        try {
            $r = $c->post('webhook-lien', ['id' => $id]);
        } finally {
            ini_set('error_log', $previous === false ? '' : $previous);
        }
        $logged = (string) file_get_contents($log);
        unlink($log);
        assertSame(500, $r->status);
        assertSame('webhook_unreadable', $r->body['error']['code']);
        assertSame('Ce webhook enregistré ne peut pas être lu. Supprimez-le, puis ajoutez-le à nouveau.', $r->body['error']['message']);
        assertTrue(!str_contains($logged . $r->json(), WH_TOKEN) && str_contains($logged, (string) $id));
        // Une route sans erreur dans le code ne laisse pas non plus de lien au journal.
        $good = TestEnv::memory();
        $g = $good->account();
        $previous = ini_set('error_log', $log);
        try {
            $g->post('webhook-ajout', ['name' => 'B', 'url' => WH_URL]);
            $g->post('webhook-ajout', ['name' => 'C', 'url' => 'pas un lien ' . WH_TOKEN]);
        } finally {
            ini_set('error_log', $previous === false ? '' : $previous);
        }
        assertTrue(!str_contains((string) @file_get_contents($log), WH_TOKEN));
        @unlink($log);
    },
    'sans clé valide : ajout et lien répondent 503 en français, rien n\'est généré' => function (): void {
        $e = TestEnv::memory(false);
        $c = $e->account();
        $r = $c->post('webhook-ajout', ['name' => 'A', 'url' => WH_URL]);
        assertSame(503, $r->status);
        assertSame('encryption_key_missing', $r->body['error']['code']);
        assertSame(
            'Les webhooks enregistrés sont indisponibles : la clé de chiffrement du site est absente. Le propriétaire du site doit restaurer le fichier config/config.local.php depuis sa sauvegarde. Vous pouvez toujours coller un lien à la main.',
            $r->body['error']['message'],
        );
        $e->store->webhooks[] = ['id' => 99, 'user_id' => array_key_first($e->store->users), 'name' => 'Ancien', 'url_ciphertext' => 'x', 'url_nonce' => str_repeat('n', 24), 'url_lookup' => str_repeat('l', 32), 'url_hint' => 'a1b2', 'created_at' => '2026-12-01 10:00:00', 'updated_at' => '2026-12-01 10:00:00'];
        $link = $c->post('webhook-lien', ['id' => 99]);
        assertSame(503, $link->status);
        assertSame('encryption_key_missing', $link->body['error']['code']);
        // Le reste fonctionne sans clé : liste, renommage, suppression, messages.
        assertSame('Ancien', $c->get('webhooks')->body['data']['webhooks'][0]['name']);
        assertSame(200, $c->post('webhook-renommage', ['id' => 99, 'name' => 'Renommé'])->status);
        assertSame(201, $c->post('message-creation', ['name' => 'M', 'content' => ['v' => 3]])->status);
        $export = json_decode($c->post('compte-export', [])->json(), true);
        assertSame(null, $export['webhooks'][0]['url']);
        assertSame(true, $export['webhooks'][0]['url_unavailable']);
        assertSame(200, $c->post('webhook-suppression', ['id' => 99])->status);
        // Aucune clé n'a été écrite par l'API.
        assertTrue(!is_file($e->config->root() . '/storage/app-key.php') && !is_file($e->config->root() . '/config/config.local.php'));
        assertSame('', $e->config->appKey());
    },
    'WebhookUrl : liens valides normalisés vers https://discord.com/api/…' => function (): void {
        $canon = WH_URL;
        $valid = [
            WH_URL, WH_URL . '/', 'https://discord.com/api/v10/webhooks/' . WH_ID . '/' . WH_TOKEN,
            'https://discordapp.com/api/webhooks/' . WH_ID . '/' . WH_TOKEN,
            'https://canary.discord.com/api/webhooks/' . WH_ID . '/' . WH_TOKEN,
            'https://ptb.discord.com/api/v9/webhooks/' . WH_ID . '/' . WH_TOKEN . '/',
            'discord.com/api/webhooks/' . WH_ID . '/' . WH_TOKEN,
            'discordapp.com/api/webhooks/' . WH_ID . '/' . WH_TOKEN,
            'canary.discord.com/api/v10/webhooks/' . WH_ID . '/' . WH_TOKEN . '/',
            'ptb.discord.com/api/webhooks/' . WH_ID . '/' . WH_TOKEN,
            'DISCORD.com/api/webhooks/' . WH_ID . '/' . WH_TOKEN,
            "  https://discord.com/api/webhooks/" . WH_ID . "/" . substr(WH_TOKEN, 0, 10) . "\n" . substr(WH_TOKEN, 10) . ' ',
        ];
        foreach ($valid as $input) {
            $r = WebhookUrl::parse($input);
            assertSame($canon, $r['url'] ?? null, 'accepte ' . json_encode($input));
            assertSame(WH_ID, $r['id']);
            assertSame(WH_TOKEN, $r['token']);
        }
        foreach (['12345678901234567', '12345678901234567890'] as $id) {
            assertSame('https://discord.com/api/webhooks/' . $id . '/abc', WebhookUrl::parse("https://discord.com/api/webhooks/$id/abc")['url']);
        }
    },
    'WebhookUrl : liens invalides refusés' => function (): void {
        $t = WH_TOKEN;
        $i = WH_ID;
        $invalid = [
            'http, pas https' => "http://discord.com/api/webhooks/$i/$t",
            'autre domaine' => "https://exemple.fr/api/webhooks/$i/$t",
            'domaine déguisé' => "https://discord.com.exemple.fr/api/webhooks/$i/$t",
            'sous-domaine inconnu' => "https://evil.discord.com/api/webhooks/$i/$t",
            'sans schéma, hôte inconnu' => "exemple.fr/api/webhooks/$i/$t",
            'sans schéma, hôte déguisé' => "discord.com.exemple.fr/api/webhooks/$i/$t",
            'sans schéma, sous-domaine inconnu' => "evil.discord.com/api/webhooks/$i/$t",
            'schéma étranger' => "ftp://discord.com/api/webhooks/$i/$t",
            'id trop court' => "https://discord.com/api/webhooks/1234567890123456/$t",
            'id trop long' => "https://discord.com/api/webhooks/123456789012345678901/$t",
            'id non numérique' => 'https://discord.com/api/webhooks/12345678901234567x/' . $t,
            'jeton absent' => "https://discord.com/api/webhooks/$i/",
            'jeton interdit' => "https://discord.com/api/webhooks/$i/ab\$cd",
            'mauvais chemin' => 'https://discord.com/channels/123456/789012',
            'paramètres en plus' => WH_URL . '?thread_id=1',
            'segment en plus' => WH_URL . '/slack',
            'version invalide' => "https://discord.com/api/vx/webhooks/$i/$t",
            'vide' => '',
            'blancs' => '   ',
            'trop long' => 'https://discord.com/api/webhooks/' . $i . '/' . str_repeat('a', 600),
            'pas une chaîne (nombre)' => 12,
            'pas une chaîne (tableau)' => [WH_URL],
            'null' => null,
            'UTF-8 invalide' => "https://discord.com/api/webhooks/$i/\xff",
        ];
        foreach ($invalid as $why => $input) {
            assertSame(null, WebhookUrl::parse($input), 'refuse : ' . $why);
        }
        assertTrue(str_starts_with(WebhookUrl::MESSAGE_INVALIDE, 'Ce lien n\'est pas celui d\'un webhook.'));
    },
    'Name : espaces réduites, contrôles remplacés, 1 à 80 caractères' => function (): void {
        assertSame('a b c', Name::clean("  a \n\t b   c "));
        assertSame(str_repeat('é', 80), Name::clean(str_repeat('é', 80)));
        foreach ([str_repeat('é', 81), '', " \n ", 5, null, ['a'], "\xff"] as $bad) {
            assertSame(null, Name::clean($bad));
        }
    },
    'MessageContent : valeurs par défaut du brouillon v3, embeds normalisés' => function (): void {
        $r = MessageContent::normalize(['v' => 3, 'embeds' => [['title' => 'T', 'author' => ['name' => 'N'], 'fields' => [['name' => 'a', 'value' => 'b']]]]]);
        assertSame(true, $r['content']['proteger']);
        assertSame(false, $r['content']['silencieux']);
        assertSame('', $r['content']['filId']);
        assertSame(1, $r['embed_count']);
        assertSame(['name' => 'N', 'url' => '', 'icon_url' => ''], $r['content']['embeds'][0]['author']);
        assertSame([['name' => 'a', 'value' => 'b', 'inline' => false]], $r['content']['embeds'][0]['fields']);
        assertSame(strlen($r['json']), $r['size']);
        $keys = array_keys($r['content']);
        assertSame(['v', 'content', 'username', 'avatar_url', 'embeds', 'proteger', 'silencieux', 'masquerLiens', 'fil', 'filId', 'forum', 'forumTitre'], $keys);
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
    $tests[$name] = $scenario;
}

return $tests;
