<?php

declare(strict_types=1);

use App\Config;
use App\Security\AppKey;
use App\Services;
use Tests\Doubles\TestEnv;

/** Doubles de la base : une « table settings » et une « table webhooks » en tableaux. */
function appKeyHarness(AppKey $key, ?string &$stored, ?array $webhook = null, bool $compareBackup = false): void
{
    $key->ensureWith(
        static function () use (&$stored): ?string {
            return $stored;
        },
        static function (string $id) use (&$stored): void {
            $stored ??= $id; // INSERT IGNORE
        },
        static fn (): ?array => $webhook,
        $compareBackup,
    );
}

function appKeyRoot(?string $key = null, ?string $backupKey = null): string
{
    $local = $key === null ? null : "<?php\nreturn ['app' => ['key' => '" . $key . "']];\n";
    $root = makeTempRoot($local);
    if ($backupKey !== null) {
        file_put_contents($root . '/storage/app-key.php', "<?php\nif (!defined('APP_ROOT')) { exit; }\nreturn ['key' => '" . $backupKey . "'];\n");
    }

    return $root;
}

/** Appelle le code avec un journal capturé ; renvoie ce qui y a été écrit. */
function appKeyCaptureLog(callable $work): string
{
    $log = tempnam(sys_get_temp_dir(), 'dwm-log');
    $previous = ini_set('error_log', $log);
    try {
        $work();
    } finally {
        ini_set('error_log', $previous === false ? '' : $previous);
    }
    $text = (string) file_get_contents($log);
    unlink($log);

    return $text;
}

return [
    'AppKey : clé absente de config.local.php, la copie de secours est lue' => function (): void {
        $key = base64_encode(random_bytes(32));
        $config = Config::load(appKeyRoot(null, $key));
        assertSame($key, $config->appKey());
        // Clé de config invalide : même repli.
        $config = Config::load(appKeyRoot('pas-une-clé', $key));
        assertSame($key, $config->appKey());
        // Clé de config valide : elle l'emporte sur la copie.
        $other = base64_encode(random_bytes(32));
        assertSame($other, Config::load(appKeyRoot($other, $key))->appKey());
        // Rien du tout, ou copie invalide : aucune clé.
        assertSame('', Config::load(appKeyRoot())->appKey());
        assertSame('', Config::load(appKeyRoot(null, 'abc'))->appKey());
        assertSame('missing', (new AppKey(appKeyRoot(), ''))->status());
    },
    'AppKey : installation neuve, la première clé valide devient la référence et la copie est écrite' => function (): void {
        $key = base64_encode(random_bytes(32));
        $root = appKeyRoot($key);
        $appKey = new AppKey($root, $key);
        $stored = null;
        appKeyHarness($appKey, $stored);
        assertSame(bin2hex(sodium_crypto_kdf_derive_from_key(16, 3, 'dwm-keys', base64_decode($key))), $stored);
        assertSame(32, strlen($stored));
        assertSame('ok', $appKey->status());
        assertSame(base64_decode($key), $appKey->key());
        assertTrue(is_file($root . '/storage/app-key.php'));
    },
    'AppKey : storage/app-key.php est créé en 0600 avec la garde APP_ROOT' => function (): void {
        $key = base64_encode(random_bytes(32));
        $root = appKeyRoot($key);
        $stored = null;
        appKeyHarness(new AppKey($root, $key), $stored);
        $file = $root . '/storage/app-key.php';
        assertSame('0600', substr(sprintf('%o', fileperms($file)), -4));
        $code = (string) file_get_contents($file);
        assertTrue(str_contains($code, "defined('APP_ROOT')"), 'garde APP_ROOT');
        assertSame([], glob($root . '/storage/*.tmp') ?: [], 'pas de fichier temporaire');
        // Sans APP_ROOT, le fichier ne fait rien ; avec, il renvoie la clé.
        $out = shell_exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg($file));
        assertSame(null, $out === '' ? null : $out, 'aucune sortie sans APP_ROOT');
        assertSame(['key' => $key], (static fn (): mixed => require $file)());
    },
    'AppKey : une copie existante n\'est jamais écrasée, avertissement sans la clé' => function (): void {
        $key = base64_encode(random_bytes(32));
        $old = base64_encode(random_bytes(32));
        $root = appKeyRoot($key, $old);
        $before = (string) file_get_contents($root . '/storage/app-key.php');
        $stored = null;
        $logged = appKeyCaptureLog(function () use ($root, $key, &$stored): void {
            appKeyHarness(new AppKey($root, $key), $stored, null, true);
        });
        assertSame($before, (string) file_get_contents($root . '/storage/app-key.php'), 'copie intacte');
        assertTrue($logged !== '' && str_contains($logged, 'app-key.php'), 'avertissement journalisé');
        assertTrue(!str_contains($logged, $key) && !str_contains($logged, $old), 'la clé n\'est pas dans le journal');
    },
    'AppKey : hors route etat, une copie existante n\'est ni relue ni comparée' => function (): void {
        $key = base64_encode(random_bytes(32));
        $root = appKeyRoot($key, base64_encode(random_bytes(32)));
        $before = (string) file_get_contents($root . '/storage/app-key.php');
        $stored = null;
        $logged = appKeyCaptureLog(function () use ($root, $key, &$stored): void {
            appKeyHarness(new AppKey($root, $key), $stored);
        });
        assertSame('', $logged, 'aucun avertissement');
        assertSame($before, (string) file_get_contents($root . '/storage/app-key.php'), 'copie intacte');
        assertSame(32, strlen((string) $stored), 'l\'empreinte est tout de même écrite');
    },
    'AppKey : empreinte différente, statut mismatch et copie de secours laissée intacte' => function (): void {
        $key = base64_encode(random_bytes(32));
        $other = base64_encode(random_bytes(32));
        $root = appKeyRoot($key);
        $stored = AppKey::fingerprint(base64_decode($other)); // un autre site a chiffré les webhooks
        $appKey = new AppKey($root, $key);
        appKeyHarness($appKey, $stored);
        assertSame('mismatch', $appKey->status());
        assertSame(AppKey::fingerprint(base64_decode($other)), $stored, 'empreinte jamais remplacée');
        assertTrue(!is_file($root . '/storage/app-key.php'), 'une mauvaise clé n\'est pas copiée');
        $threw = false;
        try {
            $appKey->key();
        } catch (RuntimeException $e) {
            $threw = !str_contains($e->getMessage(), $key);
        }
        assertTrue($threw, 'key() refuse sans fuir la clé');
    },
    'AppKey : sans empreinte mais avec des webhooks, la clé doit savoir les ouvrir' => function (): void {
        $key = base64_encode(random_bytes(32));
        $nonce = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
        $good = [sodium_crypto_secretbox('x', $nonce, base64_decode($key)), $nonce];
        $stored = null;
        $a = new AppKey(appKeyRoot($key), $key);
        appKeyHarness($a, $stored, $good);
        assertSame('ok', $a->status());
        assertSame(32, strlen((string) $stored));

        $stored = null;
        $bad = [sodium_crypto_secretbox('x', $nonce, random_bytes(32)), $nonce];
        $b = new AppKey(appKeyRoot($key), $key);
        appKeyHarness($b, $stored, $bad);
        assertSame('mismatch', $b->status());
        assertSame(null, $stored, 'aucune empreinte figée sur une clé douteuse');
    },
    'AppKey : sans clé valide, rien n\'est généré ni écrit' => function (): void {
        $root = appKeyRoot('invalide');
        $stored = null;
        $appKey = new AppKey($root, 'invalide');
        appKeyHarness($appKey, $stored);
        assertSame('missing', $appKey->status());
        assertSame(null, $stored);
        assertTrue(!is_file($root . '/storage/app-key.php'));
    },
    'AppKey : aucune clé n\'est écrite dans un journal, même quand le dossier storage est illisible' => function (): void {
        $key = base64_encode(random_bytes(32));
        $root = appKeyRoot($key);
        rmdir($root . '/storage');
        file_put_contents($root . '/storage', 'pas un dossier'); // écriture impossible
        $stored = null;
        $logged = appKeyCaptureLog(function () use ($root, $key, &$stored): void {
            appKeyHarness(new AppKey($root, $key), $stored);
        });
        assertTrue(!str_contains($logged, $key) && !str_contains($logged, bin2hex(base64_decode($key))));
        assertTrue(str_contains($logged, 'storage'), 'le problème est signalé');
    },
    'clé différente : ajout et lien répondent 503 encryption_key_mismatch en français, le reste marche' => function (): void {
        $base = TestEnv::memory();
        $s = $base->services;
        $base->services = new Services(
            $s->users, $s->attempts, $s->webhooks, $s->messages, $s->trackedMessages, $s->clock, $s->cipher, $s->hasher, $s->transaction(), AppKey::MISMATCH,
        );
        $c = $base->account();
        $expected = 'Les webhooks enregistrés sont indisponibles : la clé de chiffrement du site a changé. Le propriétaire du site doit restaurer l\'ancien fichier config/config.local.php (ou storage/app-key.php).';
        $r = $c->post('webhook-ajout', ['name' => 'A', 'url' => 'https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyzABCDEFGHIJ']);
        assertSame(503, $r->status);
        assertSame('encryption_key_mismatch', $r->body['error']['code']);
        assertSame($expected, $r->body['error']['message']);
                assertSame(false, $c->data($c->get('moi'))['webhooks_available']);
        assertSame(200, $c->get('webhooks')->status, 'la liste marche');
    },
    'clé différente : lien d\'un webhook existant en 503, export avec url null' => function (): void {
        $e = TestEnv::memory();
        $c = $e->account();
        $uid = array_key_first($e->store->users);
        $e->seedWebhook($uid, 'Annonces', 'https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyzABCDEFGHIJ');
        $s = $e->services;
        $e->services = new Services(
            $s->users, $s->attempts, $s->webhooks, $s->messages, $s->trackedMessages, $s->clock, $s->cipher, $s->hasher, $s->transaction(), AppKey::MISMATCH,
        );
        $c2 = $e->client();
        $c2->session = $c->session;
        $c2->csrf = $c->csrf;
        $id = $e->store->webhooks[0]['id'];
        $r = $c2->post('webhook-lien', ['id' => $id]);
        assertSame(503, $r->status);
        assertSame('encryption_key_mismatch', $r->body['error']['code']);
        $doc = json_decode($c2->post('compte-export', [])->json(), true, 32, JSON_THROW_ON_ERROR);
        assertSame(null, $doc['webhooks'][0]['url']);
        assertSame(true, $doc['webhooks'][0]['url_unavailable']);
    },
    'état : webhook_encryption vaut ok, missing ou mismatch, sans secret' => function (): void {
        $key = base64_encode(random_bytes(32));
        $json = static function (string $root): string {
            $ctx = new App\Http\Context(Config::load($root), new App\Http\Request(['REQUEST_METHOD' => 'GET'], [], ''));

            return (new App\Http\StatusController($ctx))->show()->json();
        };
        assertTrue(str_contains($json(appKeyRoot($key)), '"webhook_encryption":"ok"'));
        $raw = $json(appKeyRoot('invalide'));
        assertTrue(str_contains($raw, '"webhook_encryption":"missing"'));
        assertTrue(!str_contains($raw, $key));
    },
];
