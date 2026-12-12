<?php

declare(strict_types=1);

namespace App\Http;

use App\Quotas;
use App\Repository\Pdo\PdoDates;
use App\Security\WebhookUrl;
use App\Validation\DiscordId;
use App\Validation\Name;

/**
 * Messages suivis, modification seule (§ 18.3). Une référence, jamais le contenu : le serveur ne contacte pas Discord.
 * Chaque requête filtre sur l'utilisateur de la session ; un suivi d'autrui donne le même 404 qu'un suivi absent.
 * Le lien du webhook ne sort que par « suivi-lien » ; il n'est ni journalisé, ni mis dans une exception.
 */
final class TrackedMessageController
{
    /** Taille de la colonne webhooks.url_ciphertext (VARBINARY(512)). */
    private const MAX_CIPHERTEXT = 512;

    public function __construct(private readonly Context $context)
    {
    }

    public function list(): JsonResponse
    {
        $userId = $this->userId();
        $rows = $this->context->services()->trackedMessages->list($userId);

        return JsonResponse::ok([
            'suivis' => array_map(self::present(...), $rows),
            'quota' => $this->quota($userId),
        ]);
    }

    public function add(): JsonResponse
    {
        $body = $this->context->request->json();
        $name = Name::clean($body['name'] ?? null) ?? throw ApiError::of('invalid_name', ['field' => 'name']);
        $messageId = DiscordId::clean($body['message_id'] ?? null) ?? throw ApiError::of('invalid_discord_id', ['field' => 'message_id']);
        $rawThread = $body['thread_id'] ?? null;
        $threadId = $rawThread === null || $rawThread === '' ? null : (DiscordId::clean($rawThread) ?? throw ApiError::of('invalid_discord_id', ['field' => 'thread_id']));

        $webhookId = $body['webhook_id'] ?? null;
        $hasUrl = array_key_exists('webhook_url', $body) && $body['webhook_url'] !== null && $body['webhook_url'] !== '';
        if (($webhookId === null) === !$hasUrl) {
            throw ApiError::of('invalid_webhook_choice', ['field' => 'webhook_id']);
        }
        $parsed = null;
        if ($hasUrl) {
            $parsed = WebhookUrl::parse($body['webhook_url']) ?? throw ApiError::of('invalid_webhook_url', ['field' => 'webhook_url']);
        } else {
            $webhookId = Ids::from($webhookId);
        }
        $webhookName = $body['webhook_name'] ?? null;
        $verified = ($body['verified'] ?? false) === true;
        unset($body);

        $services = $this->context->services();
        $encrypted = null;
        if ($parsed !== null) {
            $cipher = $services->usableCipher();
            $encrypted = $cipher->encrypt($parsed['url']);
            sodium_memzero($parsed['url']);
            if (strlen($encrypted['ciphertext']) > self::MAX_CIPHERTEXT) {
                throw ApiError::of('invalid_webhook_url', ['field' => 'webhook_url']);
            }
        }

        $userId = $this->userId();
        $now = $this->context->clock()->now();
        $created = false;
        $result = ($services->transaction())(function () use ($services, $userId, $name, $messageId, $threadId, $webhookId, $encrypted, $webhookName, $verified, $now, &$created): array {
            $services->webhooks->lockOwner($userId);
            $existing = $services->trackedMessages->findByMessageId($userId, $messageId);
            if ($existing !== null) {
                throw ApiError::of(
                    'tracked_exists',
                    ['existing' => $existing],
                    [],
                    'Ce message est déjà suivi sous le nom « ' . $existing['name'] . ' ».',
                );
            }
            if ($services->trackedMessages->count($userId) >= Quotas::TRACKED_MESSAGES) {
                throw ApiError::of(
                    'quota_exceeded',
                    [],
                    [],
                    'Vous suivez déjà ' . Quotas::TRACKED_MESSAGES . ' messages. Retirez-en un de la liste pour en suivre un nouveau : rien ne sera supprimé sur Discord.',
                );
            }

            if ($encrypted === null) {
                $webhook = $services->webhooks->find($userId, (int) $webhookId) ?? throw ApiError::of('webhook_not_found');
                $usedId = $webhook['id'];
                $usedName = $webhook['name'];
                $usedHint = $webhook['url_hint'];
            } else {
                $found = $services->webhooks->findByLookup($userId, $encrypted['lookup']);
                if ($found !== null) {
                    $usedId = $found['id'];
                    $usedName = $found['name'];
                } else {
                    if ($services->webhooks->count($userId) >= Quotas::WEBHOOKS) {
                        throw ApiError::of(
                            'quota_exceeded',
                            [],
                            [],
                            'Vous avez atteint ' . Quotas::WEBHOOKS . ' webhooks enregistrés : le webhook collé ne peut pas être gardé, donc ce message ne peut pas être suivi. Supprimez un webhook, ou choisissez un webhook déjà enregistré.',
                        );
                    }
                    $usedName = Name::clean($webhookName) ?? 'Webhook …' . $encrypted['hint'];
                    $usedId = $services->webhooks->create($userId, $usedName, $encrypted, $now);
                    $created = true;
                }
                $usedHint = $encrypted['hint'];
            }

            $id = $services->trackedMessages->create($userId, $usedId, $name, $messageId, $threadId, $verified ? $now : null, $now);

            return ['id' => $id, 'webhook' => ['id' => $usedId, 'name' => $usedName, 'hint' => $usedHint]];
        });

        return JsonResponse::ok([
            'suivi' => $this->load($userId, $result['id']),
            'quota' => $this->quota($userId),
            'webhook' => $result['webhook'],
            'webhook_created' => $created,
            'webhooks_quota' => ['used' => $services->webhooks->count($userId), 'max' => Quotas::WEBHOOKS],
        ], 201);
    }

    public function rename(): JsonResponse
    {
        $body = $this->context->request->json();
        $id = Ids::from($body['id'] ?? null);
        $name = Name::clean($body['name'] ?? null) ?? throw ApiError::of('invalid_name', ['field' => 'name']);
        $userId = $this->userId();
        $services = $this->context->services();

        $found = ($services->transaction())(
            fn (): bool => $services->trackedMessages->rename($userId, $id, $name, $this->context->clock()->now()),
        );
        if (!$found) {
            throw ApiError::of('tracked_not_found');
        }

        return JsonResponse::ok(['suivi' => $this->load($userId, $id)]);
    }

    public function remove(): JsonResponse
    {
        $id = Ids::from($this->context->request->json()['id'] ?? null);
        $userId = $this->userId();
        if (!$this->context->services()->trackedMessages->remove($userId, $id)) {
            throw ApiError::of('tracked_not_found');
        }

        return JsonResponse::ok(['removed' => true, 'quota' => $this->quota($userId)]);
    }

    /** POST suivi-verification : date de dernière lecture réussie, donnée par l'horloge du serveur. */
    public function markChecked(): JsonResponse
    {
        $id = Ids::from($this->context->request->json()['id'] ?? null);
        $userId = $this->userId();
        $services = $this->context->services();

        $found = ($services->transaction())(
            fn (): bool => $services->trackedMessages->markChecked($userId, $id, $this->context->clock()->now()),
        );
        if (!$found) {
            throw ApiError::of('tracked_not_found');
        }

        return JsonResponse::ok(['suivi' => $this->load($userId, $id)]);
    }

    /** POST suivi-lien : seul le propriétaire reçoit le lien du webhook, jamais mis en cache. */
    public function reveal(): JsonResponse
    {
        $id = Ids::from($this->context->request->json()['id'] ?? null);
        $services = $this->context->services();
        $row = $services->trackedMessages->revealRow($this->userId(), $id) ?? throw ApiError::of('tracked_not_found');
        if ($row['url_ciphertext'] === null || $row['url_nonce'] === null) {
            throw ApiError::of('tracked_webhook_missing');
        }
        $cipher = $services->usableCipher();

        $url = $cipher->decrypt($row['url_ciphertext'], $row['url_nonce']);
        if ($url === null || WebhookUrl::parse($url) === null) {
            error_log('Webhook illisible : suivi ' . $id); // l'identifiant seulement, jamais le lien
            throw ApiError::of('webhook_unreadable');
        }

        return JsonResponse::ok(['url' => $url, 'message_id' => $row['discord_message_id'], 'thread_id' => $row['discord_thread_id']])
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
        $row = $this->context->services()->trackedMessages->find($userId, $id) ?? throw ApiError::of('tracked_not_found');

        return self::present($row);
    }

    /**
     * Ni lien, ni contenu : le nom, le webhook (nom et fin du jeton), les identifiants et les dates.
     *
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private static function present(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'name' => $row['name'],
            'webhook' => $row['webhook_id'] === null ? null : ['id' => (int) $row['webhook_id'], 'name' => $row['webhook_name'], 'hint' => $row['url_hint']],
            'message_id' => $row['discord_message_id'],
            'thread_id' => $row['discord_thread_id'],
            'last_checked_at' => $row['last_checked_at'] === null ? null : PdoDates::iso($row['last_checked_at']),
            'created_at' => PdoDates::iso($row['created_at']),
            'updated_at' => PdoDates::iso($row['updated_at']),
        ];
    }

    /** @return array{used: int, max: int} */
    private function quota(int $userId): array
    {
        return ['used' => $this->context->services()->trackedMessages->count($userId), 'max' => Quotas::TRACKED_MESSAGES];
    }
}
