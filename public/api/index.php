<?php

declare(strict_types=1);

require dirname(__DIR__, 2) . '/src/bootstrap.php';

// En-têtes de sécurité et « Cache-Control: no-store » posés par PHP lui-même (serveur sans .htaccess compris).
App\Http\SecurityHeaders::sendForApi();
App\Http\Api::run();
