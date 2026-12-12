<?php

declare(strict_types=1);

namespace App\Validation;

use App\Http\ApiError;
use App\Quotas;

/**
 * Contenu d'un message enregistré, au format du brouillon v3 (§ 17.7.3). Liste blanche stricte :
 * toute autre clé (webhookUrl, fichiers…) est refusée. Les limites de Discord restent côté interface.
 */
final class MessageContent
{
    private const TOP_STRINGS = ['content', 'username', 'avatar_url', 'filId', 'forumTitre'];
    private const TOP_BOOLS = ['proteger' => true, 'silencieux' => false, 'masquerLiens' => false, 'fil' => false, 'forum' => false];
    private const EMBED_STRINGS = ['title', 'url', 'description', 'color', 'thumbnail_url', 'image_url', 'footer_text', 'timestamp'];
    private const AUTHOR_KEYS = ['name', 'url', 'icon_url'];
    private const FIELD_KEYS = ['name', 'value'];
    private const MAX_EMBEDS = 10;
    private const MAX_FIELDS = 25;

    /**
     * @return array{content: array<string, mixed>, json: string, size: int, embed_count: int}
     * @throws ApiError 422 invalid_message_content, 413 message_too_large
     */
    public static function normalize(mixed $input): array
    {
        if (!is_array($input) || ($input !== [] && array_is_list($input)) || ($input['v'] ?? null) !== 3) {
            throw ApiError::of('invalid_message_content');
        }
        $allowed = array_merge(['v'], self::TOP_STRINGS, array_keys(self::TOP_BOOLS), ['embeds']);
        if (array_diff(array_keys($input), $allowed) !== []) {
            throw ApiError::of('invalid_message_content');
        }
        $out = ['v' => 3];
        foreach (['content', 'username', 'avatar_url', 'embeds', 'proteger', 'silencieux', 'masquerLiens', 'fil', 'filId', 'forum', 'forumTitre'] as $key) {
            if ($key === 'embeds') {
                $out['embeds'] = self::embeds($input['embeds'] ?? []);
            } elseif (isset(self::TOP_BOOLS[$key])) {
                $value = $input[$key] ?? self::TOP_BOOLS[$key];
                if (!is_bool($value)) {
                    throw ApiError::of('invalid_message_content');
                }
                $out[$key] = $value;
            } else {
                $out[$key] = self::string($input[$key] ?? '');
            }
        }
        $json = json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_LINE_TERMINATORS | JSON_THROW_ON_ERROR);
        $size = strlen($json);
        if ($size > Quotas::MESSAGE_BYTES) {
            throw ApiError::of('message_too_large', [], [], sprintf(
                'Ce message pèse %d Ko : un message enregistré pèse 64 Ko au maximum. Retirez du texte ou un embed.',
                (int) ceil($size / 1024),
            ));
        }

        return ['content' => $out, 'json' => $json, 'size' => $size, 'embed_count' => count($out['embeds'])];
    }

    private static function string(mixed $value): string
    {
        if (!is_string($value) || !mb_check_encoding($value, 'UTF-8')) {
            throw ApiError::of('invalid_message_content');
        }

        return $value;
    }

    /** @return list<array<string, mixed>> */
    private static function embeds(mixed $value): array
    {
        if (!is_array($value) || ($value !== [] && !array_is_list($value)) || count($value) > self::MAX_EMBEDS) {
            throw ApiError::of('invalid_message_content');
        }
        $out = [];
        foreach ($value as $embed) {
            $out[] = self::embed($embed);
        }

        return $out;
    }

    /** @return array<string, mixed> */
    private static function embed(mixed $embed): array
    {
        if (!is_array($embed) || ($embed !== [] && array_is_list($embed))) {
            throw ApiError::of('invalid_message_content');
        }
        if (array_diff(array_keys($embed), [...self::EMBED_STRINGS, 'author', 'fields']) !== []) {
            throw ApiError::of('invalid_message_content');
        }
        $out = [];
        foreach (['title', 'url', 'description', 'color'] as $key) {
            $out[$key] = self::string($embed[$key] ?? '');
        }
        $out['author'] = self::keyed($embed['author'] ?? [], self::AUTHOR_KEYS);
        $fields = $embed['fields'] ?? [];
        if (!is_array($fields) || ($fields !== [] && !array_is_list($fields)) || count($fields) > self::MAX_FIELDS) {
            throw ApiError::of('invalid_message_content');
        }
        $out['fields'] = [];
        foreach ($fields as $field) {
            if (!is_array($field) || array_diff(array_keys($field), [...self::FIELD_KEYS, 'inline']) !== []) {
                throw ApiError::of('invalid_message_content');
            }
            $inline = $field['inline'] ?? false;
            if (!is_bool($inline)) {
                throw ApiError::of('invalid_message_content');
            }
            $out['fields'][] = [
                'name' => self::string($field['name'] ?? ''),
                'value' => self::string($field['value'] ?? ''),
                'inline' => $inline,
            ];
        }
        foreach (['thumbnail_url', 'image_url', 'footer_text', 'timestamp'] as $key) {
            $out[$key] = self::string($embed[$key] ?? '');
        }

        return $out;
    }

    /**
     * @param list<string> $keys
     * @return array<string, string>
     */
    private static function keyed(mixed $value, array $keys): array
    {
        if (!is_array($value) || ($value !== [] && array_is_list($value)) || array_diff(array_keys($value), $keys) !== []) {
            throw ApiError::of('invalid_message_content');
        }
        $out = [];
        foreach ($keys as $key) {
            $out[$key] = self::string($value[$key] ?? '');
        }

        return $out;
    }
}
