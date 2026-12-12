<?php

declare(strict_types=1);

namespace App\Validation;

use App\Quotas;

/** Nom d'un webhook ou d'un message : 1 à 80 caractères (§ 17.7.2). */
final class Name
{
    public static function clean(mixed $value): ?string
    {
        if (!is_string($value) || !mb_check_encoding($value, 'UTF-8')) {
            return null;
        }
        $name = preg_replace('/\p{Cc}/u', ' ', $value);
        $name = is_string($name) ? preg_replace('/ {2,}/', ' ', $name) : null;
        if (!is_string($name)) {
            return null;
        }
        $name = trim($name);
        $length = mb_strlen($name, 'UTF-8');

        return $length >= 1 && $length <= Quotas::NAME_CHARS ? $name : null;
    }
}
