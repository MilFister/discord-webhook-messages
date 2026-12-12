<?php

declare(strict_types=1);

namespace Tests\Doubles;

use App\Clock;

/** Horloge réglable à la seconde. */
final class FixedClock implements Clock
{
    private \DateTimeImmutable $now;

    public function __construct(string $at = '2026-12-12 09:00:00')
    {
        $this->now = new \DateTimeImmutable($at, new \DateTimeZone('UTC'));
    }

    public function now(): \DateTimeImmutable
    {
        return $this->now;
    }

    public function advance(int $seconds): void
    {
        $this->now = $this->now->modify(($seconds >= 0 ? '+' : '') . $seconds . ' seconds');
    }
}
