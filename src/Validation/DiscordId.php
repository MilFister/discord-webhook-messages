<?php

declare(strict_types=1);

namespace App\Validation;

/** Identifiant Discord (message, fil) : chaîne de 17 à 20 chiffres, sans trim, jamais un nombre JSON (§ 18.3.1). */
final class DiscordId
{
    public static function clean(mixed $value): ?string
    {
        return is_string($value) && preg_match('/\A[0-9]{17,20}\z/', $value) === 1 ? $value : null;
    }
}
