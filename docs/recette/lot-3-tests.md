# Rapport de tests — Lot 3 « Lot 2 — Thèmes, éditeur de texte et envoi (v0.2) »

## Résultats
| Contrôle | Résultat |
|---|---|
| `php tests/run.php` | ✓ 31 réussis, 0 échec, 2 ignorés (DB_* absentes dans l'atelier) |
| `composer run lint` | ✓ aucune erreur de syntaxe |
| `npx vitest run` (frontend) | ✓ 184 réussis avant ajout |
| `tests/e2e/apercu.sh` | ✓ « Tous les tests réussis » |
| Nouveau test `barre-outils.test.js` : nom accessible commençant par le texte visible | ✗ échec : H1, H2, H3 et « 1. » |

## Accessibilité et performance
- `/` : HTTP 200, 5 requêtes, 134 Ko, 87 ms, plus grand affichage 96 ms. `label-content-name-mismatch` [serious] ×4 (boutons H1, H2, H3, « 1. » de la barre d'outils).
- `/install.php` : HTTP 200, 1 requête, 11 Ko, 25 ms, plus grand affichage 32 ms. Aucun problème.
Aucune page > 1 Mo ni > 2 s.

## Non testé
Pas de navigateur dans l'atelier (axe-core non rejoué, seul le test unitaire reproduit le défaut) ; 2 tests de schéma sur base réelle ignorés.
