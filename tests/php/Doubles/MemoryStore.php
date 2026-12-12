<?php

declare(strict_types=1);

namespace Tests\Doubles;

/** Tables en mémoire partagées par les dépôts de test (la cascade se fait ici, comme ON DELETE CASCADE). */
final class MemoryStore
{
    /** @var array<int, array<string, mixed>> */
    public array $users = [];
    /** @var list<array<string, mixed>> */
    public array $webhooks = [];
    /** @var list<array<string, mixed>> */
    public array $messages = [];
    /** @var list<array<string, mixed>> */
    public array $tracked = [];
    /** @var list<array{key: string, ip: string, at: \DateTimeImmutable}> */
    public array $login = [];
    /** @var list<array{ip: string, at: \DateTimeImmutable}> */
    public array $signup = [];
    /** @var array<string, string> */
    public array $settings = [];
    public int $nextId = 1;
}
