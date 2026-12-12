# Revue du lot 8 (version 6) : « Lot 7 — Légal, sécurité, version finale et recette (v1.0) »

**Branche :** `lot-8-lot-7-legal-securite-version-finale-et-r`, 45 commits, 83 fichiers.

Je n'ai modifié aucun fichier de `/work` et je n'ai fait aucun commit. Le dépôt est resté propre. J'ai fait les essais du verrou dans un clone jetable, dans `/tmp`, que j'ai supprimé ensuite.

Cette revue porte sur les commits ajoutés depuis la revue précédente :

| Commit | Contenu |
|---|---|
| `0944b03` | Liste unique des fichiers livrés, contrôle fichier par fichier des archives, gel étendu à tous les fichiers livrés |
| `a1a4c9b` | Chiffres écrits par `livrer.sh` |
| `f84fa99` | `--corriger` accepte le préfixe `docs:`, message du hook |
| `a3f3ca1` | Chiffres de la livraison finale |

## Ce que j'ai relancé

| Contrôle | Résultat |
|---|---|
| `bash scripts/controle-livraison.sh docs/avancement/lot-7.md` (lancé en premier) | ✔ **CONTRÔLE FINAL RÉUSSI** : 93 fichiers livrés dans le ZIP complet et 90 dans la mise à jour, tous identiques à HEAD ; empreintes conformes ; tests conformes |
| Comparaison **indépendante**, sans les scripts du lot : extraction des deux ZIP, puis `sha256` de chaque fichier comparé à `git show HEAD:…` | ✔ aucun écart, `INSTALLATION.md` compris |
| Différence entre le ZIP complet et la mise à jour | ✔ la mise à jour ne contient ni `public/install.php`, ni `storage/.gitkeep`, ni `storage/.htaccess` |
| Exclusions | ✔ dans les archives : pas de `docs/`, `tests/`, `frontend/`, `scripts/` ni `config.local.php`. `vendor/` est présent (autoloader Composer) |
| `public/robots.txt` et `public/.htaccess` dans l'archive | ✔ indexation autorisée sauf `/api/` et `/install.php` ; plus de `X-Robots-Tag` |
| `php tests/run.php` (PHP 8.5.4) | ✔ 157 réussis, 0 échec, 61 ignorés (scénarios MariaDB : l'atelier n'a pas de base) |
| `npm test` | ✔ 1100 réussis, 43 fichiers |
| `git ls-files` | ✔ aucun `config.local.php`, `.env`, `dist/` ni `vendor/` suivi : pas de secret dans le dépôt |

## Le verrou, éprouvé dans un clone jetable

1. **Commit à la main d'une modification d'`INSTALLATION.md` :** le hook le refuse (« COMMIT REFUSÉ … `INSTALLATION.md` ») et dit quoi faire.
2. **Même modification forcée avec `--no-verify`, contrôle relancé sur les archives existantes :** il échoue et nomme le fichier.
   - Message : « fichier CHANGÉ (≠ dépôt) : INSTALLATION.md », pour les deux ZIP.
   - Résultat : « CONTRÔLE FINAL EN ÉCHEC ».
3. **`est_livre`** classe bien chaque chemin :
   - livrés : `INSTALLATION.md`, `src/…`, `public/…`, `database/schema.sql`, `public/install.php`, `storage/.htaccess`, `.htaccess` ;
   - libres : `docs/…`, `scripts/…`, `config/config.local.php`.
   - `frontend/src/` est protégé à part, par le hook.

Le défaut signalé deux fois (archive périmée qui passe le contrôle) est donc corrigé, et sa cause est traitée : la liste unique `scripts/fichiers-livres.txt` sert à la fois à la construction, au contrôle et au hook. Les tâches suivantes sont remplies :
- « Verrouiller la livraison v1.0.0 et empêcher les archives périmées » ;
- « Contrôler tout le contenu livré, puis reconstruire les archives v1.0.0 depuis HEAD » ;
- « `livrer.sh` va au bout ».

## Le reste du lot (relu par sondage, déjà validé aux revues précédentes)

- **`docs/avancement/lot-7.md`** : chaque repère `CHIFFRES` et `EMPREINTES` n'apparaît qu'une fois. Les chiffres entre les repères sont ceux des archives réelles. Les sections « Pas pu être vérifié », « Ce que l'on attend de toi » (relecture juridique comprise) et « Aucun blocage pour commencer la recette » sont présentes.
- **`docs/legal/textes-legaux.md`** : seules les variables `{{editeur}}` (4 fois) et `{{contact}}` (5 fois) apparaissent.
- **Guide de recette** : 30 critères numérotés.
- **Version** : `VERSION` et `frontend/package.json` valent 1.0.0.
- **Code de l'interface** : aucun `v-html` dans `frontend/src`.
- **`docs/recette/apres-recette.md`** : existe et est vide, comme prévu.

## Point bloquant

Aucun.

## Point mineur

### 1. Documentation du processus de livraison en partie contradictoire

1. **`scripts/livrer.sh`, lignes 11 et 12 :** on y lit encore « si la revue demande un correctif, on le corrige, on l'enregistre, et on relance CE script en entier ». Or le hook refuse justement d'enregistrer à la main un correctif de code ou de fichier livré : le chemin prévu est maintenant `--corriger`.
2. **`docs/architecture.md` §11, puce « Barrière avant commit » (ligne 661) :** elle décrit encore l'ancien hook, qui ne gardait que `frontend/src/` et `src/`, et conseille `git add public` puis de relancer le commit. Elle contredit la puce « Garde du hook », juste au-dessus.
3. **`docs/architecture.md` §11, puce « Consigne de revue » :** elle affirme que tout défaut qui n'est ni sécurité, ni perte de données, ni critère d'acceptation « ne bloque pas la livraison ». Mais c'est la règle de revue de MilForge qui fixe la gravité : l'accessibilité et les incohérences avec le cahier des charges restent bloquantes. Il faut le dire pour ne pas induire en erreur un futur relecteur.

Tout cela reste dans `docs/` et `scripts/`, hors archives : la correction ne rouvre pas la livraison.

## Observations (sans correction demandée)

- **Un test de l'interface a peut-être échoué au hasard :** dans le clone jetable, une exécution de `npm test` lancée par `controle-livraison.sh` a donné 1095 tests sur 42 fichiers. Relancé aussitôt, `npm test` a donné 1100 sur 43, et le même contrôle dans `/work` donne aussi 1100. Je n'ai pas pu le reproduire. Un test instable pourrait un jour faire échouer `livrer.sh` : à surveiller.
- **Numéro de version du rapport de revue :** le commit « revue croisée du lot 8 (version 5) » contient un `lot-8-revue.md` titré « (version 4) ». C'est un simple écart de numérotation.

## Verdict

**Approuvé.** Les archives v1.0.0 livrées à MilFister sont exactement celles de HEAD, leurs empreintes sont celles du point d'avancement, et le verrou empêche désormais qu'elles se périment sans qu'on le voie. La recette peut commencer. Le point mineur ci-dessus ne touche que la documentation interne du processus.
