<?php

declare(strict_types=1);

namespace App;

/** Horloge injectable : toujours en UTC (FixedClock dans les tests). */
interface Clock
{
    public function now(): \DateTimeImmutable;
}
