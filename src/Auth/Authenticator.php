<?php

declare(strict_types=1);

namespace App\Auth;

use App\Clock;
use App\Http\ApiError;
use App\Repository\AttemptRepository;
use App\Repository\UserRepository;
use App\Security\Csrf;
use App\Security\RateLimiter;

/**
 * Inscription, connexion, session courante, mot de passe, thème, suppression (§ 17.2, 17.4, 17.5).
 * Ne journalise jamais de mot de passe, de jeton ni de lien : seuls des codes d'erreur sortent.
 */
final class Authenticator
{
    private const IDLE_LIMIT = 2592000;    // 30 jours sans activité
    private const ABSOLUTE_LIMIT = 7776000; // 90 jours depuis la connexion
    private const REFRESH_EVERY = 86400;    // cookie et « vu le » : au plus une fois par 24 h
    private const THEMES = ['auto', 'light', 'dark'];

    public function __construct(
        private readonly UserRepository $users,
        private readonly AttemptRepository $attempts,
        private readonly RateLimiter $limiter,
        private readonly PasswordHasher $hasher,
        private readonly SessionStore $session,
        private readonly Clock $clock,
        private readonly \Closure $transaction,
    ) {
    }

    /**
     * @param array<string, mixed> $input corps JSON
     * @return array<string, mixed> utilisateur
     */
    public function register(array $input, string $ip): array
    {
        $blocked = $this->limiter->signupBlockedUntil($ip);
        if ($blocked !== null) {
            throw $this->blocked('too_many_registrations', $blocked);
        }
        $honeypot = $input['honeypot'] ?? '';
        if (!is_string($honeypot) || $honeypot !== '') {
            $this->limiter->recordSignup($ip); // un robot piégé compte dans la limite
            throw ApiError::of('registration_refused');
        }
        $username = $input['username'] ?? null;
        if (!UsernamePolicy::isValid($username)) {
            throw ApiError::of('invalid_username', ['field' => 'username']);
        }
        \assert(is_string($username));
        $password = $input['password'] ?? null;
        $code = PasswordPolicy::check($password, $username);
        if ($code !== null) {
            throw ApiError::of($code, ['field' => 'password']);
        }
        \assert(is_string($password));
        if (($input['accept_terms'] ?? null) !== true) {
            throw ApiError::of('terms_not_accepted', ['field' => 'accept_terms']);
        }
        $theme = $input['theme'] ?? 'auto';
        if (!is_string($theme) || !in_array($theme, self::THEMES, true)) {
            throw ApiError::of('invalid_theme', ['field' => 'theme']);
        }

        $key = UsernamePolicy::key($username);
        // Identifiant pris : refus immédiat, sans calcul de hachage (sinon chaque essai coûterait 64 Mio
        // d'Argon2id au serveur, sans limite). La réponse dit déjà que l'identifiant existe : rien de plus à cacher.
        if ($this->users->findByKey($key) !== null) {
            throw ApiError::of('username_taken', ['field' => 'username']);
        }
        // L'inscription est notée AVANT la création : des requêtes simultanées ne dépassent pas 5 comptes par IP.
        $blocked = $this->limiter->reserveSignup($ip);
        if ($blocked !== null) {
            throw $this->blocked('too_many_registrations', $blocked);
        }

        $now = $this->clock->now();
        $id = $this->users->create($username, $key, $this->hasher->hash($password), $theme, $now);
        if ($id === null) {
            throw ApiError::of('username_taken', ['field' => 'username']); // course rare : la réservation reste comptée
        }

        return $this->openSession($this->requireUser($id));
    }

    /**
     * @param array<string, mixed> $input
     * @return array<string, mixed> utilisateur
     */
    public function login(array $input, string $ip): array
    {
        $username = $input['username'] ?? null;
        $password = $input['password'] ?? null;
        if (!is_string($password)) {
            throw ApiError::of('invalid_json');
        }
        if (!UsernamePolicy::isValid($username)) {
            throw ApiError::of('invalid_username', ['field' => 'username']);
        }
        \assert(is_string($username));
        $key = UsernamePolicy::key($username);

        $blocked = $this->limiter->loginBlockedUntil($key, $ip);
        if ($blocked !== null) {
            throw $this->blocked('too_many_attempts', $blocked); // sans vérifier le mot de passe
        }
        // L'essai est noté AVANT la vérification : des requêtes simultanées ne dépassent pas 5 essais.
        $blocked = $this->limiter->reserveLogin($key, $ip);
        if ($blocked !== null) {
            throw $this->blocked('too_many_attempts', $blocked);
        }

        $user = $this->users->findByKey($key);
        $ok = false;
        if (strlen($password) <= 1024) { // au-delà : faux sans calcul (pas de coût imposé par un corps géant)
            $ok = $user !== null ? $this->hasher->verify($password, $user['password_hash']) : $this->hasher->verifyDummy($password);
        }
        if (!$ok || $user === null) {
            // L'échec est déjà noté par la réservation.
            $blocked = $this->limiter->loginBlockedUntil($key, $ip);
            if ($blocked !== null) {
                throw $this->blocked('too_many_attempts', $blocked); // le 5e échec répond directement 429
            }
            $left = $this->limiter->loginRemaining($key, $ip);
            throw ApiError::of(
                'invalid_credentials',
                ['remaining_attempts' => $left],
                [],
                ApiError::of('invalid_credentials')->getMessage() . ' Il vous reste ' . $left . ($left > 1 ? ' essais.' : ' essai.'),
            );
        }

        $this->limiter->clearLogin($key);
        if ($this->hasher->needsRehash($user['password_hash'])) {
            $this->users->rehash($user['id'], $this->hasher->hash($password));
        }
        $this->users->touchLastSeen($user['id'], $this->clock->now());

        return $this->openSession($this->requireUser($user['id']));
    }

    public function logout(): void
    {
        $this->session->resume();
        $this->session->destroy();
    }

    /** true si une session existe (même finie) : sert au garde de la déconnexion. */
    public function hasSession(): bool
    {
        return $this->session->resume();
    }

    /**
     * Utilisateur de la session courante, ou null s'il n'y en a pas.
     *
     * @return array<string, mixed>|null
     * @throws ApiError 401 « session finie » si elle existait mais n'est plus valable
     */
    public function currentUser(): ?array
    {
        if (!$this->session->resume()) {
            return null;
        }
        $now = $this->clock->now()->getTimestamp();
        $uid = $this->session->get('uid');
        $user = is_int($uid) ? $this->users->findById($uid) : null;
        $expired = (int) $this->session->get('seen') + self::IDLE_LIMIT < $now
            || (int) $this->session->get('started') + self::ABSOLUTE_LIMIT < $now;
        if ($user === null || $expired || $user['auth_version'] !== $this->session->get('av')) {
            $this->session->destroy();
            throw ApiError::of('session_ended');
        }
        if ($now - (int) $this->session->get('cookie_at') >= self::REFRESH_EVERY) {
            $this->session->set('cookie_at', $now);
            $this->session->set('seen', $now);
            $this->session->refreshCookie();
        }
        if ($now - self::timestamp($user['last_seen_at']) >= self::REFRESH_EVERY) {
            $this->users->touchLastSeen($user['id'], $this->clock->now());
        }

        return $user;
    }

    public function csrfToken(): string
    {
        $token = $this->session->get('csrf');

        return is_string($token) ? $token : '';
    }

    public function csrfValid(?string $given): bool
    {
        return Csrf::tokenValid($this->session->get('csrf'), $given);
    }

    /**
     * Change le mot de passe : l'ancien est exigé, les autres sessions tombent (auth_version), celle-ci est régénérée.
     *
     * @param array<string, mixed> $user
     * @param array<string, mixed> $input
     */
    public function changePassword(array $user, array $input, string $ip): void
    {
        $current = $input['current_password'] ?? null;
        $new = $input['new_password'] ?? null;
        if (!is_string($current)) {
            throw ApiError::of('invalid_json');
        }
        $code = PasswordPolicy::check($new, $user['username']);
        if ($code !== null) {
            throw ApiError::of($code, ['field' => 'new_password']);
        }
        \assert(is_string($new));
        $this->checkCurrentPassword($user, $current, $ip);

        $version = $this->users->changePassword($user['id'], $this->hasher->hash($new), $this->clock->now());
        $this->limiter->clearLogin($user['username_key']);
        $this->session->regenerate();
        $this->session->set('av', $version);
        $this->session->set('csrf', Csrf::newToken());
    }

    /** @param array<string, mixed> $user */
    public function setTheme(array $user, mixed $theme): string
    {
        if (!is_string($theme) || !in_array($theme, self::THEMES, true)) {
            throw ApiError::of('invalid_theme', ['field' => 'theme']);
        }
        $this->users->setTheme($user['id'], $theme, $this->clock->now());

        return $theme;
    }

    /**
     * Supprime le compte et toutes ses données (cascade en base), puis détruit la session.
     *
     * @param array<string, mixed> $user
     * @param array<string, mixed> $input
     */
    public function deleteAccount(array $user, array $input, string $ip): void
    {
        $password = $input['password'] ?? null;
        if (!is_string($password)) {
            throw ApiError::of('invalid_json');
        }
        if (($input['confirm'] ?? null) !== true) {
            throw ApiError::of('confirmation_required', ['field' => 'confirm']);
        }
        $this->checkCurrentPassword($user, $password, $ip);

        ($this->transaction)(function () use ($user): void {
            $this->users->delete($user['id']); // la cascade efface webhooks, messages…
            $this->attempts->deleteLoginFor($user['username_key']);
        });
        $this->session->destroy();
    }

    /** Mauvais mot de passe : compté comme un échec de connexion (§ 17.5). @param array<string, mixed> $user */
    private function checkCurrentPassword(array $user, string $password, string $ip): void
    {
        $key = $user['username_key'];
        $blocked = $this->limiter->loginBlockedUntil($key, $ip);
        if ($blocked !== null) {
            throw $this->blocked('too_many_attempts', $blocked);
        }
        $blocked = $this->limiter->reserveLogin($key, $ip); // noté avant la vérification, comme la connexion
        if ($blocked !== null) {
            throw $this->blocked('too_many_attempts', $blocked);
        }
        if (strlen($password) <= 1024 && $this->hasher->verify($password, $user['password_hash'])) {
            $this->limiter->clearLogin($key); // le titulaire a prouvé son mot de passe : comme une connexion réussie
            return;
        }
        $blocked = $this->limiter->loginBlockedUntil($key, $ip);
        throw $blocked !== null ? $this->blocked('too_many_attempts', $blocked) : ApiError::of('wrong_password', ['field' => 'current_password']);
    }

    /**
     * @param array<string, mixed> $user
     * @return array<string, mixed>
     */
    private function openSession(array $user): array
    {
        $now = $this->clock->now()->getTimestamp();
        $this->session->create();
        $this->session->regenerate();
        $this->session->set('uid', $user['id']);
        $this->session->set('av', $user['auth_version']);
        $this->session->set('csrf', Csrf::newToken());
        $this->session->set('started', $now);
        $this->session->set('seen', $now);
        $this->session->set('cookie_at', $now);
        $this->session->refreshCookie();

        return $user;
    }

    /** @return array<string, mixed> */
    private function requireUser(int $id): array
    {
        $user = $this->users->findById($id);
        if ($user === null) {
            throw new \RuntimeException('Compte introuvable après création.');
        }

        return $user;
    }

    private function blocked(string $code, \DateTimeImmutable $until): ApiError
    {
        $seconds = max(1, $until->getTimestamp() - $this->clock->now()->getTimestamp());
        $minutes = (int) ceil($seconds / 60);
        $message = ApiError::of($code)->getMessage();
        if ($code === 'too_many_attempts') {
            $message .= $minutes <= 1 ? ' Réessayez dans 1 minute.' : ' Réessayez dans ' . $minutes . ' minutes.';
        }

        return ApiError::of(
            $code,
            ['retry_at' => $until->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d\TH:i:s\Z')],
            ['Retry-After' => (string) $seconds],
            $message,
        );
    }

    private static function timestamp(string $date): int
    {
        return (new \DateTimeImmutable($date, new \DateTimeZone('UTC')))->getTimestamp();
    }
}
