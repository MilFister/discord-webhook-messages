<?php

declare(strict_types=1);

namespace App\Repository\Pdo;

/** Dates de la base : « Y-m-d H:i:s » en UTC. */
final class PdoDates
{
    public static function format(\DateTimeImmutable $date): string
    {
        return $date->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s');
    }

    public static function parse(string $value): \DateTimeImmutable
    {
        return new \DateTimeImmutable($value, new \DateTimeZone('UTC'));
    }

    /** ISO 8601 UTC pour l'API : « 2026-12-12T09:30:00Z ». */
    public static function iso(string $value): string
    {
        return self::parse($value)->format('Y-m-d\TH:i:s\Z');
    }
}
