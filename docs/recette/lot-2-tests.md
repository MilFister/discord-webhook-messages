# Rapport de tests — Lot 2 « Lot 1 — Validation des maquettes »

## Résultats

| Contrôle | Résultat |
|---|---|
| `node tests/maquettes/coherence.mjs` | ✓ 13 maquettes, 1 059 valeurs de variables identiques à la charte, liens et pied de page cohérents |
| `node tests/maquettes/contrastes.mjs --strict` | ✓ 0 paire en échec, 0 écart de variables, code de sortie 0 |
| `node tests/maquettes/charte-alignement.mjs` | ✓ charte alignée sur les maquettes et le script de contrastes (les 4 écarts de la passe précédente sont corrigés) |
| `php tests/run.php` | ✓ 31 réussis, 0 échec, 2 ignorés |
| `tests/e2e/apercu.sh` sur l'aperçu (172.17.0.4:8080) | ✓ « Tous les tests réussis » (dossiers internes, `.git` et `storage/` non exposés ; en-têtes X-Frame-Options, CSP, X-Content-Type-Options et Referrer-Policy présents) |
| Contrôle curl de `/` et `/install.php` | ✓ HTTP 200 pour les deux |

Les tests ont été lancés sans modification du code : ceux du lot sont déjà en place. J'ai mis à jour le rapport `docs/recette/lot-2-tests.md` et je l'ai commité (`2e9fdd7`).

## Accessibilité et performance
Mesures de MilForge (navigateur de téléphone, axe-core WCAG 2 A et AA, 2 pages) :
- `/` : HTTP 200, 5 requêtes, 74 Ko, chargement 25 ms, plus grand affichage 44 ms. Accessibilité : aucun problème relevé.
- `/install.php` : HTTP 200, 1 requête, 11 Ko, chargement 11 ms, plus grand affichage 32 ms. Accessibilité : aucun problème relevé.

Aucun problème « serious » ou « critical ». Aucune page ne dépasse 1 Mo ni 2 s (mesures locales, sans réseau).

## Ce que je n'ai pas pu tester
- Les 2 tests ignorés de `SchemaMigratorTest` (rejeu du schéma sur une vraie base) : les variables DB_* ne sont pas définies dans l'atelier.
- Le rendu visuel des 13 maquettes dans un navigateur (cibles tactiles, thèmes, défilement) : seules les vérifications automatiques (cohérence, contrastes) ont été rejouées.
- Les maquettes ne sont pas servies par l'aperçu, qui sert uniquement le site.
- La validation de la grille par MilFister reste à faire : elle est bloquante pour la suite.
