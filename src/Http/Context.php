<?php

declare(strict_types=1);

namespace App\Http;

use App\Auth\Authenticator;
use App\Auth\PhpSessionStore;
use App\Auth\SessionStore;
use App\Clock;
use App\Config;
use App\Database;
use App\DatabaseException;
use App\Installation;
use App\Security\AppKey;
use App\SchemaMigrator;
use App\Services;
use App\SystemClock;

/** Ce qu'un contrôleur reçoit : requête, configuration, session, services, utilisateur (§ 17.9.2). */
final class Context
{
    private ?Authenticator $authenticator = null;
    /** @var array<string, mixed>|null */
    private ?array $user = null;
    private ?ApiError $unavailable = null;

    public function __construct(
        public readonly Config $config,
        public readonly Request $request,
        private ?SessionStore $session = null,
        private ?Services $services = null,
        private ?Clock $clock = null,
    ) {
    }

    public static function fromGlobals(Config $config): self
    {
        return new self($config, Request::fromGlobals());
    }

    public function clock(): Clock
    {
        return $this->clock ??= $this->services?->clock ?? new SystemClock();
    }

    public function session(): SessionStore
    {
        return $this->session ??= new PhpSessionStore($this->config, $this->request->server());
    }

    /** @throws ApiError 503 si le site n'est pas installé ou si la base est injoignable */
    public function services(): Services
    {
        return $this->services ??= $this->buildServices();
    }

    public function authenticator(): Authenticator
    {
        $services = $this->services();

        return $this->authenticator ??= new Authenticator(
            $services->users,
            $services->attempts,
            $services->limiter(),
            $services->hasher,
            $this->session(),
            $services->clock,
            $services->transaction(),
        );
    }

    /** @return array<string, mixed> utilisateur connecté, posé par le garde USER */
    public function user(): array
    {
        return $this->user ?? throw new \LogicException('Aucun utilisateur : route sans garde USER.');
    }

    /** @param array<string, mixed> $user */
    public function setUser(array $user): void
    {
        $this->user = $user;
    }

    public function setUnavailable(ApiError $error): void
    {
        $this->unavailable = $error;
    }

    /** Raison pour laquelle les comptes sont indisponibles (garde DATABASE_SOFT), ou null. */
    public function unavailable(): ?ApiError
    {
        return $this->unavailable;
    }

    private function buildServices(): Services
    {
        $retry = ['Retry-After' => '30'];
        $database = new Database($this->config);
        $locked = is_file($this->config->lockFile());
        if (!$database->isConfigured()) {
            throw ApiError::of($locked ? 'database_unavailable' : 'not_installed', [], $retry);
        }
        try {
            $pdo = $database->pdo();
            if (!(new Installation($this->config))->isInstalled($pdo)) {
                throw ApiError::of('not_installed', [], $retry);
            }
            SchemaMigrator::ensureUpToDate($pdo);
        } catch (DatabaseException|\PDOException) {
            throw ApiError::of('database_unavailable', [], $retry); // aucun détail : il pourrait citer un identifiant
        }

        $appKey = new AppKey($this->config->root(), $this->config->appKey());
        try {
            $appKey->ensure($pdo);
        } catch (\PDOException) {
            error_log('Empreinte de la clé de chiffrement : base injoignable ou en erreur.'); // les comptes restent servis
        }

        return Services::fromPdo($pdo, $this->config, $this->clock, null, $appKey);
    }
}
