# Rapport de tests — Lot 3 « Lot 2 — Thèmes, éditeur de texte et envoi (v0.2) » (nouveau passage)

## Résultats
| Contrôle | Résultat |
|---|---|
| `php tests/run.php` | ✓ 31 réussis, 0 échec, 2 ignorés (variables DB_* absentes dans l'atelier) |
| `composer run lint` (PHP 8.5.4) | ✓ aucune erreur de syntaxe |
| `npx vitest run` (frontend) | ✓ 185 tests réussis (11 fichiers), dont le test WCAG 2.5.3 des boutons de la barre d'outils |
| `tests/e2e/apercu.sh` sur l'aperçu (172.17.0.4:8080) | ✓ « Tous les tests réussis » : dossiers internes non exposés, en-têtes de sécurité, API 200/404/405 |

Le défaut du passage précédent (noms accessibles H1, H2, H3, « 1. ») est corrigé par `c633044`.

## Accessibilité et performance
- `/` : HTTP 200, 5 requêtes, 134 Ko, chargement 76 ms, plus grand affichage 84 ms. Accessibilité : aucun problème relevé.
- `/install.php` : HTTP 200, 1 requête, 11 Ko, chargement 14 ms, plus grand affichage 36 ms. Accessibilité : aucun problème relevé.
- Aucune page ne dépasse 1 Mo ni 2 s (mesures locales, sans réseau).

## Ce que je n'ai pas pu tester
- Les 2 tests de `SchemaMigratorTest` (rejeu du schéma sur une vraie base) sont ignorés : pas de DB_* dans l'atelier.
- Pas de navigateur dans l'atelier : rendu visuel des thèmes, éditeur et envoi réel vers un vrai webhook Discord non vérifiés.
