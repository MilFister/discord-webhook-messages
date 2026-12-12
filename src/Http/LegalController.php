<?php

declare(strict_types=1);

namespace App\Http;

use App\Config;
use App\Database;
use App\Installation;

/**
 * GET api/?route=legal : nom de l'éditeur et adresse de contact saisis dans install.php (settings).
 * Lecture seule, publique, sans erreur : sans base ou avant l'installation, les deux valeurs sont vides (§ 19.1).
 */
final class LegalController
{
    private readonly Config $config;

    public function __construct(Context $context)
    {
        $this->config = $context->config;
    }

    public function show(): JsonResponse
    {
        $name = '';
        $email = '';
        $database = new Database($this->config);
        if ($database->isConfigured()) {
            try {
                $pdo = $database->pdo();
                $name = Installation::getSetting($pdo, 'publisher_name') ?? '';
                $email = Installation::getSetting($pdo, 'contact_email') ?? '';
            } catch (\Throwable) {
                $name = $email = ''; // base injoignable ou table absente : valeurs vides, jamais d'erreur
            }
        }

        return JsonResponse::ok(['publisher_name' => $name, 'contact_email' => $email]);
    }
}
