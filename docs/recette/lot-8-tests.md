# Rapport de test — Lot 8 « Lot 7 — Légal, sécurité, version finale et recette (v1.0) »

## Résultat
**Tous les tests passent.** Les suites existantes couvrent déjà le lot (pages légales, sécurité, comptes, livraison). Je n'ai donc ajouté aucun test, et il n'y a pas de commit de tests.

## Tests automatiques
- `php tests/run.php` : **157 réussis, 0 échec, 61 ignorés** (durée d'environ 5 s). Les 61 scénarios « MariaDB » sont ignorés parce que l'atelier n'a ni MariaDB ni variables `DB_*`. Les mêmes scénarios « en mémoire » passent, avec le vrai routeur.
- `tests/e2e/apercu.sh` contre http://172.17.0.4:8080 : **« Tous les tests réussis »**.
  - Il vérifie l'accueil et `install.php` (200), l'API état, la route publique `legal`, les 405 et 404.
  - Il vérifie la non-exposition de `config/`, `src/`, `vendor/`, `database/schema.sql`, `docs/`, `tests/`, `composer.json`, `composer.lock`, `.git/config` et `storage/`.
  - Il vérifie les en-têtes de sécurité et le refus (503) de toutes les routes de compte sans session ni jeton.
- `tests/securite/verifier-exposition.sh` contre l'aperçu : les volets 1 à 3 sont conformes (fichiers internes, en-têtes de l'accueil, en-têtes de l'API). Seul le volet 4 relève un écart : `install.php` répond 200 au lieu de 403.
  - Ce n'est pas un échec : le site n'est pas installé sur l'aperçu, et le verrou ne s'applique qu'après l'installation. Le test unitaire du verrou passe.
- Contrôles manuels sur l'aperçu :
  - `config/`, `src/`, `vendor/`, `storage/`, `docs/`, `tests/` et `database/schema.sql` répondent 404.
  - `composer.json`, `.htaccess` et `INSTALLATION.md` répondent 403.
  - Les en-têtes CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP et CORP sont présents sur l'accueil.

## Accessibilité et performance
Mesures de MilForge (navigateur de téléphone, axe-core WCAG 2 A et AA) :

| Page | HTTP | Requêtes | Poids | Chargement | Plus grand affichage | Accessibilité |
|---|---|---|---|---|---|---|
| `/` | 200 | 6 | 275 Ko | 96 ms | 104 ms | aucun problème relevé |
| `/install.php` | 200 | 1 | 11 Ko | 12 ms | 32 ms | aucun problème relevé |

Aucun problème « serious » ou « critical ». Aucune page ne dépasse 1 Mo ni 2 s.

## Ce que je n'ai pas pu tester
- Les 61 scénarios MariaDB, faute de base dans l'atelier.
- Les parcours avec session sur l'aperçu (inscription, connexion, webhooks, messages, export, suppression) : le site n'y est pas installé, donc les routes de compte répondent 503 et non 401. Il reste à rejouer ces essais après installation de l'aperçu.
- Le verrou d'`install.php` (403) sur l'aperçu installé.
- L'affichage réel des pages légales dans un navigateur au-delà des deux pages mesurées. Les tests PHP des pages légales passent.
- La livraison o2switch elle-même et PHP 8.5 chez l'hébergeur. Je n'ai fait que les essais de l'atelier et de l'aperçu.
