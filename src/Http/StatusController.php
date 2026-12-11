<?php

declare(strict_types=1);

namespace App\Http;

use App\Config;
use App\Database;
use App\DatabaseException;
use App\Installation;
use App\SchemaMigrator;
use PDOException;

/** GET api/?route=etat : décrit l'état du site, n'échoue jamais (toujours 200). */
final class StatusController
{
    public function __construct(private readonly Config $config)
    {
    }

    public function show(): JsonResponse
    {
        $database = new Database($this->config);
        $pdo = null;
        $state = 'not_configured';

        if ($database->isConfigured()) {
            try {
                $pdo = $database->pdo();
                $pdo->query('SELECT 1');
                $state = 'ok';
            } catch (DatabaseException|PDOException) {
                $pdo = null;
                $state = 'unreachable';
            }
        }

        $labels = ['ok' => 'ok', 'unreachable' => 'injoignable', 'not_configured' => 'non configurée'];
        $installed = (new Installation($this->config))->isInstalled($pdo);
        if ($installed && $pdo !== null) {
            try {
                SchemaMigrator::ensureUpToDate($pdo);
            } catch (\Throwable $e) {
                error_log('Mise à jour du schéma : ' . $e->getMessage()); // l'état reste servi
            }
        }

        return JsonResponse::ok([
            'version' => $this->config->version(),
            'installed' => $installed,
            'database' => $state,
            // Équivalents français (cahier des tâches du socle).
            'installe' => $installed,
            'base' => $labels[$state],
            'php' => PHP_MAJOR_VERSION . '.' . PHP_MINOR_VERSION,
        ]);
    }
}
