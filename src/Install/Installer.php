<?php

declare(strict_types=1);

namespace App\Install;

use App\Config;
use App\Database;
use App\DatabaseException;
use App\Http\Request;
use App\Installation;
use App\SchemaMigrator;
use PDO;
use PDOException;

/**
 * Installeur en 6 étapes (docs/architecture.md, § 8). Appelé par public/install.php.
 *
 * Aucune sortie vers l'extérieur ; aucun identifiant n'est jamais affiché ; chaque
 * formulaire POST porte un jeton CSRF de session.
 */
final class Installer
{
    private const TITLES = [
        1 => 'Vérification de l’hébergement',
        2 => 'Base de données',
        3 => 'Création des tables',
        4 => 'Clé de chiffrement et configuration',
        5 => 'Pages légales',
        6 => 'Fin et verrouillage',
    ];

    private const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];

    /**
     * Adresse de contact sans caractère qui changerait le sens d'un lien « mailto: » (?, &, =, %, espaces…).
     * Même règle que adresseValide() dans frontend/src/legal/inline.js.
     */
    public const CONTACT_PATTERN = '/\A[A-Za-z0-9._+-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+\z/';

    private string $root;
    private string $nonce;
    /** @var array{kind: string, text: string}|null */
    private ?array $notice = null;

    /**
     * @param string $nonce nonce CSP de la page, déjà annoncé par App\Http\SecurityHeaders::sendForInstaller()
     */
    public static function run(string $root, string $nonce): void
    {
        (new self($root, $nonce))->handle();
    }

    private function __construct(string $root, string $nonce)
    {
        $this->root = $root;
        $this->nonce = $nonce;
    }

    private function handle(): void
    {
        // Les en-têtes de sécurité (CSP à nonce, no-store…) sont déjà posés par public/install.php.
        header('Content-Type: text/html; charset=utf-8');

        // Verrou : vérifié AVANT toute session, tout paramètre et toute méthode (GET comme POST).

        $config = Config::load($this->root);
        $pdo = null;
        if ($config->isDatabaseConfigured()) {
            try {
                $pdo = (new Database($config))->pdo();
            } catch (DatabaseException) {
                $pdo = null;
            }
        }
        if ((new Installation($config))->isInstalled($pdo)) {
            http_response_code(403);
            $this->render('locked', 0, []);

            return;
        }
        unset($pdo);

        $this->startSession();
        $done = (int) ($_SESSION['done'] ?? 0);
        $requested = isset($_GET['etape']) && is_string($_GET['etape']) && ctype_digit($_GET['etape']) ? (int) $_GET['etape'] : 1;
        $step = max(1, min(6, $requested, $done + 1));

        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
            $token = $_POST['csrf'] ?? '';
            if (!is_string($token) || !hash_equals((string) $_SESSION['csrf'], $token)) {
                http_response_code(403);
                $this->notice = ['kind' => 'er', 'text' => 'Formulaire invalide ou session expirée. Rechargez la page et recommencez.'];
            } else {
                $result = $this->post($step);
                if ($result === 'finished') {
                    return;
                }
                if (is_int($result)) {
                    header('Location: install.php?etape=' . $result, true, 303);

                    return;
                }
            }
        }

        $this->render('step', $step, ['done' => (int) ($_SESSION['done'] ?? 0)]);
    }

    /** @return int|string|null étape vers laquelle rediriger, « finished » si la page a déjà été rendue, null pour rester */
    private function post(int $step): int|string|null
    {
        return match ($step) {
            1 => $this->postHosting(),
            2 => $this->postDatabase(),
            3 => $this->postTables(),
            4 => $this->postConfig(),
            5 => $this->postLegal(),
            default => $this->postFinish(),
        };
    }

    // ---------------------------------------------------------------- étapes

    private function postHosting(): ?int
    {
        if (Checks::hasBlocker(Checks::run($this->root))) {
            $this->notice = ['kind' => 'er', 'text' => 'Un point bloquant (✖) empêche l’installation. Corrigez-le puis rechargez la page.'];

            return null;
        }

        return $this->advance(1);
    }

    private function postDatabase(): ?int
    {
        if (($_POST['action'] ?? '') === 'continue') {
            if (empty($_SESSION['db_ok'])) {
                $this->notice = ['kind' => 'er', 'text' => 'Testez d’abord la connexion.'];

                return null;
            }

            return $this->advance(2);
        }

        $creds = $this->dbFromEnv();
        if ($creds === null) {
            $creds = $this->readDbForm();
            if ($creds === null) {
                return null;
            }
        }
        $error = self::connect($creds, $pdo);
        if ($error !== null) {
            unset($_SESSION['db_ok']);
            $this->notice = ['kind' => 'er', 'text' => $error];

            return null;
        }
        // La session va contenir des accès valides : nouvel identifiant (anti-fixation).
        session_regenerate_id(true);
        if ($this->dbFromEnv() === null) {
            $_SESSION['db'] = $creds;
        }
        $_SESSION['db_ok'] = true;
        $this->notice = ['kind' => 'ok', 'text' => $this->dbFromEnv() !== null
            ? 'Connexion réussie à la base.'
            : 'Connexion réussie à la base « ' . $creds['name'] . ' ».'];

        return null;
    }

    private function postTables(): ?int
    {
        $creds = $this->credentials();
        if ($creds === null) {
            $this->notice = ['kind' => 'er', 'text' => 'Les accès à la base sont perdus : reprenez à l’étape 2.'];

            return null;
        }
        $error = self::connect($creds, $pdo);
        if ($error !== null || !$pdo instanceof PDO) {
            $this->notice = ['kind' => 'er', 'text' => $error ?? 'Connexion impossible.'];

            return null;
        }
        try {
            $sql = (string) @file_get_contents(SchemaMigrator::defaultFile());
            SchemaMigrator::apply($pdo);
            $version = SchemaMigrator::version($sql);
            if ($version !== null) {
                Installation::setSetting($pdo, 'schema_version', (string) $version);
            }
        } catch (\Throwable $e) {
            error_log('Installation, création des tables : ' . Database::redact($e->getMessage(), $creds));
            $this->notice = ['kind' => 'er', 'text' => 'La création des tables a échoué. Le détail est dans le journal du serveur (storage/logs/). Vous pouvez relancer cette étape sans risque.'];

            return null;
        }

        return $this->advance(3);
    }

    private function postConfig(): ?int
    {
        $creds = $this->credentials();
        if ($creds === null) {
            $this->notice = ['kind' => 'er', 'text' => 'Les accès à la base sont perdus : reprenez à l’étape 2.'];

            return null;
        }
        $configFile = $this->root . '/' . ExposureCheck::CONFIG_FILE;
        // Une configuration écrite par une AUTRE session (installation interrompue, ou tiers qui
        // ouvre install.php entre les étapes 4 et 6) n'est jamais écrasée : seul le propriétaire,
        // par cPanel, peut la supprimer pour recommencer.
        if (is_file($configFile) && empty($_SESSION['config_written'])) {
            $this->notice = ['kind' => 'er', 'text' => 'Un fichier de configuration existe déjà (config/config.local.php) : l’installeur ne l’écrase pas. S’il provient d’une installation interrompue, supprimez-le depuis le gestionnaire de fichiers de cPanel, puis recommencez à l’étape 1.'];

            return null;
        }

        // Auto-test d'exposition (N1), avant d'écrire le moindre secret.
        $this->protectStorage();
        $exposure = ExposureCheck::run(ExposureCheck::BEFORE_CONFIG + $this->storageProbe($probe));
        if ($probe !== null) {
            @unlink($probe);
        }
        $_SESSION['exposure'] = $exposure;
        if (Checks::hasBlocker($exposure)) {
            $this->notice = ['kind' => 'er', 'text' => 'Des fichiers du serveur sont lisibles depuis le web (en rouge ci-dessous). Aucun secret n’a été écrit. Envoyez le fichier .htaccess situé à la racine du projet, ou réglez la racine du domaine sur le dossier public/ dans cPanel, puis relancez cette étape.'];

            return null;
        }

        try {
            ConfigWriter::write(
                $this->root,
                $this->dbFromEnv() === null ? $creds : null, // accès de l'environnement : jamais recopiés
                ConfigWriter::generateKey(),
                Request::baseDir(),
            );
        } catch (\RuntimeException) {
            $this->notice = ['kind' => 'er', 'text' => 'Impossible d’écrire le fichier de configuration hors du site public (config/ n’est pas inscriptible). L’installation s’arrête ici : donnez les droits d’écriture au dossier config/ depuis cPanel, puis rechargez la page.'];

            return null;
        }
        $_SESSION['config_written'] = true;

        // Le vrai fichier, maintenant qu'il existe. S'il est lisible, on le retire aussitôt.
        $configExposure = ExposureCheck::run([ExposureCheck::CONFIG_FILE => 'Fichier de configuration']);
        $_SESSION['exposure'] = array_merge($exposure, $configExposure);
        if (Checks::hasBlocker($configExposure)) {
            @unlink($configFile);
            unset($_SESSION['config_written']);
            $this->notice = ['kind' => 'er', 'text' => 'Le fichier de configuration était lisible depuis le web : il vient d’être supprimé. Corrigez la protection (fichier .htaccess de la racine du projet), puis relancez cette étape.'];

            return null;
        }

        unset($_SESSION['db'], $_SESSION['db_ok']); // les accès sont désormais dans la configuration
        session_regenerate_id(true);

        return $this->advance(4);
    }

    private function postLegal(): ?int
    {
        $name = is_string($_POST['editor'] ?? null) ? trim($_POST['editor']) : '';
        $email = is_string($_POST['contact'] ?? null) ? trim($_POST['contact']) : '';
        $_SESSION['legal'] = ['editor' => $name, 'contact' => $email];

        $length = mb_strlen($name);
        if ($length < 1 || $length > 120 || preg_match('/[\x00-\x1F\x7F]/u', $name) === 1) {
            $this->notice = ['kind' => 'er', 'text' => 'Indiquez un nom ou un pseudonyme de 1 à 120 caractères, sans retour à la ligne.'];

            return null;
        }
        if (strlen($email) > 254 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            $this->notice = ['kind' => 'er', 'text' => 'L’adresse de contact n’est pas une adresse e-mail valide.'];

            return null;
        }
        // L'adresse devient un lien « mailto: » sur les pages légales : « ? », « & », « = » ou « % », pourtant
        // admis par FILTER_VALIDATE_EMAIL, y ajouteraient des destinataires cachés (« ?bcc=… ») ou un texte imposé.
        if (preg_match(self::CONTACT_PATTERN, $email) !== 1) {
            $this->notice = ['kind' => 'er', 'text' => 'Utilisez une adresse de contact simple : lettres, chiffres, point, tiret, « _ » ou « + » avant le @, puis un nom de domaine (par exemple contact@exemple.fr).'];

            return null;
        }
        $pdo = $this->configuredPdo();
        if ($pdo === null) {
            return null;
        }
        try {
            Installation::setSetting($pdo, 'publisher_name', $name);
            Installation::setSetting($pdo, 'contact_email', $email);
        } catch (PDOException $e) {
            error_log('Installation, pages légales : ' . $e->getCode());
            $this->notice = ['kind' => 'er', 'text' => 'L’enregistrement a échoué (voir le journal du serveur).'];

            return null;
        }

        return $this->advance(5);
    }

    private function postFinish(): string|null
    {
        $pdo = $this->configuredPdo();
        if ($pdo === null) {
            return null;
        }
        $now = gmdate('Y-m-d\TH:i:s\Z');
        $version = Config::load($this->root)->version();
        try {
            Installation::setSetting($pdo, 'installed_at', $now);
        } catch (PDOException) {
            $this->notice = ['kind' => 'er', 'text' => 'Le verrouillage a échoué (voir le journal du serveur). Relancez cette étape.'];

            return null;
        }
        $lock = Config::load($this->root)->lockFile();
        $json = json_encode(['installed_at' => $now, 'version' => $version], JSON_UNESCAPED_SLASHES);
        $lockWritten = @file_put_contents($lock, $json . "\n", LOCK_EX) !== false;

        $_SESSION = [];
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_destroy();
        }
        // La page finale est rendue ici : au prochain accès, install.php refusera de se relancer.
        $this->render('step', 7, ['done' => 6, 'lockWritten' => $lockWritten]);

        return 'finished';
    }

    // --------------------------------------------------------------- outils

    private function advance(int $step): int
    {
        $_SESSION['done'] = max((int) ($_SESSION['done'] ?? 0), $step);

        return $step + 1;
    }

    /** Accès fournis par l'environnement (DB_NAME non vide), sinon null. @return array{host: string, port: int, name: string, user: string, password: string}|null */
    private function dbFromEnv(): ?array
    {
        $name = getenv('DB_NAME');
        if (!is_string($name) || $name === '') {
            return null;
        }

        return Config::load($this->root)->database();
    }

    /** @return array{host: string, port: int, name: string, user: string, password: string}|null */
    private function credentials(): ?array
    {
        $env = $this->dbFromEnv();
        if ($env !== null) {
            return $env;
        }
        $saved = $_SESSION['db'] ?? null;
        if (is_array($saved) && isset($saved['host'], $saved['name'], $saved['user'], $saved['password'], $saved['port'])) {
            return $saved;
        }

        return Config::load($this->root)->database();
    }

    private function configuredPdo(): ?PDO
    {
        $config = Config::load($this->root);
        try {
            return (new Database($config))->pdo();
        } catch (DatabaseException) {
            $this->notice = ['kind' => 'er', 'text' => 'La configuration écrite à l’étape 4 ne permet pas de joindre la base : reprenez à l’étape 2.'];

            return null;
        }
    }

    /** @return array{host: string, port: int, name: string, user: string, password: string}|null */
    private function readDbForm(): ?array
    {
        $field = static fn (string $k): string => is_string($_POST[$k] ?? null) ? trim($_POST[$k]) : '';
        $host = $field('host') === '' ? 'localhost' : $field('host');
        $name = $field('name');
        $user = $field('user');
        $password = is_string($_POST['password'] ?? null) ? $_POST['password'] : '';
        $_SESSION['form'] = ['host' => $host, 'name' => $name, 'user' => $user];

        $allowed = self::LOCAL_HOSTS;
        $envHost = getenv('DB_HOST');
        if (is_string($envHost) && $envHost !== '') {
            $allowed[] = $envHost;
        }
        if (!in_array(strtolower($host), array_map('strtolower', $allowed), true)) {
            $this->notice = ['kind' => 'er', 'text' => 'Seule une base située sur le même hébergement est acceptée : indiquez « localhost ».'];

            return null;
        }
        if (preg_match('/^[A-Za-z0-9_$-]{1,64}$/', $name) !== 1) {
            $this->notice = ['kind' => 'er', 'text' => 'Le nom de la base est vide ou contient des caractères non autorisés (lettres, chiffres, _ $ - seulement, 64 maximum).'];

            return null;
        }
        if ($user === '' || strlen($user) > 80 || preg_match('/[\x00-\x1F\x7F]/', $user) === 1) {
            $this->notice = ['kind' => 'er', 'text' => 'L’utilisateur est vide ou invalide.'];

            return null;
        }
        // Mot de passe vide : on garde celui déjà testé pour les mêmes nom et utilisateur (il n'est jamais réaffiché).
        $saved = $_SESSION['db'] ?? null;
        if ($password === '' && is_array($saved) && ($saved['name'] ?? null) === $name && ($saved['user'] ?? null) === $user && is_string($saved['password'] ?? null)) {
            $password = $saved['password'];
        }

        return ['host' => $host, 'port' => 3306, 'name' => $name, 'user' => $user, 'password' => $password];
    }

    /**
     * Tente la connexion. Renvoie un message en français, sans détail brut, ou null si tout va bien.
     *
     * @param array{host: string, port: int, name: string, user: string, password: string} $c
     */
    private static function connect(array $c, ?PDO &$pdo = null): ?string
    {
        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $c['host'], $c['port'], $c['name']);
        try {
            $pdo = new PDO($dsn, $c['user'], $c['password'], [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::ATTR_TIMEOUT => 5,
            ]);
            $pdo->exec("SET time_zone = '+00:00'");

            return null;
        } catch (PDOException $e) {
            $code = (int) ($e->errorInfo[1] ?? 0);
            error_log('Installation, connexion refusée (code ' . $code . ') : ' . Database::redact($e->getMessage(), $c));
            $pdo = null;

            return match (true) {
                $code === 1045 => 'Mot de passe ou utilisateur refusé par la base. Vérifiez qu’ils sont identiques à ceux créés dans cPanel et que l’utilisateur est bien ajouté à la base.',
                $code === 1049 => 'La base indiquée n’existe pas. Vérifiez son nom (il commence souvent par votre identifiant cPanel) ou créez-la dans cPanel.',
                $code === 1044 => 'L’utilisateur n’a pas le droit d’utiliser cette base. Ajoutez-le à la base dans cPanel, avec tous les privilèges.',
                in_array($code, [2002, 2003, 2006, 2013], true) => 'Le serveur de base de données ne répond pas. Vérifiez qu’il s’appelle bien « localhost » et qu’il est démarré.',
                default => 'Connexion impossible. Vérifiez les quatre informations saisies ; le détail technique est dans le journal du serveur.',
            };
        }
    }

    /** Contenu des .htaccess de refus total (Apache 2.4 et 2.2, LiteSpeed). */
    public const DENY_ALL = "<IfModule mod_authz_core.c>\n    Require all denied\n</IfModule>\n"
        . "<IfModule !mod_authz_core.c>\n    Order deny,allow\n    Deny from all\n</IfModule>\n";

    private function protectStorage(): void
    {
        $file = $this->root . '/storage/.htaccess';
        if (!is_file($file)) {
            @file_put_contents($file, self::DENY_ALL);
        }
    }

    /**
     * Fichier témoin éphémère dans storage/ (le verrou n'existe pas encore à l'étape 4).
     *
     * @return array<string, string>
     */
    private function storageProbe(?string &$file): array
    {
        $file = null;
        $name = 'sonde-exposition-' . bin2hex(random_bytes(8)) . '.txt';
        $path = $this->root . '/storage/' . $name;
        if (@file_put_contents($path, "Fichier témoin de l'auto-test d'installation : à supprimer.\n") === false) {
            return [];
        }
        $file = $path;

        return ['storage/' . $name => 'Données du serveur (dossier storage/)'];
    }

    private function startSession(): void
    {
        $dir = $this->root . '/storage/sessions';
        if (!is_dir($dir) && is_dir($this->root . '/storage') && is_writable($this->root . '/storage')) {
            @mkdir($dir, 0700);
            @file_put_contents($dir . '/.htaccess', self::DENY_ALL);
        }
        if (is_dir($dir) && is_writable($dir)) {
            session_save_path($dir);
        }
        // Identifiant uniquement par cookie, jamais dans l'URL ; identifiant inconnu refusé (anti-fixation).
        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        ini_set('session.use_trans_sid', '0');
        ini_set('session.cache_limiter', 'nocache');
        session_name('dwm_install');
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => Request::baseDir(), // chemin vu par le navigateur, montage de repli compris
            'secure' => Request::isHttps(),
            'httponly' => true,
            'samesite' => 'Strict',
        ]);
        session_start();
        if (empty($_SESSION['csrf']) || !is_string($_SESSION['csrf'])) {
            // Nouvelle session : identifiant neuf, puis jeton anti-falsification.
            session_regenerate_id(true);
            $_SESSION['csrf'] = bin2hex(random_bytes(32));
        }
    }

    /** @param array<string, mixed> $extra */
    private function render(string $view, int $step, array $extra): void
    {
        $nonce = $this->nonce;
        $notice = $this->notice;
        $titles = self::TITLES;
        $csrf = (string) ($_SESSION['csrf'] ?? '');
        $css = (string) file_get_contents(__DIR__ . '/views/style.css');
        $envDb = $view === 'step' ? $this->dbFromEnv() : null;
        $form = is_array($_SESSION['form'] ?? null) ? $_SESSION['form'] : [];
        $legal = is_array($_SESSION['legal'] ?? null) ? $_SESSION['legal'] : [];
        $hasSavedPassword = is_array($_SESSION['db'] ?? null);
        $dbOk = !empty($_SESSION['db_ok']);
        $checks = $view === 'step' ? Checks::run($this->root) : [];
        $exposure = is_array($_SESSION['exposure'] ?? null) ? $_SESSION['exposure'] : [];
        $e = static fn (mixed $v): string => htmlspecialchars((string) $v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        extract($extra);
        require __DIR__ . '/views/layout.php';
    }
}
