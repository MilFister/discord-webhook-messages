<?php

declare(strict_types=1);

namespace App\Http;

/** Réponse JSON : { "ok": true, "data": … } ou { "ok": false, "error": { code, message } }. */
final class JsonResponse
{
    /**
     * @param array<string, mixed> $body
     * @param array<string, string> $headers
     */
    public function __construct(
        public readonly int $status,
        public readonly array $body,
        public readonly array $headers = [],
        public readonly ?string $raw = null,
    ) {
    }

    /** @param array<string, mixed> $data */
    public static function ok(array $data, int $status = 200): self
    {
        return new self($status, ['ok' => true, 'data' => $data]);
    }

    /**
     * @param array<string, string> $headers
     * @param array<string, mixed> $extra champs ajoutés à « error » (field, remaining_attempts, retry_at…)
     */
    public static function error(int $status, string $code, string $message, array $headers = [], array $extra = []): self
    {
        return new self($status, ['ok' => false, 'error' => ['code' => $code, 'message' => $message] + $extra], $headers);
    }

    /** Fichier à télécharger (export) : le corps est envoyé tel quel, sans enveloppe. */
    public static function download(string $json, string $filename): self
    {
        return new self(200, [], [
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
        ], $json);
    }

    public function withHeader(string $name, string $value): self
    {
        return new self($this->status, $this->body, [$name => $value] + $this->headers, $this->raw);
    }

    public function json(): string
    {
        if ($this->raw !== null) {
            return $this->raw;
        }

        return (string) json_encode($this->body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    }

    public function send(bool $withBody = true): void
    {
        http_response_code($this->status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        foreach ($this->headers as $name => $value) {
            header($name . ': ' . $value);
        }
        if ($withBody) {
            echo $this->json();
        }
    }
}
