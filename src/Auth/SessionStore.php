<?php

declare(strict_types=1);

namespace App\Auth;

/** Session de compte : une interface pour que les tests n'aient pas besoin de cookies. */
interface SessionStore
{
    /** Reprend la session existante si le cookie est présent ; true si elle contient un utilisateur. Ne crée jamais de session. */
    public function resume(): bool;

    /** Ouvre une session neuve (inscription, connexion). */
    public function create(): void;

    public function get(string $key): mixed;

    public function set(string $key, mixed $value): void;

    /** Nouvel identifiant de session ; l'ancien fichier est effacé. */
    public function regenerate(): void;

    /** Vide et détruit la session, expire le cookie. */
    public function destroy(): void;

    /** Libère le verrou de fichier : les lectures restent possibles, plus aucune écriture. */
    public function close(): void;

    /** Renvoie le cookie avec une nouvelle échéance (session glissante). */
    public function refreshCookie(): void;
}
