<?php

declare(strict_types=1);

namespace App\Http;

/** Gardes de route (§ 17.8.1) : appliqués par Api avant d'instancier le contrôleur. */
enum Guard
{
    /** Rien. */
    case PUBLIC;
    /** Base disponible (B). */
    case DATABASE;
    /** Comme DATABASE, mais une base absente ne devient pas une erreur : la route répond « comptes indisponibles » (moi). */
    case DATABASE_SOFT;
    /** POST JSON + origine + base (B, O). Inscription, connexion, déconnexion. */
    case ANONYMOUS_WRITE;
    /** Comme ANONYMOUS_WRITE, mais si une session existe le jeton X-CSRF-Token est exigé (déconnexion). */
    case OPTIONAL_USER_WRITE;
    /** Utilisateur connecté ; pour un POST : JSON, origine, puis jeton X-CSRF-Token (B, O, U, J). */
    case USER;
}
