<?php

declare(strict_types=1);

namespace App\Auth;

/** Règle de l'identifiant (docs/architecture.md, § 17.1.2) : ASCII seulement, sans sosies Unicode. */
final class UsernamePolicy
{
    private const PATTERN = '/^(?=.{3,32}$)[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/D';

    public static function isValid(mixed $username): bool
    {
        return is_string($username) && preg_match(self::PATTERN, $username) === 1;
    }

    /** Clé d'unicité : « MilFister » et « milfister » sont le même compte. */
    public static function key(string $username): string
    {
        return strtolower($username);
    }
}
