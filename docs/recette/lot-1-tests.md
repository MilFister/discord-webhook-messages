# Rapport de test — Lot 1 « Lot 0 — Tests navigateur, socle et install.php (v0.1) »

## Résultats
- `php tests/run.php` : **31 réussis, 0 échec, 2 ignorés**. Les deux ignorés sont les tests de rejeu du schéma sur une vraie base, car l'atelier n'a pas de variables `DB_*`.
- Nouveau test de bout en bout : `tests/e2e/apercu.sh`, en lecture seule, contre http://172.17.0.4:8080. **22 vérifications, toutes réussies** :
  - accueil et `install.php` répondent 200, et l'étape 1 sur 6 s'affiche ;
  - `/api/index.php/etat` répond 200 en JSON, sans version de PHP exposée, avec `base: ok` ;
  - une route inconnue renvoie 404, et un POST sur `etat` est refusé (405) ;
  - `config/`, `src/`, `vendor/`, `database/schema.sql`, `docs/`, `tests/`, `composer.*`, `.git/` et `storage/` répondent 403 ou 404 ;
  - les en-têtes X-Frame-Options, CSP, nosniff et Referrer-Policy sont présents.
- `tests/securite/verifier-exposition.sh` : un seul point non conforme, `install.php` répond 200 au lieu de 403. C'est normal, car l'aperçu n'est pas installé. Ce n'est donc pas un échec.
- Commit : `b6e4a99` (test).

## Accessibilité et performance
Mesures de MilForge (navigateur de téléphone, axe-core WCAG 2 A et AA) :

| Page | HTTP | Requêtes | Poids | Chargement | Plus grand affichage | Accessibilité |
|---|---|---|---|---|---|---|
| `/` | 200 | 5 | 74 Ko | 35 ms | 60 ms | aucun problème relevé |
| `/install.php` | 200 | 1 | 11 Ko | 21 ms | 44 ms | aucun problème relevé |

Aucune page ne dépasse 1 Mo ni 2 s.

## Non testé
- Les tests de base de données (rejeu du schéma, mise à jour automatique) n'ont pas tourné, faute de `DB_*` dans l'atelier.
- Le parcours complet de l'installeur (étapes 2 à 6) n'a pas été joué sur l'aperçu, pour ne pas modifier sa base ni poser le verrou.
- L'envoi réel vers un webhook Discord n'a pas été testé : il demande un webhook réel et un navigateur, et la page `tests/navigateur/discord-webhook.html` est manuelle.
- Je n'ai pas essayé PHP 8.5 sur o2switch. L'aperçu fait foi et fonctionne.
