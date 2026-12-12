<?php

declare(strict_types=1);

namespace Tests\Doubles;

use App\Auth\SessionStore;

/** Session en mémoire pour les tests : un « navigateur » = une instance. */
final class ArraySessionStore implements SessionStore
{
    /** @var array<string, mixed> */
    private array $data = [];
    public int $regenerations = 0;
    public bool $destroyed = false;

    public function resume(): bool
    {
        return isset($this->data['uid']);
    }

    public function create(): void
    {
        $this->destroyed = false;
    }

    public function get(string $key): mixed
    {
        return $this->data[$key] ?? null;
    }

    public function set(string $key, mixed $value): void
    {
        $this->data[$key] = $value;
    }

    public function regenerate(): void
    {
        $this->regenerations++;
    }

    public function destroy(): void
    {
        $this->data = [];
        $this->destroyed = true;
    }

    public function close(): void
    {
    }

    public function refreshCookie(): void
    {
    }
}
