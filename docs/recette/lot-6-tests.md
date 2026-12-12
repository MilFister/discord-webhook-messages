# Rapport de test — Lot 6 « Lot 5 — Comptes, webhooks et messages enregistrés (v0.5) »

## Résultat global
Tous les tests exécutés passent. Aucun échec à corriger. Aucun test n'a été ajouté : la couverture existante (tests/php, tests/e2e, tests/securite) couvre les critères du lot, et mon arbre de travail est resté propre (aucun commit de tests à faire).

## Tests automatiques PHP (`php tests/run.php`, PHP 8.5.4)
- **131 réussis, 0 échec, 41 ignorés.**
- Les 41 ignorés sont les scénarios « MariaDB » (variables `DB_*` absentes de l'atelier, qui n'a pas de MariaDB). Leurs équivalents « mémoire » (vrai routeur, doubles en mémoire) passent tous.
- Couverts : comptes, sécurité des comptes, chiffrement des liens de webhook (aller-retour, nonce distinct, aucune fuite du lien dans la ligne stockée ni dans les journaux), validation des liens et des noms, messages (création, modification, duplication, quota de 200, limite de 64 Ko), isolation entre comptes (404), export, migrateur de schéma, configuration.

## Bout en bout sur l'aperçu (http://172.17.0.4:8080/)
- `tests/e2e/apercu.sh` : **tous les tests réussis** (accueil, installeur, API d'état, fichiers internes non exposés, en-têtes de sécurité, no-store, pas de cookie ni de CORS pour un anonyme, refus 401/503 sans session, 403 pour les POST venant d'un autre site, 415 pour le text/plain).
- `tests/securite/verifier-exposition.sh` : 1 point non conforme, **attendu** : `install.php` répond 200 car le site n'est pas installé (le script attend 403 une fois installé). Ce n'est pas une régression.

## Accessibilité et performance
Mesures de MilForge (navigateur de téléphone, axe-core WCAG 2 A et AA, 2 pages) :
- `/` : HTTP 200, 6 requêtes, 241 Ko, chargement 88 ms, plus grand affichage 100 ms ; accessibilité : aucun problème relevé.
- `/install.php` : HTTP 200, 1 requête, 11 Ko, chargement 11 ms, plus grand affichage 32 ms ; accessibilité : aucun problème relevé.

Aucune page ne dépasse 1 Mo ni 2 s. Aucun problème « serious » ou « critical ».

## Ce que je n'ai pas pu tester
- **L'aperçu n'est pas installé** (`/api/index.php?route=etat` : `installed:false`, `webhook_encryption:"missing"` ; les routes de compte répondent 503). Je n'ai donc pas observé en réel : inscription, connexion, session et jeton CSRF, ajout, lien et suppression d'un webhook, CRUD des messages, export et suppression de compte, 401 avec une vraie base. Je n'ai pas lancé l'installeur, pour ne pas créer d'état sur l'aperçu.
- Les 41 scénarios MariaDB : à rejouer là où `DB_*` est défini (`php tests/run.php` sur l'aperçu).
- Rien n'a été vérifié dans un vrai navigateur (interface compilée dans public/, 683 tests d'interface annoncés par le lot, non rejoués ici).
- À rejouer une fois le site installé et la clé de chiffrement des webhooks configurée : `tests/e2e/apercu.sh` et `tests/securite/verifier-exposition.sh` (attendu : 401 au lieu de 503, 403 sur install.php).
