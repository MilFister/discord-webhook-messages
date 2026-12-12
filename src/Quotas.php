<?php

declare(strict_types=1);

namespace App;

/** Limites (docs/architecture.md, § 17.7 et § 18.3.6). */
final class Quotas
{
    public const WEBHOOKS = 50;
    public const MESSAGES = 200;
    public const TRACKED_MESSAGES = 100;
    public const MESSAGE_BYTES = 65536;
    public const NAME_CHARS = 80;
}
