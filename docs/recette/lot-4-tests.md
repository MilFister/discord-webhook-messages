# Rapport de tests — Lot 4 (« Lot 3 — Embeds complets et aperçu fidèle », v0.3)

## Résultats
| Contrôle | Résultat |
|---|---|
| `composer test` (PHP 8.5.4) | ✓ 31 réussis, 0 échec, 2 ignorés (DB_* absentes dans l'atelier) |
| `composer lint` | ✓ aucune erreur de syntaxe |
| `npm test` (frontend, vitest) | ✓ 375 tests, 18 fichiers (embeds, éditeur d'embeds, aperçu fidèle, styles, intégration v0.3) |
| `npm run build` | ✓ compilation OK, `public/` inchangé (aucune différence git) |
| `tests/e2e/apercu.sh` sur l'aperçu | ✓ tous les contrôles réussis |
| `tests/securite/verifier-exposition.sh` | 1 point : `install.php` répond 200 car le site n'est pas installé sur l'aperçu (comportement attendu) |
| `tests/maquettes/*.mjs` | ✓ charte, cohérence et contrastes conformes aux maquettes |

## Accessibilité et performance
- `/` : HTTP 200, 5 requêtes, 175 Ko, chargement 79 ms, plus grand affichage 84 ms ; accessibilité : aucun problème relevé.
- `/install.php` : HTTP 200, 1 requête, 11 Ko, chargement 13 ms, plus grand affichage 32 ms ; accessibilité : aucun problème relevé.
- Aucune page au-dessus de 1 Mo ni de 2 s (mesures locales, sans réseau).

## Ce que je n'ai pas pu tester
- Les 2 tests de rejeu du schéma sur une vraie base (`SchemaMigratorTest`) sont ignorés dans l'atelier (pas de DB_*).
- Pas de navigateur dans l'atelier : le rendu visuel de l'aperçu fidèle face à Discord et l'envoi réel vers un webhook Discord ne sont pas vérifiés.
- Le contrôle d'`install.php` « verrouillé après installation » (403) ne peut pas être joué sur l'aperçu, le site n'y étant pas installé ; il est couvert par `SecuriteTest`.
