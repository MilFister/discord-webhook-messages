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
        'invalid_id' => [422, 'invalid_id', 'Identifiant invalide.'],
        'invalid_name' => [422, 'invalid_name', 'Donnez un nom de 1 à 80 caractères.'],
        'invalid_webhook_url' => [422, 'invalid_webhook_url', 'Ce lien n\'est pas celui d\'un webhook. Un lien de webhook contient « /api/webhooks/ ». Dans Discord : Paramètres du salon › Intégrations › Webhooks › Copier l\'URL du webhook.'],
        'webhook_exists' => [409, 'webhook_exists', 'Ce webhook est déjà enregistré.'],
        'quota_exceeded' => [409, 'quota_exceeded', 'Vous avez atteint la limite d\'éléments enregistrés. Supprimez-en un pour en ajouter un autre.'],
        'invalid_message_content' => [422, 'invalid_message_content', 'Le contenu du message n\'est pas valide. Rechargez la page, puis réessayez.'],
        'message_too_large' => [413, 'message_too_large', 'Ce message dépasse 64 Ko : un message enregistré pèse 64 Ko au maximum. Retirez du texte ou un embed.'],
        'webhook_not_found' => [404, 'not_found', 'Ce webhook n\'existe pas ou plus.'],
        'message_not_found' => [404, 'not_found', 'Ce message n\'existe pas ou plus.'],
        'tracked_not_found' => [404, 'not_found', 'Ce message suivi n\'existe pas ou plus dans votre liste.'],
        'tracked_exists' => [409, 'tracked_exists', 'Ce message est déjà suivi.'],
        'invalid_discord_id' => [422, 'invalid_discord_id', 'L\'identifiant Discord doit contenir uniquement des chiffres, de 17 à 20.'],
        'invalid_webhook_choice' => [422, 'invalid_webhook_choice', 'Choisissez un webhook enregistré, ou collez le lien d\'un webhook.'],
        'tracked_webhook_missing' => [409, 'tracked_webhook_missing', 'Le webhook de ce message suivi a été supprimé de vos webhooks : ce message ne peut plus être modifié. Retirez-le de la liste, puis suivez-le de nouveau avec un webhook enregistré.'],
        'encryption_key_missing' => [503, 'encryption_key_missing', 'Les webhooks enregistrés sont indisponibles : la clé de chiffrement du site est absente. Le propriétaire du site doit restaurer le fichier config/config.local.php depuis sa sauvegarde. Vous pouvez toujours coller un lien à la main.'],
        'encryption_key_mismatch' => [503, 'encryption_key_mismatch', 'Les webhooks enregistrés sont indisponibles : la clé de chiffrement du site a changé. Le propriétaire du site doit restaurer l\'ancien fichier config/config.local.php (ou storage/app-key.php).'],
        'webhook_unreadable' => [500, 'webhook_unreadable', 'Ce webhook enregistré ne peut pas être lu. Supprimez-le, puis ajoutez-le à nouveau.'],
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
