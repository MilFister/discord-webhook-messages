<?php

declare(strict_types=1);

namespace App\Http;

/** Identifiant de ressource : entier positif envoyé en nombre JSON (§ 17.8.1). */
final class Ids
{
    /** @throws ApiError 422 invalid_id */
    public static function from(mixed $value): int
    {
        if (!is_int($value) || $value <= 0) {
            throw ApiError::of('invalid_id', ['field' => 'id']);
        }

        return $value;
    }

    /** Pour un GET : « ?id=12 », chiffres seulement. @throws ApiError */
    public static function fromQuery(?string $value): int
    {
        if ($value === null || preg_match('/^[1-9][0-9]{0,18}$/', $value) !== 1 || (string) (int) $value !== $value) {
            throw ApiError::of('invalid_id', ['field' => 'id']);
        }

        return (int) $value;
    }
}
