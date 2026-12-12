<?php

declare(strict_types=1);

namespace Tests\Doubles;

use App\Config;
use App\Http\Api;
use App\Http\Context;
use App\Http\JsonResponse;
use App\Http\Request;
use App\Services;

/** Un « navigateur » de test : sa session, son jeton CSRF, son IP. Passe par Api::dispatch (vraies routes, vrais gardes). */
final class TestClient
{
    public ArraySessionStore $session;
    public ?string $csrf = null;

    public function __construct(
        private readonly Services $services,
        private readonly Config $config,
        public readonly string $ip,
        private readonly string $host = 'example.test',
    ) {
        $this->session = new ArraySessionStore();
    }

    /**
     * @param array<string, mixed>|null $body
     * @param array<string, string|null> $server surcharges de $_SERVER (null retire la clé)
     */
    public function post(string $route, ?array $body = [], array $server = [], bool $withToken = true): JsonResponse
    {
        $base = [
            'REQUEST_METHOD' => 'POST',
            'REMOTE_ADDR' => $this->ip,
            'HTTP_HOST' => $this->host,
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ORIGIN' => 'https://' . $this->host,
            'HTTP_SEC_FETCH_SITE' => 'same-origin',
        ];
        if ($withToken && $this->csrf !== null) {
            $base['HTTP_X_CSRF_TOKEN'] = $this->csrf;
        }
        $json = $body === null ? '' : ($body === [] ? '{}' : json_encode($body, JSON_THROW_ON_ERROR));

        return $this->send('POST', $route, array_filter($server + $base, static fn (?string $v): bool => $v !== null), $json);
    }

    /** @param array<string, string|null> $server */
    public function get(string $route, array $server = []): JsonResponse
    {
        $base = ['REQUEST_METHOD' => 'GET', 'REMOTE_ADDR' => $this->ip, 'HTTP_HOST' => $this->host];

        return $this->send('GET', $route, array_filter($server + $base, static fn (?string $v): bool => $v !== null), '');
    }

    /** @return array<string, mixed> */
    public function data(JsonResponse $r): array
    {
        return $r->body['data'] ?? [];
    }

    /** @param array<string, string> $server */
    private function send(string $method, string $route, array $server, string $body): JsonResponse
    {
        $context = new Context($this->config, new Request($server, [], $body), $this->session, $this->services, $this->services->clock);
        $response = Api::dispatch($method, $route, $this->config, $context);
        $token = $response->body['data']['csrf_token'] ?? null;
        if (is_string($token)) {
            $this->csrf = $token;
        }
        if ($response->status === 200 && ($route === 'compte-deconnexion' || $route === 'compte-suppression')) {
            $this->csrf = null;
        }

        return $response;
    }
}
