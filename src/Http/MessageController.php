<?php

declare(strict_types=1);

namespace App\Http;

use App\Quotas;
use App\Repository\Pdo\PdoDates;
use App\Validation\MessageContent;
use App\Validation\Name;

/**
 * Messages enregistrés (§ 17.8.3). Le contenu est réduit aux champs du brouillon v3 : jamais de lien de
 * webhook ni de fichier. Chaque requête filtre sur l'utilisateur de la session : une ressource d'autrui donne 404.
 */
final class MessageController
{
    private const COPY_SUFFIX = ' (copie)';

    public function __construct(private readonly Context $context)
    {
    }

    public function list(): JsonResponse
    {
        $userId = $this->userId();

        return JsonResponse::ok([
            'messages' => array_map(self::present(...), $this->context->services()->messages->list($userId)),
            'quota' => $this->quota($userId),
            'max_size_bytes' => Quotas::MESSAGE_BYTES,
        ]);
    }

    public function show(): JsonResponse
    {
        $id = Ids::fromQuery($this->context->request->query('id'));
        $row = $this->context->services()->messages->find($this->userId(), $id) ?? throw ApiError::of('message_not_found');
        $content = json_decode($row['content'], false);

        return JsonResponse::ok(['message' => self::present($row) + ['content' => $content]]);
    }

    public function create(): JsonResponse
    {
        $body = $this->context->request->json();
        $name = Name::clean($body['name'] ?? null) ?? throw ApiError::of('invalid_name', ['field' => 'name']);
        $content = MessageContent::normalize($body['content'] ?? null);
        $userId = $this->userId();

        $id = $this->createWithinQuota($userId, $name, $content['json'], $content['embed_count']);

        return JsonResponse::ok(['message' => $this->load($userId, $id), 'quota' => $this->quota($userId)], 201);
    }

    public function update(): JsonResponse
    {
        $body = $this->context->request->json();
        $id = Ids::from($body['id'] ?? null);
        $name = array_key_exists('name', $body)
            ? (Name::clean($body['name']) ?? throw ApiError::of('invalid_name', ['field' => 'name']))
            : null;
        $content = MessageContent::normalize($body['content'] ?? null);
        $userId = $this->userId();
        $services = $this->context->services();

        $found = ($services->transaction())(
            fn (): bool => $services->messages->update($userId, $id, $name, $content['json'], $content['embed_count'], $this->context->clock()->now()),
        );
        if (!$found) {
            throw ApiError::of('message_not_found');
        }

        return JsonResponse::ok(['message' => $this->load($userId, $id)]);
    }

    public function duplicate(): JsonResponse
    {
        $body = $this->context->request->json();
        $id = Ids::from($body['id'] ?? null);
        $name = array_key_exists('name', $body)
            ? (Name::clean($body['name']) ?? throw ApiError::of('invalid_name', ['field' => 'name']))
            : null;
        $userId = $this->userId();
        $source = $this->context->services()->messages->find($userId, $id) ?? throw ApiError::of('message_not_found');
        // Nom par défaut « … (copie) » : c'est l'original qui est raccourci, pour que « (copie) » reste visible.
        $name ??= self::copyName($source['name']);

        $newId = $this->createWithinQuota($userId, $name, $source['content'], $source['embed_count']);

        return JsonResponse::ok(['message' => $this->load($userId, $newId), 'quota' => $this->quota($userId)], 201);
    }

    public function rename(): JsonResponse
    {
        $body = $this->context->request->json();
        $id = Ids::from($body['id'] ?? null);
        $name = Name::clean($body['name'] ?? null) ?? throw ApiError::of('invalid_name', ['field' => 'name']);
        $userId = $this->userId();
        $services = $this->context->services();

        $found = ($services->transaction())(
            fn (): bool => $services->messages->rename($userId, $id, $name, $this->context->clock()->now()),
        );
        if (!$found) {
            throw ApiError::of('message_not_found');
        }

        return JsonResponse::ok(['message' => $this->load($userId, $id)]);
    }

    public function delete(): JsonResponse
    {
        $id = Ids::from($this->context->request->json()['id'] ?? null);
        $userId = $this->userId();
        if (!$this->context->services()->messages->delete($userId, $id)) {
            throw ApiError::of('message_not_found');
        }

        return JsonResponse::ok(['deleted' => true, 'quota' => $this->quota($userId)]);
    }

    private static function copyName(string $original): string
    {
        $room = Quotas::NAME_CHARS - mb_strlen(self::COPY_SUFFIX, 'UTF-8');

        return mb_substr($original, 0, $room, 'UTF-8') . self::COPY_SUFFIX;
    }

    private function createWithinQuota(int $userId, string $name, string $json, int $embedCount): int
    {
        $services = $this->context->services();

        return ($services->transaction())(function () use ($services, $userId, $name, $json, $embedCount): int {
            $services->messages->lockOwner($userId);
            if ($services->messages->count($userId) >= Quotas::MESSAGES) {
                throw ApiError::of('quota_exceeded', [], [], 'Vous avez atteint ' . Quotas::MESSAGES . ' messages enregistrés. Supprimez-en un pour en enregistrer un autre.');
            }

            return $services->messages->create($userId, $name, $json, $embedCount, $this->context->clock()->now());
        });
    }

    private function userId(): int
    {
        return (int) $this->context->user()['id'];
    }

    /** @return array<string, mixed> */
    private function load(int $userId, int $id): array
    {
        $row = $this->context->services()->messages->find($userId, $id) ?? throw ApiError::of('message_not_found');

        return self::present($row);
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private static function present(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'name' => $row['name'],
            'embed_count' => (int) $row['embed_count'],
            'size_bytes' => (int) $row['size_bytes'],
            'created_at' => PdoDates::iso($row['created_at']),
            'updated_at' => PdoDates::iso($row['updated_at']),
        ];
    }

    /** @return array{used: int, max: int} */
    private function quota(int $userId): array
    {
        return ['used' => $this->context->services()->messages->count($userId), 'max' => Quotas::MESSAGES];
    }
}
