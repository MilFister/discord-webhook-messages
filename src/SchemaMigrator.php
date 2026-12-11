<?php

declare(strict_types=1);

namespace App;

use PDO;

/**
 * Rejoue database/schema.sql instruction par instruction (docs/architecture.md, § 7).
 *
 * Format accepté : une instruction finit par « ; » en fin de ligne ; commentaires sur des
 * lignes entières commençant par « -- » ; ni DELIMITER, ni procédure, ni déclencheur.
 */
final class SchemaMigrator
{
    /** @return list<string> instructions, sans le « ; » final */
    public static function split(string $sql): array
    {
        $statements = [];
        $current = [];
        foreach (preg_split('/\R/', $sql) ?: [] as $line) {
            $trimmed = trim($line);
            if ($current === [] && ($trimmed === '' || str_starts_with($trimmed, '--'))) {
                continue;
            }
            if (str_starts_with($trimmed, '--')) {
                continue; // commentaire au milieu d'une instruction
            }
            $current[] = rtrim($line);
            if (str_ends_with($trimmed, ';')) {
                $statements[] = rtrim(implode("\n", $current), "; \t\n");
                $current = [];
            }
        }
        $rest = trim(implode("\n", $current));
        if ($rest !== '') {
            $statements[] = $rest; // dernière instruction sans « ; »
        }

        return $statements;
    }

    /** Version annoncée par la première ligne « -- schema_version: N », ou null. */
    public static function version(string $sql): ?int
    {
        return preg_match('/\A\s*--\s*schema_version:\s*(\d+)/', $sql, $m) === 1 ? (int) $m[1] : null;
    }

    public static function defaultFile(): string
    {
        return dirname(__DIR__) . '/database/schema.sql';
    }

    /** Applique le fichier ; renvoie le nombre d'instructions exécutées. */
    public static function apply(PDO $pdo, ?string $file = null): int
    {
        $file ??= self::defaultFile();
        $sql = is_file($file) ? file_get_contents($file) : false;
        if ($sql === false) {
            throw new \RuntimeException('Fichier de schéma introuvable.');
        }
        $statements = self::split($sql);
        foreach ($statements as $statement) {
            $pdo->exec($statement);
        }

        return count($statements);
    }
}
