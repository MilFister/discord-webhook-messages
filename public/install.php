<?php

/**
 * Installeur — Discord Webhook Messages. À ouvrir une seule fois, juste après l'envoi des fichiers.
 * Toute la logique est dans src/Install/ (docs/architecture.md, § 8 ; docs/securite.md).
 */

declare(strict_types=1);

$dwmRoot = is_file(__DIR__ . '/src/bootstrap.php') ? __DIR__ : dirname(__DIR__);
require $dwmRoot . '/src/bootstrap.php';

// En-têtes de sécurité, CSP à nonce et « Cache-Control: no-store », avant toute autre sortie.
$dwmNonce = App\Http\SecurityHeaders::sendForInstaller();
App\Install\Installer::run($dwmRoot, $dwmNonce);
