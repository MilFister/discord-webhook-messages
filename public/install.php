<?php

/**
 * Installeur — Discord Webhook Messages. À ouvrir une seule fois, juste après l'envoi des fichiers.
 * Toute la logique est dans src/Install/ (docs/architecture.md, § 8).
 */

declare(strict_types=1);

$dwmRoot = is_file(__DIR__ . '/src/bootstrap.php') ? __DIR__ : dirname(__DIR__);
require $dwmRoot . '/src/bootstrap.php';

App\Install\Installer::run($dwmRoot);
