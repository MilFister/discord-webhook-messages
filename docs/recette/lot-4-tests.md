# Rapport de tests — Lot 4 (« Lot 3 — Embeds complets et aperçu fidèle », v0.3)

## Résultats
| Contrôle | Résultat |
|---|---|
| `composer test` (PHP 8.5.4) | ✓ 31 réussis, 0 échec, 2 ignorés (DB_* absentes dans l'atelier) |
| `composer lint` | ✓ aucune erreur |
| `npm test` (frontend, vitest) | ✓ 375 tests, 18 fichiers (embeds, éditeur d'embeds, aperçu fidèle, styles, intégration v0.3) |
| `npm run build` | ✓ OK, `public/` identique à ce qui est commité |
| `tests/e2e/apercu.sh` sur l'aperçu | ✓ tous les contrôles réussis (accueil, API 200/404/405, dossiers internes non exposés, en-têtes) |
| `tests/securite/verifier-exposition.sh` | 1 point : `install.php` répond 200 car le site n'est pas installé sur l'aperçu (attendu) |
| `tests/maquettes/*.mjs` | ✓ charte, cohérence et contrastes conformes |

## Accessibilité et performance
- `/` : HTTP 200, 5 requêtes, 175 Ko, chargement 79 ms, plus grand affichage 84 ms ; accessibilité : aucun problème relevé.
- `/install.php` : HTTP 200, 1 requête, 11 Ko, chargement 13 ms, plus grand affichage 32 ms ; accessibilité : aucun problème relevé.
- Aucune page au-dessus de 1 Mo ni de 2 s (mesures locales, sans réseau).

## Ce que je n'ai pas pu tester
- Rejeu du schéma sur une vraie base (2 tests ignorés : pas de DB_* dans l'atelier).
- Rendu visuel de l'aperçu fidèle face à Discord et envoi réel vers un webhook : pas de navigateur ni de webhook dans l'atelier.
- Le verrouillage d'`install.php` (403) après installation ne peut pas être joué sur l'aperçu non installé ; il est couvert par `SecuriteTest`.

Commit : `0892f7c` (`docs/recette/lot-4-tests.md`).
