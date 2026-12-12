<?php

declare(strict_types=1);

namespace App\Repository;

/** Table settings, pour ce qui doit être testable avec l'horloge (§ 19.3). */
interface SettingsRepository
{
    /**
     * Réserve un créneau, une seule fois par intervalle, même avec des requêtes simultanées.
     * La valeur gardée est la date « Y-m-d H:i:s » (UTC) de la dernière réservation.
     *
     * @return bool true si ce créneau est à l'appelant (dernière réservation absente ou plus vieille que $seconds)
     */
    public function claim(string $name, \DateTimeImmutable $now, int $seconds): bool;
}
