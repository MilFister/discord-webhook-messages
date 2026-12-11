# Rapport de tests — Lot 2 « Lot 1 — Validation des maquettes »

## Résultats

| Contrôle | Résultat |
|---|---|
| `node tests/maquettes/coherence.mjs` | ✓ 13 maquettes, 1 059 valeurs de variables identiques à la charte, liens et pied de page cohérents |
| `node tests/maquettes/contrastes.mjs --strict` | ✓ 0 paire en échec, 0 écart de variables, code de sortie 0 |
| `php tests/run.php` | ✓ 31 réussis, 0 échec, 2 ignorés |
| `tests/e2e/apercu.sh` sur l'aperçu (172.17.0.4:8080) | ✓ « Tous les tests réussis » (dossiers internes non exposés, en-têtes de sécurité présents) |
| `node tests/maquettes/charte-alignement.mjs` | ✓ charte alignée (4 écarts corrigés) |

Le nouveau test est commité : `test: vérifier l'alignement de la charte sur les maquettes et le script de contrastes`.

## Nouvelle passe (après correction des écarts de la revue)
Les quatre écarts de documentation sont corrigés : `charte-alignement.mjs` passe (✓), `contrastes.mjs --strict` donne 0 paire en échec, `coherence.mjs` et `php tests/run.php` (31 réussis, 2 ignorés) restent verts, `tests/e2e/apercu.sh` répond « Tous les tests réussis ».

## Accessibilité et performance
Mesures de MilForge (navigateur de téléphone, axe-core WCAG 2 A et AA, 2 pages) :
- `/` : HTTP 200, 5 requêtes, 74 Ko, chargement 22 ms, plus grand affichage 44 ms. Accessibilité : aucun problème relevé.
- `/install.php` : HTTP 200, 1 requête, 11 Ko, chargement 12 ms, plus grand affichage 36 ms. Accessibilité : aucun problème relevé.

Aucun problème « serious » ou « critical ». Aucune page ne dépasse 1 Mo ni 2 s (mesures locales, sans réseau).

## Ce que je n'ai pas pu tester
- Les 2 tests ignorés de `SchemaMigratorTest` (rejeu du schéma sur une vraie base) : les variables DB_* ne sont pas définies dans l'atelier.
- Le rendu visuel des 13 maquettes dans un navigateur (cibles tactiles, thèmes, défilement) : je m'appuie sur les mesures de la revue croisée, je ne les ai pas rejouées.
- Les maquettes (`docs/maquettes/`) ne sont pas servies par l'aperçu, qui sert uniquement le site.
- La validation par MilFister de la grille reste à faire : elle est bloquante pour la suite.
