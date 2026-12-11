<?php

declare(strict_types=1);

use App\Config;
use App\Http\Api;

return [
    'etat sans base configurée' => function (): void {
        $r = Api::dispatch('GET', 'etat', Config::load(makeTempRoot()));
        assertSame(200, $r->status);
        $data = json_decode($r->json(), true, 512, JSON_THROW_ON_ERROR);
        assertSame(true, $data['ok']);
        assertSame('0.1.0', $data['data']['version']);
        assertSame('non configurée', $data['data']['base']);
        assertSame('not_configured', $data['data']['database']);
        assertSame(false, $data['data']['installe']);
        assertTrue(!array_key_exists('php', $data['data']), 'la version de PHP ne doit pas être exposée');
    },
    'etat : installé si storage/install.lock existe' => function (): void {
        $root = makeTempRoot();
        file_put_contents($root . '/storage/install.lock', '{}');
        $data = json_decode(Api::dispatch('GET', 'etat', Config::load($root))->json(), true);
        assertSame(true, $data['data']['installed']);
    },
    'etat : base injoignable sans fuite d\'identifiants' => function (): void {
        setEnv(['DB_HOST' => '127.0.0.1', 'DB_PORT' => '1', 'DB_NAME' => 'nom_secret', 'DB_USER' => 'util_secret', 'DB_PASSWORD' => 'mdp_secret']);
        $r = Api::dispatch('GET', 'etat', Config::load(makeTempRoot()));
        assertSame(200, $r->status);
        $json = $r->json();
        assertSame('injoignable', json_decode($json, true)['data']['base']);
        foreach (['nom_secret', 'util_secret', 'mdp_secret'] as $s) {
            assertTrue(!str_contains($json, $s), "« $s » fuite dans la réponse");
        }
    },
    'route inconnue : 404 JSON' => function (): void {
        $r = Api::dispatch('GET', 'nimporte-quoi', Config::load(makeTempRoot()));
        assertSame(404, $r->status);
        assertSame('unknown_route', $r->body['error']['code']);
        assertSame(404, Api::dispatch('GET', '../etc', Config::load(makeTempRoot()))->status);
    },
    'méthode non permise : 405 avec Allow' => function (): void {
        $r = Api::dispatch('POST', 'etat', Config::load(makeTempRoot()));
        assertSame(405, $r->status);
        assertSame('GET', $r->headers['Allow']);
    },
];
