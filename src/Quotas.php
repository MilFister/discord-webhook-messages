<?php

declare(strict_types=1);

namespace App;

/** Limites du lot 5 (docs/architecture.md, § 17.7). */
final class Quotas
{
    public const WEBHOOKS = 50;
    public const MESSAGES = 200;
    public const MESSAGE_BYTES = 65536;
    public const NAME_CHARS = 80;
}
