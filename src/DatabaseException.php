<?php

declare(strict_types=1);

namespace App;

/** Erreur de base de données dont le message est sûr : jamais d'identifiant dedans. */
final class DatabaseException extends \RuntimeException
{
}
