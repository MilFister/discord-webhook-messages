<?php

declare(strict_types=1);

namespace App\Http;

use App\Config;
use App\Security\Csrf;

/**
 * Routeur minimal de l'API : api/?route=nom (ou PATH_INFO), sans réécriture d'URL.
 * Chaque route déclare son contrôleur, son action et son garde (docs/architecture.md, § 17.9.2).
 */
final class Api
{
    /** @return array<string, array<string, array{class-string, string, Guard}>> route → méthode → [contrôleur, action, garde] */
    private static function routes(): array
    {
        return [
            'etat' => ['GET' => [StatusController::class, 'show', Guard::PUBLIC]],
            'legal' => ['GET' => [LegalController::class, 'show', Guard::PUBLIC]],
            'moi' => ['GET' => [AccountController::class, 'me', Guard::DATABASE_SOFT]],
            'compte-inscription' => ['POST' => [AccountController::class, 'register', Guard::ANONYMOUS_WRITE]],
            'compte-connexion' => ['POST' => [AccountController::class, 'login', Guard::ANONYMOUS_WRITE]],
            'compte-deconnexion' => ['POST' => [AccountController::class, 'logout', Guard::OPTIONAL_USER_WRITE]],
            'compte-mot-de-passe' => ['POST' => [AccountController::class, 'changePassword', Guard::USER]],
            'compte-theme' => ['POST' => [AccountController::class, 'theme', Guard::USER]],
            'compte-export' => ['POST' => [ExportController::class, 'export', Guard::USER]],
            'compte-suppression' => ['POST' => [AccountController::class, 'delete', Guard::USER]],
            'webhooks' => ['GET' => [WebhookController::class, 'list', Guard::USER]],
            'webhook-ajout' => ['POST' => [WebhookController::class, 'add', Guard::USER]],
            'webhook-renommage' => ['POST' => [WebhookController::class, 'rename', Guard::USER]],
            'webhook-suppression' => ['POST' => [WebhookController::class, 'delete', Guard::USER]],
            'webhook-lien' => ['POST' => [WebhookController::class, 'reveal', Guard::USER]],
            'messages' => ['GET' => [MessageController::class, 'list', Guard::USER]],
            'message' => ['GET' => [MessageController::class, 'show', Guard::USER]],
            'message-creation' => ['POST' => [MessageController::class, 'create', Guard::USER]],
            'message-modification' => ['POST' => [MessageController::class, 'update', Guard::USER]],
            'message-duplication' => ['POST' => [MessageController::class, 'duplicate', Guard::USER]],
            'message-renommage' => ['POST' => [MessageController::class, 'rename', Guard::USER]],
            'message-suppression' => ['POST' => [MessageController::class, 'delete', Guard::USER]],
            'suivis' => ['GET' => [TrackedMessageController::class, 'list', Guard::USER]],
            'suivi-ajout' => ['POST' => [TrackedMessageController::class, 'add', Guard::USER]],
            'suivi-renommage' => ['POST' => [TrackedMessageController::class, 'rename', Guard::USER]],
            'suivi-retrait' => ['POST' => [TrackedMessageController::class, 'remove', Guard::USER]],
            'suivi-verification' => ['POST' => [TrackedMessageController::class, 'markChecked', Guard::USER]],
            'suivi-lien' => ['POST' => [TrackedMessageController::class, 'reveal', Guard::USER]],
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
            $head = $method === 'HEAD';
            self::dispatch($head ? 'GET' : $method, $route, Config::load(APP_ROOT))->send(!$head);
        } catch (\Throwable $e) {
            error_log('Erreur API : ' . get_class($e) . ' dans ' . basename($e->getFile()) . ':' . $e->getLine());
            self::internalError()->send();
        }
    }

    public static function dispatch(string $method, string $route, Config $config, ?Context $context = null): JsonResponse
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
        [$class, $action, $guard] = $routes[$route][$method];
        try {
            $context ??= Context::fromGlobals($config);
            self::applyGuard($guard, $method, $context);

            return (new $class($context))->$action();
        } catch (ApiError $e) {
            return $e->toResponse();
        } catch (\Throwable $e) {
            // Seuls la classe et la position sont journalisées : le message pourrait contenir un secret.
            error_log('Erreur API : ' . get_class($e) . ' dans ' . basename($e->getFile()) . ':' . $e->getLine());

            return self::internalError();
        }
    }

    /** @throws ApiError */
    private static function applyGuard(Guard $guard, string $method, Context $context): void
    {
        if ($guard === Guard::PUBLIC) {
            return;
        }
        $isWrite = $method === 'POST';
        if ($isWrite) {
            if (!$context->request->isJsonContentType()) {
                throw ApiError::of('unsupported_media_type');
            }
            if (!Csrf::originAllowed($context->request->server())) {
                throw ApiError::of('csrf_failed');
            }
        }

        if ($guard === Guard::DATABASE_SOFT) {
            try {
                $context->services();
            } catch (ApiError $e) {
                $context->setUnavailable($e); // « moi » répond 200 « comptes indisponibles »
            }

            return;
        }
        $context->services();

        if ($guard === Guard::OPTIONAL_USER_WRITE) {
            $auth = $context->authenticator();
            if ($auth->hasSession() && !$auth->csrfValid($context->request->header('x-csrf-token'))) {
                throw ApiError::of('csrf_failed');
            }
        } elseif ($guard === Guard::USER) {
            $auth = $context->authenticator();
            $user = $auth->currentUser() ?? throw ApiError::of('not_authenticated');
            $context->setUser($user);
            if ($isWrite && !$auth->csrfValid($context->request->header('x-csrf-token'))) {
                throw ApiError::of('csrf_failed');
            }
            if (!$isWrite) {
                $context->session()->close(); // lecture : libère le verrou de fichier de session (§ 17.2)
            }
        }
    }

    private static function internalError(): JsonResponse
    {
        return JsonResponse::error(500, 'internal_error', 'Une erreur interne est survenue. Réessayez dans un instant.');
    }
}
