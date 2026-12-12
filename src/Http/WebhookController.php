<?php

declare(strict_types=1);

namespace App\Http;

use App\Quotas;
use App\Repository\Pdo\PdoDates;
use App\Security\WebhookUrl;
use App\Validation\Name;

/**
 * Webhooks enregistrés (§ 17.8.3). Le lien n'est renvoyé que par « webhook-lien » et par l'export ;
 * il n'est jamais journalisé, ni mis dans une exception. Chaque requête filtre sur l'utilisateur de la session.
 */
final class WebhookController
{
    /** Taille de la colonne webhooks.url_ciphertext (VARBINARY(512)). */
    private const MAX_CIPHERTEXT = 512;

    public function __construct(private readonly Context $context)
    {
    }

    public function list(): JsonResponse
    {
        $userId = $this->userId();
        $rows = $this->context->services()->webhooks->list($userId);
        return JsonResponse::ok([
            'webhooks' => array_map(self::present(...), $rows),
            'quota' => $this->quota($userId),
        ]);
    }

    public function add(): JsonResponse
    {
        $cipher = $this->context->services()->usableCipher();
        $body = $this->context->request->json();
        $name = Name::clean($body['name'] ?? null) ?? throw ApiError::of('invalid_name', ['field' => 'name']);
        $parsed = WebhookUrl::parse($body['url'] ?? null) ?? throw ApiError::of('invalid_webhook_url', ['field' => 'url']);
        unset($body);

        $services = $this->context->services();
        $userId = $this->userId();
        $encrypted = $cipher->encrypt($parsed['url']);
        sodium_memzero($parsed['url']);
        if (strlen($encrypted['ciphertext']) > self::MAX_CIPHERTEXT) {
            // Jeton démesuré (un vrai lien fait ~120 caractères) : refusé plutôt que tronqué ou en erreur 500.
            throw ApiError::of('invalid_webhook_url', ['field' => 'url']);
        }

        $id = ($services->transaction())(function () use ($services, $userId, $name, $encrypted): int {
            $services->webhooks->lockOwner($userId);
            $existing = $services->webhooks->findByLookup($userId, $encrypted['lookup']);
            if ($existing !== null) {
                throw ApiError::of(
                    'webhook_exists',
                    ['existing' => $existing],
                    [],
                    'Ce webhook est déjà enregistré sous le nom « ' . $existing['name'] . ' ».',
                );
            }
            if ($services->webhooks->count($userId) >= Quotas::WEBHOOKS) {
                throw self::quotaError();
            }

            return $services->webhooks->create($userId, $name, $encrypted, $this->context->clock()->now());
        });

        return JsonResponse::ok(['webhook' => $this->load($userId, $id), 'quota' => $this->quota($userId)], 201);
    }

    public function rename(): JsonResponse
    {
        $body = $this->context->request->json();
        $id = Ids::from($body['id'] ?? null);
        $name = Name::clean($body['name'] ?? null) ?? throw ApiError::of('invalid_name', ['field' => 'name']);
        $userId = $this->userId();
        $services = $this->context->services();

        $found = ($services->transaction())(
            fn (): bool => $services->webhooks->rename($userId, $id, $name, $this->context->clock()->now()),
        );
        if (!$found) {
            throw ApiError::of('webhook_not_found');
        }

        return JsonResponse::ok(['webhook' => $this->load($userId, $id)]);
    }

    public function delete(): JsonResponse
    {
        $id = Ids::from($this->context->request->json()['id'] ?? null);
        $userId = $this->userId();
        $services = $this->context->services();
        $detached = $services->trackedMessages->countByWebhook($userId, $id);
        if (!$services->webhooks->delete($userId, $id)) {
            throw ApiError::of('webhook_not_found');
        }

        // La clé étrangère ON DELETE SET NULL détache les messages suivis : ils restent listés, sans webhook.
        return JsonResponse::ok(['deleted' => true, 'quota' => $this->quota($userId), 'detached_tracked' => $detached]);
    }

    /** POST webhook-lien : seul le propriétaire reçoit le lien complet, jamais mis en cache. */
    public function reveal(): JsonResponse
    {
        $id = Ids::from($this->context->request->json()['id'] ?? null);
        $services = $this->context->services();
        $row = $services->webhooks->find($this->userId(), $id) ?? throw ApiError::of('webhook_not_found');
        $cipher = $services->usableCipher();

        $url = $cipher->decrypt($row['url_ciphertext'], $row['url_nonce']);
        if ($url === null || WebhookUrl::parse($url) === null) {
            error_log('Webhook illisible : id ' . $id); // l'identifiant seulement, jamais le lien
            throw ApiError::of('webhook_unreadable');
        }

        return JsonResponse::ok(['url' => $url])
            ->withHeader('Cache-Control', 'no-store, private')
            ->withHeader('Pragma', 'no-cache');
    }

    private function userId(): int
    {
        return (int) $this->context->user()['id'];
    }

    /** @return array<string, mixed> */
    private function load(int $userId, int $id): array
    {
        $row = $this->context->services()->webhooks->find($userId, $id) ?? throw ApiError::of('webhook_not_found');

        return self::present($row);
    }

    /**
     * Jamais de lien ici : le nom, la fin du jeton et les dates.
     *
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private static function present(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'name' => $row['name'],
            'hint' => $row['url_hint'],
            'created_at' => PdoDates::iso($row['created_at']),
            'updated_at' => PdoDates::iso($row['updated_at']),
        ];
    }

    /** @return array{used: int, max: int} */
    private function quota(int $userId): array
    {
        return ['used' => $this->context->services()->webhooks->count($userId), 'max' => Quotas::WEBHOOKS];
    }

    private static function quotaError(): ApiError
    {
        return ApiError::of('quota_exceeded', [], [], 'Vous avez atteint ' . Quotas::WEBHOOKS . ' webhooks enregistrés. Supprimez-en un pour en ajouter un autre.');
    }
}
