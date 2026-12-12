<?php

declare(strict_types=1);

namespace App;

/**
 * Durée de conservation des journaux techniques : 90 jours au plus (cahier des charges § 4 « RGPD »,
 * politique de confidentialité). Pas de cron chez o2switch : la purge est paresseuse, lancée par la route
 * « moi » au plus une fois par 24 h (fichier témoin), même sans base de données.
 *
 * Seuls les journaux de src/bootstrap.php sont touchés : php-AAAA-MM-JJ.log (un par jour) et l'ancien
 * format mensuel php-AAAA-MM.log (versions 0.x). Un fichier est effacé dès que son DERNIER jour couvert
 * a 89 jours ou plus : avec une purge au moins quotidienne, aucune ligne ne dépasse 90 jours.
 */
final class LogPurger
{
    public const RETENTION_DAYS = 90;
    public const INTERVAL_SECONDS = 86400;
    public const MARKER = '.derniere-purge';

    /** Ne lève jamais. @return int nombre de fichiers effacés */
    public static function runIfDue(string $dir, \DateTimeImmutable $now): int
    {
        try {
            if (!is_dir($dir) || !is_writable($dir)) {
                return 0;
            }
            $marker = $dir . '/' . self::MARKER;
            $last = is_file($marker) ? (int) @filemtime($marker) : 0;
            if ($last > 0 && $now->getTimestamp() - $last < self::INTERVAL_SECONDS && $last <= $now->getTimestamp()) {
                return 0;
            }
            @touch($marker, $now->getTimestamp()); // créneau pris avant la purge : une panne ne fait pas réessayer à chaque requête

            return self::purge($dir, $now);
        } catch (\Throwable $e) {
            error_log('Purge des journaux : ' . get_class($e));

            return 0;
        }
    }

    /** @return int nombre de fichiers effacés */
    public static function purge(string $dir, \DateTimeImmutable $now): int
    {
        $today = $now->setTimezone(new \DateTimeZone('UTC'))->setTime(0, 0);
        // Dernier jour couvert <= aujourd'hui − 89 jours : la plus vieille ligne a au plus 90 jours.
        $limit = $today->modify('-' . (self::RETENTION_DAYS - 1) . ' days');
        $deleted = 0;
        foreach (scandir($dir) ?: [] as $name) {
            if (preg_match('/\Aphp-(\d{4})-(\d{2})(?:-(\d{2}))?\.log\z/', $name, $m) !== 1) {
                continue;
            }
            $daily = isset($m[3]);
            $first = \DateTimeImmutable::createFromFormat('!Y-m-d', $m[1] . '-' . $m[2] . '-' . ($daily ? $m[3] : '01'), new \DateTimeZone('UTC'));
            if ($first === false) {
                continue;
            }
            $lastDay = $daily ? $first : $first->modify('last day of this month');
            if ($lastDay <= $limit && @unlink($dir . '/' . $name)) {
                $deleted++;
            }
        }

        return $deleted;
    }
}
