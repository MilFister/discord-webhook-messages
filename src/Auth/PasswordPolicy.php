<?php

declare(strict_types=1);

namespace App\Auth;

/** Règles du mot de passe (§ 17.4) : 10 à 128 caractères, différent de l'identifiant, aucun trim. */
final class PasswordPolicy
{
    public const MIN = 10;
    public const MAX = 128;

    /** @return string|null code d'erreur de l'API, ou null si le mot de passe convient */
    public static function check(mixed $password, string $username = ''): ?string
    {
        if (!is_string($password) || !mb_check_encoding($password, 'UTF-8')) {
            return 'invalid_password';
        }
        $length = mb_strlen($password, 'UTF-8');
        if ($length < self::MIN) {
            return 'password_too_short';
        }
        if ($length > self::MAX) {
            return 'password_too_long';
        }
        if ($username !== '' && strtolower($password) === strtolower($username)) {
            return 'password_same_as_username';
        }

        return null;
    }
}
