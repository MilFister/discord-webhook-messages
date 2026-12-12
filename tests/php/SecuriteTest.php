<?php

declare(strict_types=1);

use App\Http\Request;
use App\Http\SecurityHeaders;
use App\Install\ExposureCheck;

/** Exécute du PHP dans un processus séparé (en-têtes, sorties) ; renvoie la sortie standard. */
function runIsolated(string $code): string
{
    $file = sys_get_temp_dir() . '/dwm-isole-' . bin2hex(random_bytes(6)) . '.php';
    file_put_contents($file, $code);
    $out = (string) shell_exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg($file) . ' 2>&1');
    unlink($file);

    return $out;
}

/** Faux client HTTP : chemin demandé → [code, corps] ; mémorise les chemins demandés. */
function fakeFetch(array $map, array &$asked): callable
{
    return static function (string $path) use ($map, &$asked): array {
        $asked[] = $path;
        [$code, $body] = $map[$path] ?? [404, ''];

        return ['code' => $code, 'body' => $body];
    };
}

$csp = static function (): string {
    preg_match('/Header always set Content-Security-Policy "([^"]+)"/', (string) file_get_contents(APP_ROOT . '/public/.htaccess'), $m);

    return $m[1] ?? '';
};

return [
    'en-têtes API : no-store, CSP fermée, nosniff' => function (): void {
        $h = SecurityHeaders::forApi(false, '0.1.0');
        assertSame('no-store', $h['Cache-Control']);
        assertSame('nosniff', $h['X-Content-Type-Options']);
        assertSame('DENY', $h['X-Frame-Options']);
        assertSame('strict-origin-when-cross-origin', $h['Referrer-Policy']);
        assertTrue(str_starts_with($h['Content-Security-Policy'], "default-src 'none'"), 'CSP API non fermée');
        assertTrue(!isset($h['Strict-Transport-Security']), 'HSTS envoyé en HTTP');
    },
    'en-têtes installeur : nonce, no-store, HSTS seulement en HTTPS' => function (): void {
        $nonce = SecurityHeaders::newNonce();
        $h = SecurityHeaders::forInstaller(true, '0.1.0', $nonce);
        assertTrue(str_contains($h['Content-Security-Policy'], "style-src 'nonce-" . $nonce . "'"), 'nonce absent de la CSP');
        assertTrue(!str_contains($h['Content-Security-Policy'], 'unsafe'), 'CSP de l\'installeur avec unsafe-*');
        assertSame('no-store', $h['Cache-Control']);
        assertSame('max-age=31536000', $h['Strict-Transport-Security']);
        $thrown = false;
        try {
            SecurityHeaders::forInstaller(false, '0.1.0', "x'; script-src *");
        } catch (InvalidArgumentException) {
            $thrown = true;
        }
        assertTrue($thrown, 'un nonce invalide doit être refusé');
    },
    'X-Robots-Tag : présent en 0.x, absent à partir de 1.0' => function (): void {
        assertSame('noindex, nofollow', SecurityHeaders::common(false, '0.1.0')['X-Robots-Tag']);
        assertTrue(!isset(SecurityHeaders::common(false, '1.0.0')['X-Robots-Tag']), 'noindex en v1.0');
    },
    'v1.0 : plus de noindex dans public/.htaccess, robots.txt autorise sauf api/ et install.php' => function (): void {
        assertSame('1.0.0', trim((string) file_get_contents(APP_ROOT . '/VERSION')), 'VERSION');
        $ht = (string) file_get_contents(APP_ROOT . '/public/.htaccess');
        assertTrue(preg_match('/^\s*Header\b.*X-Robots-Tag/mi', $ht) !== 1, 'X-Robots-Tag encore posé par public/.htaccess');
        $robots = (string) file_get_contents(APP_ROOT . '/public/robots.txt');
        assertTrue(preg_match('/^\s*Disallow:\s*\/\s*$/m', $robots) !== 1, 'robots.txt interdit tout le site');
        assertTrue(preg_match('/^Disallow:\s*\/api\/\s*$/m', $robots) === 1, 'api/ doit être exclu');
        assertTrue(preg_match('/^Disallow:\s*\/install\.php\s*$/m', $robots) === 1, 'install.php doit être exclu');
        $page = (string) file_get_contents(APP_ROOT . '/public/index.html');
        assertTrue(stripos($page, 'name="robots"') === false, 'meta robots dans la page publique');
    },
    'chemin de base vu par le navigateur' => function (): void {
        assertSame('/', Request::baseDir(['REQUEST_URI' => '/install.php', 'SCRIPT_NAME' => '/install.php']));
        assertSame('/projet/', Request::baseDir(['REQUEST_URI' => '/projet/install.php?etape=2', 'SCRIPT_NAME' => '/projet/install.php']));
        // Montage de repli : SCRIPT_NAME contient /public/, pas l'URL du navigateur.
        assertSame('/', Request::baseDir(['REQUEST_URI' => '/install.php?etape=4', 'SCRIPT_NAME' => '/public/install.php']));
        assertSame('/sous/', Request::baseDir(['REQUEST_URI' => '/sous/install.php', 'SCRIPT_NAME' => '/sous/public/install.php']));
        assertSame('/api/', Request::baseDir(['REQUEST_URI' => '/api/?route=etat', 'SCRIPT_NAME' => '/api/index.php']));
        assertSame('/', Request::baseDir(['REQUEST_URI' => '/a;b=c/install.php', 'SCRIPT_NAME' => '/install.php']), 'caractère de cookie accepté');
        assertSame('/', Request::baseDir(['REQUEST_URI' => '/x/../install.php', 'SCRIPT_NAME' => '/install.php']));
        assertSame('/', Request::baseDir([]));
    },
    'HTTPS : direct ou annoncé par un proxy' => function (): void {
        assertTrue(Request::isHttps(['HTTPS' => 'on']));
        assertTrue(!Request::isHttps(['HTTPS' => 'off']));
        assertTrue(Request::isHttps(['HTTP_X_FORWARDED_PROTO' => 'https']));
        assertTrue(!Request::isDirectHttps(['HTTP_X_FORWARDED_PROTO' => 'https']), 'le proxy ne doit pas changer la connexion directe');
    },
    'auto-test : classement des réponses' => function (): void {
        assertSame('ok', ExposureCheck::classify(403, '', null));
        assertSame('ok', ExposureCheck::classify(404, '', null));
        assertSame('warn', ExposureCheck::classify(null, '', null));
        assertSame('warn', ExposureCheck::classify(401, '', null));
        assertSame('bad', ExposureCheck::classify(200, '<?php return [];', '<html>'));
        assertSame('bad', ExposureCheck::classify(200, '', '<html>'), 'script exécuté (corps vide) = code accessible');
        assertSame('ok', ExposureCheck::classify(200, '<html>accueil', '<html>accueil'), 'repli sur la page d\'accueil');
        assertSame('bad', ExposureCheck::classify(301, '', null));
        assertSame('bad', ExposureCheck::classify(500, '', null));
    },
    'auto-test : fichier exposé détecté, sous-dossier respecté' => function (): void {
        $asked = [];
        $server = ['REQUEST_URI' => '/projet/install.php?etape=4', 'SCRIPT_NAME' => '/projet/install.php', 'HTTP_HOST' => 'exemple.fr'];
        $r = ExposureCheck::run(
            ['config/config.local.php' => 'Configuration', 'src/bootstrap.php' => 'Code'],
            $server,
            fakeFetch(['/projet/' => [200, '<html>'], '/projet/config/config.local.php' => [200, "<?php return ['key' => 'x'];"], '/projet/src/bootstrap.php' => [403, '']], $asked),
        );
        assertSame(['/projet/', '/projet/config/config.local.php', '/projet/src/bootstrap.php'], $asked);
        assertSame('bad', $r[0]['status']);
        assertSame('ok', $r[1]['status']);
        assertTrue(\App\Install\Checks::hasBlocker($r), 'un fichier exposé doit bloquer');
    },
    'auto-test : serveur injoignable = avertissement sans autre requête' => function (): void {
        $asked = [];
        $r = ExposureCheck::run(['config/config.local.php' => 'Configuration'], ['REQUEST_URI' => '/install.php'], static function (string $p) use (&$asked): array {
            $asked[] = $p;

            return ['code' => null, 'body' => ''];
        });
        assertSame(['/'], $asked);
        assertSame('warn', $r[0]['status']);
        assertTrue(!\App\Install\Checks::hasBlocker($r), 'un échec réseau ne doit pas bloquer');
    },
    'auto-test : install.php ouvert sous /public/ → le dossier parent est testé aussi' => function (): void {
        $asked = [];
        $r = ExposureCheck::run(
            ['config/config.local.php' => 'Configuration'],
            ['REQUEST_URI' => '/public/install.php', 'SCRIPT_NAME' => '/public/install.php'],
            fakeFetch(['/public/' => [200, '<html>'], '/' => [403, ''], '/config/config.local.php' => [200, '<?php']], $asked),
        );
        assertSame(['/public/', '/public/config/config.local.php', '/', '/config/config.local.php'], $asked);
        assertSame('ok', $r[0]['status']);
        assertSame('bad', $r[1]['status']);
        assertSame('../config/config.local.php', $r[1]['path']);
    },
    'auto-test : connexion toujours vers ce serveur (anti-SSRF)' => function (): void {
        $t = ExposureCheck::target(['HTTP_HOST' => 'interne.exemple:8080', 'SERVER_ADDR' => '10.0.0.5', 'SERVER_PORT' => '80', 'REQUEST_URI' => '/install.php']);
        assertSame('interne.exemple', $t['host']);
        assertSame('10.0.0.5', $t['connectHost']);
        assertSame(80, $t['port']);
        assertSame('http', $t['scheme']);
        $t = ExposureCheck::target(['HTTP_HOST' => "evil\r\nX: y", 'SERVER_ADDR' => 'pas-une-ip', 'HTTPS' => 'on']);
        assertSame('localhost', $t['host']);
        assertSame('127.0.0.1', $t['connectHost']);
        assertSame(443, $t['port']);
        assertSame('https', $t['scheme']);
        assertSame('[::1]', ExposureCheck::target(['SERVER_ADDR' => '::1'])['connectHost']);
    },
    'installeur verrouillé : 403 sans formulaire, même en POST direct sans session' => function (): void {
        $root = makeTempRoot();
        mkdir($root . '/src');
        file_put_contents($root . '/storage/install.lock', '{"installed_at":"2026-12-11T00:00:00Z"}');
        $out = runIsolated('<?php define("APP_ROOT", ' . var_export(APP_ROOT, true) . '); require APP_ROOT . "/src/bootstrap.php";'
            . ' $_SERVER["REQUEST_METHOD"] = "POST"; $_GET["etape"] = "4"; $_POST = ["csrf" => "x"];'
            . ' App\Install\Installer::run(' . var_export($root, true) . ', App\Http\SecurityHeaders::newNonce());'
            . ' echo "\nCODE=" . http_response_code() . " SESSION=" . session_status();');
        assertTrue(str_contains($out, 'Installation déjà effectuée'), 'page de verrou absente');
        assertTrue(!str_contains($out, '<form'), 'un formulaire est proposé malgré le verrou');
        assertTrue(str_contains($out, 'CODE=403'), 'code HTTP attendu 403 : ' . substr($out, -40));
        assertTrue(str_contains($out, 'SESSION=' . PHP_SESSION_NONE), 'une session est ouverte malgré le verrou');
        assertTrue(!is_file($root . '/config/config.local.php'), 'configuration écrite malgré le verrou');
    },
    'installeur étape 2 : les accès DB_* de l’environnement ne sont pas affichés' => function (): void {
        $root = makeTempRoot();
        mkdir($root . '/src');
        mkdir($root . '/storage/sessions', 0700);
        $sid = bin2hex(random_bytes(16));
        file_put_contents($root . '/storage/sessions/sess_' . $sid, 'csrf|s:4:"abcd";done|i:1;');
        $out = runIsolated('<?php define("APP_ROOT", ' . var_export(APP_ROOT, true) . '); require APP_ROOT . "/src/bootstrap.php";'
            . ' putenv("DB_HOST=hote-secret.exemple"); putenv("DB_NAME=base_secrete_xyz"); putenv("DB_USER=u_secret"); putenv("DB_PASSWORD=mdp");'
            . ' $_SERVER["REQUEST_METHOD"] = "GET"; $_GET["etape"] = "2"; $_COOKIE["dwm_install"] = ' . var_export($sid, true) . ';'
            . ' App\Install\Installer::run(' . var_export($root, true) . ', App\Http\SecurityHeaders::newNonce());');
        assertTrue(str_contains($out, 'Tester la connexion'), 'étape 2 non rendue : ' . substr($out, 0, 200));
        assertTrue(str_contains($out, 'fournis par l’hébergement'), 'texte neutre absent');
        assertTrue(!str_contains($out, 'hote-secret.exemple'), 'DB_HOST affiché');
        assertTrue(!str_contains($out, 'base_secrete_xyz'), 'DB_NAME affiché');
    },
    'installeur, base injoignable (critère 23) : message clair, aucun identifiant affiché, pas de plantage' => function (): void {
        $root = makeTempRoot();
        mkdir($root . '/src');
        mkdir($root . '/storage/sessions', 0700);
        $env = ' putenv("DB_HOST=127.0.0.1"); putenv("DB_PORT=1"); putenv("DB_NAME=nom_secret_xyz"); putenv("DB_USER=util_secret_xyz"); putenv("DB_PASSWORD=mdp_secret_xyz");';
        $boot = '<?php define("APP_ROOT", ' . var_export(APP_ROOT, true) . '); require APP_ROOT . "/src/bootstrap.php"; ini_set("error_log", "/dev/null");';
        // Premier accès : le contrôle du verrou ne peut pas lire la base ; l'étape 1 s'affiche quand même.
        $out = runIsolated($boot . $env . ' $_SERVER["REQUEST_METHOD"] = "GET";'
            . ' App\Install\Installer::run(' . var_export($root, true) . ', App\Http\SecurityHeaders::newNonce()); echo "\nCODE=" . (int) http_response_code();');
        assertTrue(str_contains($out, 'Étape 1 sur 6'), 'étape 1 non rendue : ' . substr($out, 0, 200));
        assertTrue(str_contains($out, 'CODE=0') || str_contains($out, 'CODE=200'), 'code HTTP d’erreur : ' . substr($out, -20)); // 0 : aucun code posé (200)
        // Étape 2, « Tester la connexion » : message en français, sans aucun des accès.
        $sid = bin2hex(random_bytes(16));
        file_put_contents($root . '/storage/sessions/sess_' . $sid, 'csrf|s:4:"abcd";done|i:1;');
        $out = runIsolated($boot . $env . ' $_SERVER["REQUEST_METHOD"] = "POST"; $_GET["etape"] = "2";'
            . ' $_COOKIE["dwm_install"] = ' . var_export($sid, true) . '; $_POST = ["csrf" => "abcd", "action" => "test"];'
            . ' App\Install\Installer::run(' . var_export($root, true) . ', App\Http\SecurityHeaders::newNonce());');
        assertTrue(str_contains($out, 'Le serveur de base de données ne répond pas'), 'message de base injoignable absent : ' . substr($out, 0, 300));
        assertTrue(str_contains($out, 'Étape 2 sur 6'), 'l’étape 2 n’est pas réaffichée');
        foreach (['nom_secret_xyz', 'util_secret_xyz', 'mdp_secret_xyz', 'SQLSTATE', 'Fatal', 'Warning'] as $s) {
            assertTrue(!str_contains($out, $s), "« $s » apparaît dans la page");
        }
    },
    'installeur étape 5 : une adresse de contact qui détournerait le lien mailto: est refusée (revue v1.0)' => function (): void {
        // FILTER_VALIDATE_EMAIL admet « ? », « & », « = » et « % » avant le @ : « mailto:contact?bcc=… »
        // ajouterait un destinataire caché à chaque e-mail écrit depuis les pages légales.
        $post = static function (string $contact): string {
            $root = makeTempRoot();
            mkdir($root . '/src');
            mkdir($root . '/storage/sessions', 0700);
            $sid = bin2hex(random_bytes(16));
            file_put_contents($root . '/storage/sessions/sess_' . $sid, 'csrf|s:4:"abcd";done|i:4;');

            return runIsolated('<?php define("APP_ROOT", ' . var_export(APP_ROOT, true) . '); require APP_ROOT . "/src/bootstrap.php";'
                . ' putenv("DB_NAME"); $_SERVER["REQUEST_METHOD"] = "POST"; $_GET["etape"] = "5";'
                . ' $_COOKIE["dwm_install"] = ' . var_export($sid, true) . ';'
                . ' $_POST = ["csrf" => "abcd", "editor" => "Éditeur", "contact" => ' . var_export($contact, true) . '];'
                . ' App\Install\Installer::run(' . var_export($root, true) . ', App\Http\SecurityHeaders::newNonce());');
        };
        foreach (['contact?bcc=espion@exemple.org', 'x?bcc=a%40b.fr&body=y@exemple.fr', 'a&cc=b@exemple.fr', '%0Abcc=b@exemple.fr', 'a=b@exemple.fr'] as $bad) {
            $out = $post($bad);
            assertTrue(str_contains($out, 'Étape 5 sur 6'), "étape 5 non rendue pour « $bad » : " . substr($out, 0, 200));
            assertTrue(str_contains($out, 'adresse de contact simple'), "adresse « $bad » acceptée par l'installeur");
            assertTrue(!str_contains($out, 'ne permet pas de joindre la base'), "adresse « $bad » transmise à la base");
        }
        // Une adresse ordinaire passe la validation (puis bute ici sur l'absence de base, ce qui est attendu).
        $out = $post('contact.site+legal@mon-exemple.fr');
        assertTrue(!str_contains($out, 'adresse de contact simple'), 'adresse ordinaire refusée');
        assertTrue(str_contains($out, 'ne permet pas de joindre la base'), 'adresse ordinaire non transmise : ' . substr($out, 0, 200));
    },
    'public/.htaccess : CSP stricte, seul Discord en connect-src' => function () use ($csp): void {
        $policy = $csp();
        assertTrue($policy !== '', 'CSP absente de public/.htaccess');
        assertTrue(!str_contains($policy, 'unsafe-eval') && !str_contains($policy, 'unsafe-inline'), 'unsafe-* dans la CSP');
        $directives = [];
        foreach (explode(';', $policy) as $d) {
            $parts = preg_split('/\s+/', trim($d));
            $directives[array_shift($parts)] = $parts;
        }
        assertSame(["'self'", 'https://discord.com'], $directives['connect-src']);
        assertSame(["'self'", 'data:', 'blob:', 'https:'], $directives['img-src']);
        assertSame(["'self'"], $directives['script-src']);
        assertSame(["'self'"], $directives['style-src']);
        assertSame(["'none'"], $directives['object-src']);
        assertSame(["'none'"], $directives['frame-ancestors']);
        // Aucun domaine tiers ailleurs.
        foreach ($directives as $name => $sources) {
            foreach ($sources as $s) {
                assertTrue(!preg_match('#^https?://#', $s) || ($name === 'connect-src' && $s === 'https://discord.com'), "source tierce « $s » dans $name");
            }
        }
    },
    'interface compilée compatible avec la CSP (ni script en ligne, ni eval)' => function (): void {
        $html = (string) file_get_contents(APP_ROOT . '/public/index.html');
        assertTrue(preg_match('#<script(?![^>]*\bsrc=)[^>]*>#i', $html) !== 1, 'script en ligne dans index.html');
        assertTrue(preg_match('#\sstyle=|<style#i', $html) !== 1, 'style en ligne dans index.html');
        assertTrue(preg_match('#(src|href)="(https?:)?//#i', $html) !== 1, 'ressource tierce dans index.html');
        foreach (glob(APP_ROOT . '/public/assets/*.js') ?: [] as $js) {
            $code = (string) file_get_contents($js);
            assertTrue(!str_contains($code, 'new Function(') && preg_match('/[^.\w]eval\(/', $code) !== 1, basename($js) . ' utilise eval');
        }
    },
    '.htaccess de refus dans les dossiers internes, règles du montage de repli' => function (): void {
        foreach (['config', 'src', 'storage', 'database'] as $dir) {
            $content = (string) @file_get_contents(APP_ROOT . '/' . $dir . '/.htaccess');
            assertTrue(str_contains($content, 'Require all denied') && str_contains($content, 'Deny from all'), "$dir/.htaccess absent ou incomplet");
        }
        $root = (string) file_get_contents(APP_ROOT . '/.htaccess');
        foreach (['src', 'config', 'database', 'storage', 'vendor', 'tests', 'docs', 'frontend'] as $dir) {
            assertTrue(preg_match('#\^\([^)]*\b' . $dir . '\b[^)]*\)\(/\|\$\) - \[F,L\]#', $root) === 1, "$dir/ non refusé par le .htaccess racine");
        }
        assertTrue(str_contains($root, 'RewriteRule ^(.*)$ public/$1 [L]'), 'réécriture vers public/ absente');
    },
];
