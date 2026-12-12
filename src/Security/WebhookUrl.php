<?php

declare(strict_types=1);

namespace App\Security;

/**
 * Validation et normalisation d'un lien de webhook (§ 17.6.5) : mêmes règles que analyserLien() de
 * frontend/src/discord/webhook.js. Le serveur ne contacte jamais Discord. Aucun lien ni jeton dans une exception.
 */
final class WebhookUrl
{
    public const MESSAGE_INVALIDE = 'Ce lien n\'est pas celui d\'un webhook. Un lien de webhook contient « /api/webhooks/ ». '
        . 'Dans Discord : Paramètres du salon › Intégrations › Webhooks › Copier l\'URL du webhook.';

    private const HOSTS = ['discord.com', 'discordapp.com', 'canary.discord.com', 'ptb.discord.com'];
    private const MAX_INPUT = 512;

    /** @return array{id: string, token: string, url: string}|null url = lien canonique sur discord.com */
    public static function parse(mixed $input): ?array
    {
        if (!is_string($input) || strlen($input) > self::MAX_INPUT * 4 || mb_strlen($input, 'UTF-8') > self::MAX_INPUT) {
            return null;
        }
        $clean = preg_replace('/\s+/u', '', $input);
        if (!is_string($clean) || $clean === '') {
            return null; // UTF-8 invalide ou saisie vide
        }
        $host = strtolower(explode('/', $clean)[0]);
        if (in_array($host, self::HOSTS, true) && str_contains($clean, '/')) {
            $clean = 'https://' . $clean;
        }
        if (preg_match('#^https://([a-z.]+)/api(?:/v\d+)?/webhooks/(\d{17,20})/([A-Za-z0-9_-]+)/?$#i', $clean, $m) !== 1
            || !in_array(strtolower($m[1]), self::HOSTS, true)) {
            return null;
        }

        return ['id' => $m[2], 'token' => $m[3], 'url' => 'https://discord.com/api/webhooks/' . $m[2] . '/' . $m[3]];
    }
}
