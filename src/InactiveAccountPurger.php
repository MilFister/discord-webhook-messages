<?php

declare(strict_types=1);

namespace App;

use App\Repository\SettingsRepository;
use App\Repository\UserRepository;

/**
 * Purge RGPD : supprime les comptes dont la dernière visite date de plus de 24 mois, avec leurs données
 * (la cascade de la base efface webhooks, messages et messages suivis ; les sessions deviennent invalides).
 * Pas de cron chez o2switch : la purge se déclenche à la demande, au plus une fois par 24 h (§ 19.3).
 */
final class InactiveAccountPurger
{
    public const RETENTION = '-24 months';
    public const INTERVAL_SECONDS = 86400;
    public const SETTING = 'inactive_purge_at';

    public function __construct(
        private readonly UserRepository $users,
        private readonly SettingsRepository $settings,
        private readonly Clock $clock,
    ) {
    }

    /** Ne lève jamais : un échec est journalisé sans donnée personnelle. @return int comptes supprimés */
    public function runIfDue(): int
    {
        try {
            $now = $this->clock->now();
            if (!$this->settings->claim(self::SETTING, $now, self::INTERVAL_SECONDS)) {
                return 0;
            }

            return $this->users->deleteInactiveBefore($now->modify(self::RETENTION));
        } catch (\Throwable $e) {
            error_log('Purge des comptes inactifs : ' . get_class($e));

            return 0;
        }
    }
}
