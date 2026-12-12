<?php

declare(strict_types=1);

namespace App\Http;

use App\LogPurger;
use App\Quotas;
use App\Repository\Pdo\PdoDates;
use App\Security\AppKey;

/** Routes de compte (docs/architecture.md, § 17.8.2). Aucun mot de passe ni jeton n'est journalisé. */
final class AccountController
{
    public function __construct(private readonly Context $context)
    {
    }

    /** GET moi : toujours 200. */
    public function me(): JsonResponse
    {
        // Journaux techniques : 90 jours au plus, même sans base (au plus une fois par 24 h, ne lève jamais).
        LogPurger::runIfDue($this->context->config->root() . '/storage/logs', $this->context->clock()->now());
        $unavailable = $this->context->unavailable();
        if ($unavailable !== null) {
            return JsonResponse::ok([
                'accounts_available' => false,
                'reason' => $unavailable->errorCode,
                'authenticated' => false,
            ]);
        }
        try {
            $this->context->services()->limiter()->purgeExpired(); // durée de conservation des IP hachées (§ 17.1.5)
        } catch (\PDOException $e) {
            error_log('Purge des limites : ' . get_class($e)); // « moi » répond toujours
        }
        $this->context->services()->inactivePurger()?->runIfDue(); // RGPD : 24 mois d'inactivité, au plus une fois par 24 h (§ 19.3)
        try {
            $user = $this->context->authenticator()->currentUser();
        } catch (ApiError) {
            $user = null; // session finie : le visiteur est simplement anonyme
        }
        $this->context->session()->close(); // lecture : libère le verrou de fichier
        if ($user === null) {
            return JsonResponse::ok(['accounts_available' => true, 'authenticated' => false]);
        }

        return JsonResponse::ok($this->payload($user));
    }

    public function register(): JsonResponse
    {
        $user = $this->context->authenticator()->register($this->context->request->json(), $this->context->request->clientIp());

        return JsonResponse::ok($this->payload($user), 201);
    }

    public function login(): JsonResponse
    {
        $user = $this->context->authenticator()->login($this->context->request->json(), $this->context->request->clientIp());

        return JsonResponse::ok($this->payload($user));
    }

    public function logout(): JsonResponse
    {
        $this->context->authenticator()->logout();

        return JsonResponse::ok(['authenticated' => false]);
    }

    public function changePassword(): JsonResponse
    {
        $auth = $this->context->authenticator();
        $auth->changePassword($this->context->user(), $this->context->request->json(), $this->context->request->clientIp());

        return JsonResponse::ok(['csrf_token' => $auth->csrfToken()]);
    }

    public function theme(): JsonResponse
    {
        $theme = $this->context->authenticator()->setTheme($this->context->user(), $this->context->request->json()['theme'] ?? null);

        return JsonResponse::ok(['theme' => $theme]);
    }

    public function delete(): JsonResponse
    {
        $this->context->authenticator()->deleteAccount($this->context->user(), $this->context->request->json(), $this->context->request->clientIp());

        return JsonResponse::ok(['deleted' => true]);
    }

    /**
     * Forme de « moi » connecté, aussi renvoyée par l'inscription et la connexion.
     *
     * @param array<string, mixed> $user
     * @return array<string, mixed>
     */
    private function payload(array $user): array
    {
        $services = $this->context->services();

        return [
            'accounts_available' => true,
            'authenticated' => true,
            'user' => [
                'username' => $user['username'],
                'theme' => $user['theme'],
                'created_at' => PdoDates::iso($user['created_at']),
            ],
            'csrf_token' => $this->context->authenticator()->csrfToken(),
            'quotas' => [
                'webhooks' => ['used' => $services->webhooks->count($user['id']), 'max' => Quotas::WEBHOOKS],
                'messages' => ['used' => $services->messages->count($user['id']), 'max' => Quotas::MESSAGES],
                'tracked_messages' => ['used' => $services->trackedMessages->count($user['id']), 'max' => Quotas::TRACKED_MESSAGES],
            ],
            'max_message_bytes' => Quotas::MESSAGE_BYTES,
            'webhooks_available' => $services->keyStatus === AppKey::OK,
        ];
    }
}
