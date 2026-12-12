<?php

/**
 * Garde-fous de sécurité des messages suivis (lot 6, docs/securite.md § 11).
 * Ces tests échouent si :
 *  - le serveur (src/) se met à contacter Discord, ou si le code serveur des suivis parle de DELETE, PATCH ou d'adresse de webhook ;
 *  - le navigateur (frontend/src) fait un DELETE, un PATCH ailleurs que dans discord/suivi.js, ou un POST vers Discord ailleurs
 *    que dans l'envoi normal (discord/transport.js) ;
 *  - le lien du webhook d'un suivi apparaît en clair dans le stockage, dans les journaux ou dans une réponse d'erreur.
 * Le volet dynamique côté navigateur (corps du PATCH, hash, localStorage, erreurs affichées) est dans
 * frontend/tests/unit/garde-fous-suivis.test.js.
 */

declare(strict_types=1);

use App\Repository\TrackedMessageRepository;
use App\Services;
use Tests\Doubles\MemoryTrackedMessageRepository;
use Tests\Doubles\TestEnv;

const GF_ID_WH = '223456789012345679';
const GF_TOKEN = 'GardeFouJETONfactice-0123456789abcdef-z9';
const GF_URL = 'https://discord.com/api/webhooks/' . GF_ID_WH . '/' . GF_TOKEN;
const GF_MSG = '1203947561820334822';

/** Dépôt de suivis dont la création échoue avec une exception qui CITE le lien (pire cas : un pilote bavard). */
final class GardeFouDepotPiege implements TrackedMessageRepository
{
    public function __construct(private readonly TrackedMessageRepository $inner)
    {
    }

    public function count(int $userId): int
    {
        return $this->inner->count($userId);
    }

    public function list(int $userId): array
    {
        return $this->inner->list($userId);
    }

    public function find(int $userId, int $id): ?array
    {
        return $this->inner->find($userId, $id);
    }

    public function findByMessageId(int $userId, string $messageId): ?array
    {
        return $this->inner->findByMessageId($userId, $messageId);
    }

    public function create(int $userId, ?int $webhookId, string $name, string $messageId, ?string $threadId, ?\DateTimeImmutable $checkedAt, \DateTimeImmutable $now): int
    {
        throw new \RuntimeException('Échec d\'écriture pour ' . GF_URL);
    }

    public function rename(int $userId, int $id, string $name, \DateTimeImmutable $now): bool
    {
        return $this->inner->rename($userId, $id, $name, $now);
    }

    public function markChecked(int $userId, int $id, \DateTimeImmutable $now): bool
    {
        return $this->inner->markChecked($userId, $id, $now);
    }

    public function remove(int $userId, int $id): bool
    {
        return $this->inner->remove($userId, $id);
    }

    public function countByWebhook(int $userId, int $webhookId): int
    {
        return $this->inner->countByWebhook($userId, $webhookId);
    }

    public function revealRow(int $userId, int $id): ?array
    {
        return $this->inner->revealRow($userId, $id);
    }

    public function allForExport(int $userId): array
    {
        return $this->inner->allForExport($userId);
    }
}

/** @return list<string> chemins relatifs à APP_ROOT des fichiers de $dir dont le nom correspond à $pattern */
function gfFichiers(string $dir, string $pattern): array
{
    $out = [];
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(APP_ROOT . '/' . $dir, FilesystemIterator::SKIP_DOTS));
    foreach ($it as $f) {
        if ($f->isFile() && preg_match($pattern, $f->getFilename()) === 1) {
            $out[] = substr($f->getPathname(), strlen(APP_ROOT) + 1);
        }
    }
    sort($out);

    return $out;
}

/** Code PHP sans commentaires (les commentaires expliquent ce qui est interdit : ils ne comptent pas). */
function gfCodePhp(string $file): string
{
    $out = '';
    foreach (token_get_all((string) file_get_contents(APP_ROOT . '/' . $file)) as $t) {
        if (is_array($t) && in_array($t[0], [T_COMMENT, T_DOC_COMMENT], true)) {
            continue;
        }
        $out .= is_array($t) ? $t[1] : $t;
    }

    return $out;
}

/** Code JS/Vue sans commentaires. */
function gfCodeJs(string $file): string
{
    $src = (string) file_get_contents(APP_ROOT . '/' . $file);
    $src = (string) preg_replace(['#<!--.*?-->#s', '#/\*.*?\*/#s'], '', $src);

    return (string) preg_replace('#(^|[^:\'"`\\\\])//.*$#m', '$1', $src);
}

/** Mémorise le journal d'erreurs pendant $work ; renvoie [résultat, journal]. @return array{mixed, string} */
function gfAvecJournal(callable $work): array
{
    $log = (string) tempnam(sys_get_temp_dir(), 'dwm-gf');
    $previous = ini_set('error_log', $log);
    try {
        $result = $work();
    } finally {
        ini_set('error_log', $previous === false ? '' : $previous);
    }
    $logged = (string) file_get_contents($log);
    unlink($log);

    return [$result, $logged];
}

return [
    'garde-fou serveur : src/ ne fait aucun appel réseau sortant (seul l\'installeur contrôle sa propre exposition)' => function (): void {
        $reseau = '/\b(curl_\w+|fsockopen|pfsockopen|stream_socket_client|stream_context_create|get_headers|SoapClient|GuzzleHttp|http_get|ftp_connect)\b'
            . '|\b(file_get_contents|fopen|readfile|file|copy|simplexml_load_file|DOMDocument::load)\s*\(\s*[\'"]\s*(https?|ftp):/i';
        $fichiers = gfFichiers('src', '/\.php$/');
        assertTrue(count($fichiers) > 30, 'les fichiers de src/ sont bien trouvés');
        foreach ($fichiers as $f) {
            if ($f === 'src/Install/ExposureCheck.php') {
                continue; // vérifie, depuis l'installeur, que config/ et storage/ du site lui-même ne sont pas exposés
            }
            assertTrue(preg_match($reseau, gfCodePhp($f)) !== 1, $f . ' : appel réseau sortant interdit (le serveur ne contacte jamais Discord)');
        }
        // L'exception elle-même n'appelle que l'adresse du site, jamais Discord.
        assertTrue(!str_contains(gfCodePhp('src/Install/ExposureCheck.php'), 'discord'), 'ExposureCheck ne vise pas Discord');
        $composer = json_decode((string) file_get_contents(APP_ROOT . '/composer.json'), true, 16, JSON_THROW_ON_ERROR);
        foreach (array_keys(($composer['require'] ?? []) + ($composer['require-dev'] ?? [])) as $paquet) {
            assertTrue(preg_match('/guzzle|http-client|httplug|symfony\/http|curl|discord/i', $paquet) !== 1, $paquet . ' : aucun client HTTP en dépendance');
        }
    },
    'garde-fou serveur : le code des suivis ne parle ni de DELETE, ni de PATCH, ni d\'adresse de Discord' => function (): void {
        $fichiers = array_values(array_filter(gfFichiers('src', '/\.php$/'), static fn (string $f): bool => preg_match('/Tracked/i', $f) === 1));
        assertSame(['src/Http/TrackedMessageController.php', 'src/Repository/Pdo/PdoTrackedMessageRepository.php', 'src/Repository/TrackedMessageRepository.php'], $fichiers);
        foreach ($fichiers as $f) {
            $src = gfCodePhp($f);
            assertTrue(preg_match('/\bPATCH\b|discord(app)?\.com|\/webhooks\/|\bwait=/i', $src) !== 1, $f . ' : ni PATCH ni adresse de Discord');
            // Le seul DELETE permis est SQL : retirer la ligne du suivi de NOTRE base (« Retirer de la liste »), filtré par user_id.
            preg_match_all('/\bDELETE\b[^;\'"]*/', $src, $m);
            foreach ($m[0] as $delete) {
                assertTrue(preg_match('/^DELETE FROM tracked_messages WHERE id = :i AND user_id = :u$/', trim($delete)) === 1, $f . ' : DELETE inattendu « ' . trim($delete) . ' »');
            }
        }
        $controleur = gfCodePhp('src/Http/TrackedMessageController.php');
        assertTrue(preg_match('/[\'"](POST|DELETE|PUT|GET)[\'"]/', $controleur) !== 1, 'le contrôleur n\'émet aucune requête HTTP');
        assertTrue(preg_match('/\b(attachments|files|payload_json|avatar_url|thread_name)\b/', $controleur) !== 1, 'aucun corps de message Discord n\'est construit côté serveur');
    },
    'garde-fou navigateur (lu par PHP) : pas de DELETE, PATCH seulement dans discord/suivi.js, POST vers Discord seulement dans l\'envoi normal' => function (): void {
        $fichiers = gfFichiers('frontend/src', '/\.(js|vue)$/');
        assertTrue(count($fichiers) > 30, 'les fichiers de frontend/src sont bien trouvés');
        $carte = [];
        foreach ($fichiers as $f) {
            $src = gfCodeJs($f);
            assertTrue(preg_match('/[\'"`]DELETE[\'"`]/', $src) !== 1, $f . ' : DELETE interdit');
            preg_match_all('/\bmethod\s*:\s*[\'"`]([A-Za-z]+)[\'"`]/', $src, $m);
            if ($m[1] !== []) {
                $methodes = array_values(array_unique(array_map('strtoupper', $m[1])));
                sort($methodes);
                $carte[substr($f, strlen('frontend/src/'))] = $methodes;
            }
            if ($f !== 'frontend/src/discord/suivi.js') {
                assertTrue(preg_match('/[\'"`]PATCH[\'"`]/', $src) !== 1, $f . ' : PATCH réservé à discord/suivi.js');
            }
        }
        ksort($carte);
        assertSame(['discord/suivi.js' => ['GET', 'PATCH'], 'discord/transport.js' => ['GET', 'POST']], $carte, 'méthodes passées à fetch');
        // Le module des suivis n'importe pas l'envoi et ne fabrique pas de corps multipart.
        $suivi = gfCodeJs('frontend/src/discord/suivi.js');
        assertTrue(preg_match('/transport\.js|state\/envoi|FormData|payload_json|wait=true/', $suivi) !== 1, 'discord/suivi.js : rien de l\'envoi');
        // La fonction qui fabrique le corps du PATCH ne nomme aucune clé interdite.
        $debut = strpos($suivi, 'export function corpsModification(');
        assertTrue($debut !== false, 'corpsModification introuvable');
        $bloc = substr($suivi, $debut, (int) strpos($suivi, "\n}\n", $debut) - $debut);
        assertTrue(preg_match('/\b(attachments|files|username|avatar_url|flags|thread_name|components)\b/', $bloc) !== 1, 'corpsModification : clé interdite');
        assertTrue(str_contains($bloc, 'allowed_mentions: { parse: [] }'), 'corpsModification : aucune mention notifiante');
    },
    'garde-fou : le schéma des suivis ne peut garder ni lien, ni jeton, ni contenu de message' => function (): void {
        $sql = (string) file_get_contents(APP_ROOT . '/database/schema.sql');
        assertTrue(preg_match('/CREATE TABLE IF NOT EXISTS tracked_messages \((.*?)\) ENGINE/s', $sql, $m) === 1, 'table tracked_messages');
        preg_match_all('/^\s+([a-z_]+)\s+[A-Z]/m', $m[1], $cols);
        assertSame(['id', 'user_id', 'webhook_id', 'name', 'discord_message_id', 'discord_thread_id', 'last_checked_at', 'created_at', 'updated_at'], $cols[1]);
        foreach ($cols[1] as $c) {
            assertTrue(preg_match('/url|token|secret|content|embed|payload|cipher/i', $c) !== 1, 'colonne ' . $c);
        }
    },
    'garde-fou : le lien collé reste chiffré, même quand l\'ajout échoue (quota, doublon, erreur interne)' => function (): void {
        $e = TestEnv::memory();
        $c = $e->account();
        [$outs, $logged] = gfAvecJournal(static function () use ($c): array {
            $r = $c->post('suivi-ajout', ['name' => 'R', 'webhook_url' => GF_URL, 'message_id' => GF_MSG]);
            assertSame(201, $r->status);
            $outs = [$r->json()];
            $outs[] = $c->post('suivi-ajout', ['name' => 'R2', 'webhook_url' => GF_URL, 'message_id' => GF_MSG])->json(); // doublon
            $outs[] = $c->post('suivi-ajout', ['name' => 'R3', 'webhook_url' => GF_URL . '/', 'message_id' => 'abc'])->json(); // identifiant refusé
            $outs[] = $c->post('suivi-ajout', ['name' => 'R4', 'webhook_url' => GF_URL . '?x=<script>', 'message_id' => GF_MSG])->json(); // lien refusé
            $outs[] = $c->get('suivis')->json();
            // L'export rend volontairement les liens dans « webhooks » (données de la personne) ; jamais dans « tracked_messages ».
            $doc = json_decode($c->post('compte-export', [])->json(), true, 32, JSON_THROW_ON_ERROR);
            $outs[] = json_encode($doc['tracked_messages'], JSON_THROW_ON_ERROR);

            return $outs;
        });
        $dump = serialize([$e->store, $c->session]);
        $tout = implode("\n", $outs) . $logged;
        assertTrue(!str_contains($dump, GF_TOKEN), 'jeton absent du stockage et de la session');
        assertTrue(!str_contains($tout, GF_TOKEN), 'jeton absent des réponses (hors suivi-lien et liste des webhooks de l\'export) et des journaux');
        // Seule la route prévue le rend, au propriétaire, sans cache.
        $id = $c->get('suivis')->body['data']['suivis'][0]['id'];
        $r = $c->post('suivi-lien', ['id' => $id]);
        assertSame(GF_URL, $r->body['data']['url']);
        assertTrue(str_contains((string) ($r->headers['Cache-Control'] ?? ''), 'no-store'), 'suivi-lien : no-store');
    },
    'garde-fou : une erreur interne pendant l\'ajout ne journalise ni ne renvoie le lien, même si l\'exception le cite' => function (): void {
        $e = TestEnv::memory();
        $s = $e->services;
        $e->services = new Services($s->users, $s->attempts, $s->webhooks, $s->messages, new GardeFouDepotPiege($s->trackedMessages), $s->clock, $s->cipher, $s->hasher, $s->transaction());
        $c = $e->account();
        [$r, $logged] = gfAvecJournal(static fn () => $c->post('suivi-ajout', ['name' => 'R', 'webhook_url' => GF_URL, 'message_id' => GF_MSG]));
        assertSame(500, $r->status);
        assertSame('internal_error', $r->body['error']['code']);
        assertTrue(str_contains($logged, 'RuntimeException'), 'la classe de l\'erreur est journalisée');
        assertTrue(!str_contains($logged . $r->json(), GF_TOKEN) && !str_contains($logged . $r->json(), GF_ID_WH), 'ni le lien ni l\'identifiant du webhook dans le journal ou la réponse');
        assertTrue(!str_contains(serialize($e->store), GF_TOKEN), 'rien en clair dans le stockage');
    },
];
