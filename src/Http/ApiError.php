<?php

declare(strict_types=1);

namespace App\Http;

/** Erreur d'API « statut, code, message, extra » ; Api la transforme en réponse (§ 17.9.2). */
final class ApiError extends \RuntimeException
{
    /** code interne → [statut, code public, message en français] */
    private const CATALOG = [
        'invalid_json' => [400, 'invalid_json', 'La demande est mal formée.'],
        'unsupported_media_type' => [415, 'unsupported_media_type', 'La demande doit être envoyée en JSON.'],
        'body_too_large' => [413, 'body_too_large', 'La demande est trop volumineuse.'],
        'not_authenticated' => [401, 'not_authenticated', 'Connectez-vous pour accéder à cette fonction.'],
        'session_ended' => [401, 'not_authenticated', 'Votre session a pris fin. Reconnectez-vous.'],
        'csrf_failed' => [403, 'csrf_failed', 'La page a expiré ou la demande ne vient pas de ce site. Rechargez la page, puis recommencez.'],
        'not_installed' => [503, 'not_installed', 'Le site n\'est pas encore installé : les comptes ne sont pas disponibles.'],
        'database_unavailable' => [503, 'database_unavailable', 'Les comptes sont momentanément indisponibles. L\'éditeur et l\'envoi par lien collé marchent toujours. Réessayez dans un instant.'],
        'invalid_username' => [422, 'invalid_username', 'L\'identifiant doit faire 3 à 32 caractères : lettres sans accent, chiffres et tirets (pas au début ni à la fin).'],
        'invalid_password' => [422, 'invalid_password', 'Le mot de passe n\'est pas valide.'],
        'password_too_short' => [422, 'password_too_short', 'Le mot de passe doit faire au moins 10 caractères.'],
        'password_too_long' => [422, 'password_too_long', 'Le mot de passe doit faire 128 caractères au plus.'],
        'password_same_as_username' => [422, 'password_same_as_username', 'Le mot de passe ne doit pas être votre identifiant.'],
        'terms_not_accepted' => [422, 'terms_not_accepted', 'Cochez la case : il faut avoir 15 ans ou plus et accepter les conditions d\'utilisation.'],
        'invalid_theme' => [422, 'invalid_theme', 'Thème inconnu.'],
        'username_taken' => [409, 'username_taken', 'Cet identifiant est déjà pris. Choisissez-en un autre.'],
        'registration_refused' => [400, 'registration_refused', 'Inscription refusée. Rechargez la page, puis réessayez.'],
        'too_many_registrations' => [429, 'too_many_registrations', 'Trop de comptes ont été créés depuis cette connexion. Réessayez plus tard.'],
        'invalid_credentials' => [401, 'invalid_credentials', 'Identifiant ou mot de passe incorrect. Vérifiez les deux, puis réessayez.'],
        'wrong_password' => [401, 'wrong_password', 'Le mot de passe actuel est incorrect.'],
        'too_many_attempts' => [429, 'too_many_attempts', 'Connexion bloquée pendant 15 minutes. Après 5 mots de passe incorrects, la connexion est bloquée pour protéger votre compte.'],
        'confirmation_required' => [422, 'confirmation_required', 'Cochez la case pour confirmer.'],
    ];

    /**
     * @param array<string, mixed> $extra champs ajoutés à « error » (field, remaining_attempts, retry_at…)
     * @param array<string, string> $headers
     */
    public function __construct(
        public readonly int $status,
        public readonly string $errorCode,
        string $message,
        public readonly array $extra = [],
        public readonly array $headers = [],
    ) {
        parent::__construct($message);
    }

    /**
     * @param array<string, mixed> $extra
     * @param array<string, string> $headers
     */
    public static function of(string $code, array $extra = [], array $headers = [], ?string $message = null): self
    {
        [$status, $public, $text] = self::CATALOG[$code];

        return new self($status, $public, $message ?? $text, $extra, $headers);
    }

    public function toResponse(): JsonResponse
    {
        return JsonResponse::error($this->status, $this->errorCode, $this->getMessage(), $this->headers, $this->extra);
    }
}
