<?php

declare(strict_types=1);

namespace App\Http;

use App\Config;
use App\Database;
use App\DatabaseException;
use App\Installation;
use App\Security\AppKey;
use App\SchemaMigrator;
use PDOException;

/** GET api/?route=etat : décrit l'état du site, n'échoue jamais (toujours 200). */
final class StatusController
{
    private readonly Config $config;

    public function __construct(Context $context)
    {
        $this->config = $context->config;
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
        $appKey = new AppKey($this->config->root(), $this->config->appKey());
        $installed = (new Installation($this->config))->isInstalled($pdo);
        if ($installed && $pdo !== null) {
            try {
                SchemaMigrator::ensureUpToDate($pdo);
            } catch (\Throwable $e) {
                error_log('Mise à jour du schéma : ' . $e->getMessage()); // l'état reste servi
            }
            try {
                $appKey->ensure($pdo, true);
            } catch (\Throwable $e) {
                error_log('Empreinte de la clé de chiffrement : ' . get_class($e)); // jamais la clé
            }
        }

        return JsonResponse::ok([
            'version' => $this->config->version(),
            'installed' => $installed,
            'database' => $state,
            // Équivalents français (cahier des tâches du socle).
            'installe' => $installed,
            'base' => $labels[$state],
            'webhook_encryption' => $appKey->status(),
        ]);
    }
}
