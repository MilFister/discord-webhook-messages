<?php

declare(strict_types=1);

namespace App\Security;

use PDO;

/**
 * Statut de la clé de chiffrement, empreinte et copie de secours (§ 17.6.1, § 17.6.4).
 *
 * Ne génère jamais de clé : seul install.php le fait. Ne journalise jamais la clé.
 * La lecture de la copie de secours revient à Config::load() ; cette classe ne fait que l'écrire.
 */
final class AppKey
{
    public const OK = 'ok';
    public const MISSING = 'missing';
    public const MISMATCH = 'mismatch';

    private const SETTING = 'app_key_id';

    /** Clé brute (32 octets) ou null si absente ou invalide. */
    private readonly ?string $raw;
    /** Empreinte enregistrée, connue après ensure(). */
    private ?string $storedId = null;
    /** @var \Closure(string): void */
    private readonly \Closure $log;
    /** Vrai si ensure() a trouvé des webhooks que la clé ne sait pas ouvrir alors qu'aucune empreinte n'existe. */
    private bool $unverifiable = false;

    /** @param (\Closure(string): void)|null $log journal des avertissements (error_log par défaut) */
    public function __construct(private readonly string $root, string $encodedKey, ?\Closure $log = null)
    {
        $raw = $encodedKey === '' ? false : base64_decode($encodedKey, true);
        $this->raw = $raw !== false && strlen($raw) === SODIUM_CRYPTO_SECRETBOX_KEYBYTES ? $raw : null;
        $this->log = $log ?? static function (string $message): void {
            error_log($message);
        };
    }

    /** Empreinte de 32 caractères hexadécimaux : ne révèle rien de la clé (§ 17.6.2, sous-clé 3). */
    public static function fingerprint(string $rawKey): string
    {
        return bin2hex(sodium_crypto_kdf_derive_from_key(16, 3, 'dwm-keys', $rawKey));
    }

    public function backupFile(): string
    {
        return $this->root . '/storage/app-key.php';
    }

    /** ok, missing (aucune clé valide) ou mismatch (empreinte différente de celle enregistrée). */
    public function status(): string
    {
        if ($this->raw === null) {
            return self::MISSING;
        }
        if ($this->unverifiable) {
            return self::MISMATCH;
        }
        if ($this->storedId !== null && !hash_equals($this->storedId, self::fingerprint($this->raw))) {
            return self::MISMATCH;
        }

        return self::OK;
    }

    /** @throws \RuntimeException si le statut n'est pas « ok » */
    public function key(): string
    {
        if ($this->status() !== self::OK || $this->raw === null) {
            throw new \RuntimeException('Clé de chiffrement indisponible : ' . $this->status() . '.');
        }

        return $this->raw;
    }

    /**
     * Écrit l'empreinte (INSERT IGNORE) et la copie de secours si elles manquent. Sans clé valide, ne fait rien.
     *
     * @param bool $compareBackup relit une copie existante pour la comparer à la clé chargée (route « etat » seulement)
     */
    public function ensure(PDO $pdo, bool $compareBackup = false): void
    {
        $this->ensureWith(
            static function () use ($pdo): ?string {
                $stmt = $pdo->prepare('SELECT value FROM settings WHERE name = :n');
                $stmt->execute(['n' => self::SETTING]);
                $value = $stmt->fetchColumn();

                return is_string($value) && $value !== '' ? $value : null;
            },
            static function (string $id) use ($pdo): void {
                $pdo->prepare('INSERT IGNORE INTO settings (name, value) VALUES (:n, :v)')->execute(['n' => self::SETTING, 'v' => $id]);
            },
            static function () use ($pdo): ?array {
                $row = $pdo->query('SELECT url_ciphertext, url_nonce FROM webhooks LIMIT 1')?->fetch(PDO::FETCH_NUM);

                return is_array($row) ? [(string) $row[0], (string) $row[1]] : null;
            },
            $compareBackup,
        );
    }

    /**
     * Cœur de ensure(), sans PDO : les tests y branchent des doubles.
     *
     * @param \Closure(): ?string $readId empreinte enregistrée ou null
     * @param \Closure(string): void $writeId enregistre l'empreinte sans écraser une existante
     * @param \Closure(): (array{0: string, 1: string}|null) $sampleWebhook [chiffré, nonce] d'un webhook, ou null s'il n'y en a pas
     * @param bool $compareBackup compare une copie existante à la clé chargée (lecture du fichier) ; sinon elle n'est pas relue
     */
    public function ensureWith(\Closure $readId, \Closure $writeId, \Closure $sampleWebhook, bool $compareBackup = false): void
    {
        if ($this->raw === null) {
            return; // jamais de clé générée ici
        }
        $mine = self::fingerprint($this->raw);
        $stored = $readId();
        if ($stored === null) {
            // Pas d'empreinte. Sans webhook, la première clé valide devient la référence. Avec des webhooks,
            // on ne la fige que si elle sait en ouvrir un : sinon on enregistrerait peut-être la mauvaise clé.
            $sample = $sampleWebhook();
            if ($sample === null || $this->opens($sample[0], $sample[1])) {
                $writeId($mine);
                $stored = $readId() ?? $mine; // une écriture concurrente (INSERT IGNORE) fait foi
            } else {
                $this->unverifiable = true;
            }
        }
        $this->storedId = $stored;
        if ($stored === null || hash_equals($stored, $mine)) {
            $this->writeBackup($compareBackup);
        }
    }

    private function opens(string $ciphertext, string $nonce): bool
    {
        return $this->raw !== null
            && strlen($nonce) === SODIUM_CRYPTO_SECRETBOX_NONCEBYTES
            && sodium_crypto_secretbox_open($ciphertext, $nonce, $this->raw) !== false;
    }

    /** Écrit storage/app-key.php s'il est absent. N'écrase jamais une copie existante ; ne la relit que sur demande. */
    private function writeBackup(bool $compareBackup): void
    {
        $file = $this->backupFile();
        if (file_exists($file)) {
            if ($compareBackup) {
                $this->warnIfDifferent($file);
            }

            return;
        }
        $dir = dirname($file);
        if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
            ($this->log)('Copie de secours de la clé : dossier storage/ introuvable.');

            return;
        }
        $code = "<?php\n\ndeclare(strict_types=1);\n\n"
            . "// Copie de secours de la clé de chiffrement. Ne pas supprimer, ne pas publier.\n"
            . "if (!defined('APP_ROOT')) {\n    exit;\n}\n\n"
            . "return ['key' => '" . base64_encode((string) $this->raw) . "'];\n";
        $tmp = $file . '.' . bin2hex(random_bytes(6)) . '.tmp';
        $old = umask(0077);
        try {
            $ok = @file_put_contents($tmp, $code, LOCK_EX) === strlen($code) && @chmod($tmp, 0600);
            // link() échoue si la cible existe : jamais d'écrasement, même en cas de course.
            $ok = $ok && (@link($tmp, $file) || (!file_exists($file) && @rename($tmp, $file)));
        } finally {
            umask($old);
            if (is_file($tmp)) {
                @unlink($tmp);
            }
        }
        if (!$ok && !is_file($file)) {
            ($this->log)('Copie de secours de la clé : écriture impossible dans storage/.');
        } else {
            @chmod($file, 0600);
        }
    }

    private function warnIfDifferent(string $file): void
    {
        $data = null;
        if (is_file($file)) {
            if (!defined('APP_ROOT')) {
                define('APP_ROOT', $this->root);
            }
            $data = (static fn (): mixed => @include $file)();
        }
        $copy = is_array($data) && is_string($data['key'] ?? null) ? $data['key'] : null;
        if ($copy === null || !hash_equals($copy, base64_encode((string) $this->raw))) {
            ($this->log)('La copie de secours storage/app-key.php diffère de la clé chargée : elle est conservée telle quelle.');
        }
    }
}
