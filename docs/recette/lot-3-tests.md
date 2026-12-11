# Rapport de tests — Lot 3 (v0.2)

## Résultats
| Contrôle | Résultat |
|---|---|
| `php tests/run.php` (PHP 8.5.4) | ✓ 31 réussis, 0 échec, 2 ignorés (DB_* absentes dans l'atelier) |
| `composer run lint` | ✓ aucune erreur |
| `npx vitest run` (frontend) | ✓ 185 tests, 11 fichiers (dont le test WCAG 2.5.3 de la barre d'outils) |
| `tests/e2e/apercu.sh` sur l'aperçu | ✓ dossiers internes non exposés, en-têtes de sécurité, API 200/404/405 |

Le défaut du passage précédent (noms accessibles des boutons H1, H2, H3, « 1. ») est corrigé par le commit `c633044`.

## Accessibilité et performance
- `/` : HTTP 200, 5 requêtes, 134 Ko, chargement 76 ms, plus grand affichage 84 ms ; accessibilité : aucun problème relevé.
- `/install.php` : HTTP 200, 1 requête, 11 Ko, chargement 14 ms, plus grand affichage 36 ms ; accessibilité : aucun problème relevé.
- Aucune page au-dessus de 1 Mo ni de 2 s (mesures locales, sans réseau).

## Ce que je n'ai pas pu tester
- Les 2 tests de rejeu du schéma sur une vraie base (`SchemaMigratorTest`) sont ignorés : pas de variables DB_* dans l'atelier.
- Pas de navigateur dans l'atelier : rendu visuel des thèmes, de l'éditeur et envoi réel vers un webhook Discord non vérifiés.

Commit : `677745f` (rapport `docs/recette/lot-3-tests.md` mis à jour).
