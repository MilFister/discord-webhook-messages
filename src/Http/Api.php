<?php

declare(strict_types=1);

namespace App\Http;

use App\Config;

/** Routeur minimal de l'API : api/?route=nom (ou PATH_INFO), sans réécriture d'URL. */
final class Api
{
    /** @return array<string, array<string, callable(Config): JsonResponse>> route → méthode → gestionnaire */
    private static function routes(): array
    {
        return [
            'etat' => ['GET' => static fn (Config $c): JsonResponse => (new StatusController($c))->show()],
        ];
    }

    /** Point d'entrée appelé par public/api/index.php. */
    public static function run(): void
    {
        try {
            $route = $_GET['route'] ?? null;
            if (!is_string($route) || $route === '') {
                $route = trim((string) ($_SERVER['PATH_INFO'] ?? ''), '/');
            }
            $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
            self::dispatch($method, $route, Config::load(APP_ROOT))->send();
        } catch (\Throwable $e) {
            error_log('Erreur API : ' . get_class($e) . ' dans ' . basename($e->getFile()) . ':' . $e->getLine());
            self::internalError()->send();
        }
    }

    public static function dispatch(string $method, string $route, Config $config): JsonResponse
    {
        $routes = self::routes();
        if (preg_match('/^[a-z0-9-]{1,40}$/', $route) !== 1 || !isset($routes[$route])) {
            return JsonResponse::error(404, 'unknown_route', 'Cette adresse d\'API n\'existe pas.');
        }
        if (!isset($routes[$route][$method])) {
            return JsonResponse::error(
                405,
                'method_not_allowed',
                'Cette méthode n\'est pas permise pour cette adresse.',
                ['Allow' => implode(', ', array_keys($routes[$route]))],
            );
        }
        try {
            return $routes[$route][$method]($config);
        } catch (\Throwable $e) {
            // Seuls la classe et la position sont journalisées : le message pourrait contenir un secret.
            error_log('Erreur API : ' . get_class($e) . ' dans ' . basename($e->getFile()) . ':' . $e->getLine());

            return self::internalError();
        }
    }

    private static function internalError(): JsonResponse
    {
        return JsonResponse::error(500, 'internal_error', 'Une erreur interne est survenue. Réessayez dans un instant.');
    }
}
