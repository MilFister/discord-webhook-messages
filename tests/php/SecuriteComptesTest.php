<?php

/**
 * Durcissement de la sécurité des comptes (lot 5, audit de sécurité) : chaque correction a son test ici.
 * Voir docs/securite.md, § 10.
 */

declare(strict_types=1);

use App\Auth\PasswordHasher;
use App\Repository\UserRepository;
use App\Security\IpHasher;
use App\Security\RateLimiter;
use App\Services;
use Tests\Doubles\FixedClock;
use Tests\Doubles\MemoryAttemptRepository;
use Tests\Doubles\MemoryStore;
use Tests\Doubles\MemoryUserRepository;
use Tests\Doubles\TestClient;
use Tests\Doubles\TestEnv;

/**
 * Dépôt d'utilisateurs espion : compte les appels et peut lancer une requête « simultanée » au milieu
 * d'une autre (juste avant la vérification du mot de passe, ou juste avant la création du compte).
 */
final class EspionUtilisateurs implements UserRepository
{
    public int $findByKey = 0;
    public int $create = 0;
    /** @var (\Closure(): void)|null */
    public ?\Closure $pendantFindByKey = null;
    /** @var (\Closure(): void)|null */
    public ?\Closure $pendantCreate = null;

    public function __construct(private readonly UserRepository $inner)
    {
    }

    public function create(string $username, string $usernameKey, string $passwordHash, string $theme, \DateTimeImmutable $now): ?int
    {
        $this->create++;
        if ($this->pendantCreate !== null) {
            ($this->pendantCreate)();
        }

        return $this->inner->create($username, $usernameKey, $passwordHash, $theme, $now);
    }

    public function findByKey(string $usernameKey): ?array
    {
        $this->findByKey++;
        if ($this->pendantFindByKey !== null) {
            ($this->pendantFindByKey)();
        }

        return $this->inner->findByKey($usernameKey);
    }

    public function findById(int $id): ?array
    {
        return $this->inner->findById($id);
    }

    public function changePassword(int $id, string $passwordHash, \DateTimeImmutable $now): int
    {
        return $this->inner->changePassword($id, $passwordHash, $now);
    }

    public function rehash(int $id, string $passwordHash): void
    {
        $this->inner->rehash($id, $passwordHash);
    }

    public function setTheme(int $id, string $theme, \DateTimeImmutable $now): void
    {
        $this->inner->setTheme($id, $theme, $now);
    }

    public function touchLastSeen(int $id, \DateTimeImmutable $now): void
    {
        $this->inner->touchLastSeen($id, $now);
    }

    public function delete(int $id): bool
    {
        return $this->inner->delete($id);
    }
}

/** Environnement en mémoire dont le dépôt d'utilisateurs est espionné. @return array{TestEnv, EspionUtilisateurs} */
function envEspionne(): array
{
    $e = TestEnv::memory();
    $s = $e->services;
    $espion = new EspionUtilisateurs($s->users);
    $e->services = new Services($espion, $s->attempts, $s->webhooks, $s->messages, $s->clock, $s->cipher, $s->hasher, $s->transaction());

    return [$e, $espion];
}

$PW = TestEnv::PASSWORD;

return [
    'limites : une réservation au-delà de 5 essais est refusée, même sans contrôle préalable' => function (): void {
        $store = new MemoryStore();
        $limiter = new RateLimiter(new MemoryAttemptRepository($store), new FixedClock(), new IpHasher());
        // Six requêtes simultanées : toutes ont passé loginBlockedUntil() avant qu'aucune ne soit notée.
        for ($i = 1; $i <= 6; $i++) {
            assertSame(null, $limiter->loginBlockedUntil('cible', '10.0.0.' . $i));
        }
        for ($i = 1; $i <= 5; $i++) {
            assertSame(null, $limiter->reserveLogin('cible', '10.0.0.' . $i), 'réservation ' . $i);
        }
        assertTrue($limiter->reserveLogin('cible', '10.0.0.6') !== null, 'la 6e réservation dépasse la limite');
        // Même chose par IP, en changeant d'identifiant à chaque essai.
        for ($i = 1; $i <= 5; $i++) {
            assertSame(null, $limiter->reserveLogin('autre-' . $i, '10.9.9.9'));
        }
        assertTrue($limiter->reserveLogin('autre-6', '10.9.9.9') !== null, 'la 6e réservation de la même IP dépasse la limite');
        // Inscriptions : 5 par IP, la 6e réservation est refusée.
        for ($i = 1; $i <= 5; $i++) {
            assertSame(null, $limiter->reserveSignup('10.1.1.1'));
        }
        assertTrue($limiter->reserveSignup('10.1.1.1') !== null);
    },
    'connexion : des requêtes simultanées ne vérifient jamais plus de 5 mots de passe par quart d\'heure' => function () use ($PW): void {
        [$e, $espion] = envEspionne();
        $name = $e->username();
        $e->account($name);
        $attaquant = $e->client();
        $login = static fn (TestClient $c, string $pw) => $c->post('compte-connexion', ['username' => strtoupper($name), 'password' => $pw]);
        for ($i = 1; $i <= 4; $i++) {
            assertSame(401, $login($attaquant, 'faux ' . $i)->status);
        }
        $avant = $espion->findByKey;
        // Rafale : chaque requête en lance une autre (d'une autre IP) juste avant de vérifier son mot de passe,
        // comme dix requêtes parallèles qui passent toutes le contrôle de limite avant qu'aucune ne soit notée.
        $statuts = [];
        $profondeur = 0;
        $espion->pendantFindByKey = function () use (&$profondeur, &$statuts, $e, $login): void {
            if ($profondeur >= 10) {
                return;
            }
            $profondeur++;
            $statuts[] = $login($e->client(), 'faux parallèle ' . $profondeur)->status;
        };
        $dernier = $login($attaquant, 'faux 5');
        $espion->pendantFindByKey = null;
        assertSame(1, $espion->findByKey - $avant, 'une seule vérification de plus (la 5e) : les requêtes parallèles sont refusées avant');
        assertSame([429], array_values(array_unique($statuts)), 'toutes les requêtes parallèles répondent 429');
        assertSame(429, $dernier->status, 'le 5e échec répond 429');
        assertSame(429, $login($e->client(), $PW)->status, 'même le bon mot de passe attend la fin du blocage');
    },
    'mot de passe actuel : la réservation est effacée par un succès, comme une connexion' => function () use ($PW): void {
        $e = TestEnv::memory();
        $c = $e->account();
        for ($i = 1; $i <= 3; $i++) {
            assertSame(401, $c->post('compte-mot-de-passe', ['current_password' => 'faux ' . $i, 'new_password' => 'nouveau mot de passe'])->status);
        }
        assertSame(3, count($e->store->login));
        assertSame(200, $c->post('compte-mot-de-passe', ['current_password' => $PW, 'new_password' => 'nouveau mot de passe'])->status);
        assertSame(0, count($e->store->login), 'plus aucun échec ni réservation après le succès');
    },
    'inscription : des requêtes simultanées ne créent jamais plus de 5 comptes par IP en 24 h' => function () use ($PW): void {
        [$e, $espion] = envEspionne();
        $c = $e->client();
        $inscrire = static fn (string $nom) => $c->post('compte-inscription', ['username' => $nom, 'password' => $PW, 'accept_terms' => true, 'honeypot' => '']);
        for ($i = 1; $i <= 4; $i++) {
            assertSame(201, $inscrire($e->username())->status);
        }
        // Chaque inscription en lance une autre (même IP) juste avant de créer son compte.
        $statuts = [];
        $profondeur = 0;
        $espion->pendantCreate = function () use (&$profondeur, &$statuts, $e, $inscrire): void {
            if ($profondeur >= 10) {
                return;
            }
            $profondeur++;
            $statuts[] = $inscrire($e->username())->status;
        };
        $r = $inscrire($e->username());
        $espion->pendantCreate = null;
        assertSame(201, $r->status, 'la 5e inscription passe');
        assertSame([429], array_values(array_unique($statuts)), 'les inscriptions parallèles en trop répondent 429');
        assertSame(5, count($e->store->users), '5 comptes au plus pour cette IP');
    },
    'inscription : un identifiant déjà pris est refusé sans calcul de hachage et sans être compté' => function () use ($PW): void {
        [$e, $espion] = envEspionne();
        $name = $e->username();
        $e->account($name);
        $avant = $espion->create;
        $c = $e->client();
        for ($i = 0; $i < 8; $i++) {
            $r = $c->post('compte-inscription', ['username' => strtoupper($name), 'password' => $PW, 'accept_terms' => true, 'honeypot' => '']);
            assertSame(409, $r->status);
            assertSame('username_taken', $r->body['error']['code']);
        }
        assertSame($avant, $espion->create, 'aucune création tentée, donc aucun hachage calculé');
        assertSame(201, $c->post('compte-inscription', ['username' => $e->username(), 'password' => $PW, 'accept_terms' => true, 'honeypot' => ''])->status, 'les refus n\'ont pas été comptés');
    },
    'hachage : le hash factice (identifiant inconnu) suit l\'algorithme du serveur, Argon2id ou bcrypt' => function (): void {
        $argon = new PasswordHasher();
        $bcrypt = new PasswordHasher(65536, 4, true);
        assertSame('argon2id', password_get_info($argon->dummyHash())['algoName']);
        assertSame(['memory_cost' => 65536, 'time_cost' => 4, 'threads' => 1], password_get_info($argon->dummyHash())['options'], 'mêmes paramètres que les vrais comptes');
        assertSame(false, $argon->needsRehash($argon->dummyHash()));
        assertSame('bcrypt', password_get_info($bcrypt->dummyHash())['algoName']);
        assertSame(false, $bcrypt->needsRehash($bcrypt->dummyHash()), 'même coût que les vrais comptes bcrypt');
        // Le hash factice demande vraiment le calcul : un vrai compte bcrypt et un identifiant inconnu coûtent pareil.
        $vrai = $bcrypt->hash('un mot de passe solide');
        $t = hrtime(true);
        $bcrypt->verify('mauvais mot de passe', $vrai);
        $dureeVrai = hrtime(true) - $t;
        $t = hrtime(true);
        $bcrypt->verifyDummy('mauvais mot de passe');
        $dureeFactice = hrtime(true) - $t;
        assertTrue($dureeFactice > $dureeVrai / 4, 'durées comparables (factice ' . intdiv($dureeFactice, 1000000) . ' ms, vrai ' . intdiv($dureeVrai, 1000000) . ' ms)');
    },
    'conservation : les IP hachées sont effacées après 24 h (connexion) et 48 h (inscription), même sans nouvel essai' => function () use ($PW): void {
        $e = TestEnv::memory();
        $c = $e->client();
        $c->post('compte-connexion', ['username' => $e->username(), 'password' => 'faux']);
        $c->post('compte-inscription', ['username' => $e->username(), 'password' => $PW, 'accept_terms' => true, 'honeypot' => '']);
        assertSame(1, count($e->store->login));
        assertSame(1, count($e->store->signup));
        $e->clock->advance(86400 + 60);
        $e->client()->get('moi'); // simple visite d'un autre visiteur, anonyme : aucune écriture de limite
        assertSame(0, count($e->store->login), 'échec de connexion effacé après 24 h');
        assertSame(1, count($e->store->signup), 'inscription gardée jusqu\'à 48 h');
        $e->clock->advance(86400);
        $e->client()->get('moi');
        assertSame(0, count($e->store->signup), 'inscription effacée après 48 h');
    },
];
