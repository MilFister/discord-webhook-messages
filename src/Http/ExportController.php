<?php

declare(strict_types=1);

namespace App\Http;

use App\Repository\Pdo\PdoDates;
use App\Security\AppKey;

/** POST compte-export : fichier JSON lisible, avec les liens de webhook en entier (§ 17.8.4). */
final class ExportController
{
    private const NOTICE = 'Export de vos données du site Discord Webhook Messages. Ce fichier contient vos liens de webhook en entier : quiconque les a peut écrire dans vos salons. Gardez-le en lieu sûr.';

    public function __construct(private readonly Context $context)
    {
    }

    public function export(): JsonResponse
    {
        $services = $this->context->services();
        $user = $this->context->user();
        $now = $this->context->clock()->now();

        $webhooks = [];
        $unavailable = false;
        foreach ($services->webhooks->allForExport($user['id']) as $row) {
            $url = $services->keyStatus === AppKey::OK ? $services->cipher?->decrypt($row['url_ciphertext'], $row['url_nonce']) : null;
            $unavailable = $unavailable || $url === null;
            $entry = ['name' => $row['name'], 'url' => $url];
            if ($url === null) {
                $entry['url_unavailable'] = true;
            }
            $webhooks[] = $entry + ['created_at' => PdoDates::iso($row['created_at']), 'updated_at' => PdoDates::iso($row['updated_at'])];
        }

        $messages = [];
        foreach ($services->messages->allForExport($user['id']) as $row) {
            $messages[] = [
                'name' => $row['name'],
                'created_at' => PdoDates::iso($row['created_at']),
                'updated_at' => PdoDates::iso($row['updated_at']),
                'content' => json_decode($row['content'], false),
            ];
        }

        $tracked = [];
        foreach ($services->trackedMessages->allForExport($user['id']) as $row) {
            $tracked[] = [
                'name' => $row['name'],
                'webhook_name' => $row['webhook_name'],
                'message_id' => $row['discord_message_id'],
                'thread_id' => $row['discord_thread_id'],
                'last_checked_at' => $row['last_checked_at'] === null ? null : PdoDates::iso($row['last_checked_at']),
                'created_at' => PdoDates::iso($row['created_at']),
                'updated_at' => PdoDates::iso($row['updated_at']),
            ];
        }

        $notice = self::NOTICE . ($unavailable
            ? ' Certains liens de webhook n\'ont pas pu être lus (clé de chiffrement absente ou différente) : leur champ « url » est vide.'
            : '');
        $document = [
            'format' => 'discord-webhook-messages-export',
            'format_version' => 1,
            'exported_at' => $now->format('Y-m-d\TH:i:s\Z'),
            'site_version' => $this->context->config->version(),
            'notice' => $notice,
            'account' => [
                'username' => $user['username'],
                'theme' => $user['theme'],
                'created_at' => PdoDates::iso($user['created_at']),
                'last_seen_at' => PdoDates::iso($user['last_seen_at']),
            ],
            'webhooks' => $webhooks,
            'messages' => $messages,
            'tracked_messages' => $tracked,
        ];
        $json = json_encode($document, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);

        return JsonResponse::download($json . "\n", 'mes-donnees-' . $user['username'] . '-' . $now->format('Y-m-d') . '.json');
    }
}
