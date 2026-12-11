# Audit de sécurité : lot 2, « Lot 1 — Validation des maquettes (carte blanche design) »

**Verdict : aucun problème grave, moyen ou faible. Le lot peut passer.**

## 1. Périmètre

`git diff main...HEAD` modifie 22 fichiers, tous dans `docs/` ou `tests/` :

- `docs/maquettes/*.html` : 13 maquettes statiques, dont 4 nouvelles (`index.html`, `pages-legales.html`, `suivis-ordinateur.html`, `modification-ordinateur.html`) ;
- `docs/maquettes/charte.md`, `docs/maquettes/validation.md`, `docs/avancement/lot-1.md`, `docs/recette/lot-2-*.md` ;
- `tests/maquettes/coherence.mjs`, `contrastes.mjs`, `charte-alignement.mjs`.

J'ai aussi relu les trois commits arrivés après l'audit précédent (`8e906dd`). Ils changent seulement du texte :
- la charte : statut « usage interdit (documenté) » et libellé « Envoyer le message » ;
- la confirmation de suppression du webhook « Annonces » dans `bibliotheque-mobile.html` ;
- les rapports de revue et de tests.

**Aucun de ces fichiers n'est modifié** : `public/`, `src/`, `config/`, `database/`, `frontend/`, `composer.json`, `composer.lock`, `package*.json`. Le diff sur ces chemins fait 0 ligne.

## 2. Points vérifiés

| Point | Résultat |
|---|---|
| **Injections SQL** | Sans objet : le lot ne modifie aucun code PHP ni SQL. |
| **XSS** | Aucune balise `<script>`, `<iframe>` ni `<link>`, aucun `@import`, `url()` ou `javascript:`, aucune ressource externe dans les 13 maquettes. Seul attribut actif : `onsubmit='return false'` sur les formulaires de démonstration de `compte-mobile.html`. C'est sans risque : la page est statique et n'est pas publiée. Le test `coherence.mjs` passe : « Liens, thème, variables, pied de page et page d'entrée cohérents ». |
| **CSRF, sessions, mots de passe** | Sans objet dans ce lot. Les exigences pour la suite sont déjà écrites dans `docs/securite.md` : cookie `HttpOnly`/`Secure`/`SameSite`, régénération de l'identifiant de session, jeton CSRF, Argon2id. |
| **Secrets** | Aucun. Les URL de webhook des maquettes sont fictives (`123456789012345678/EXEMPLE-a1b2`) ou tronquées (`1184…/Xk3p…a1b2`, `webhooks/…`). Je n'ai trouvé aucune chaîne qui ressemble à un jeton réel. Les maquettes montrent aussi les webhooks masqués (`…a1b2`), ce qui est le bon modèle pour l'application. |
| **Dépendances** | Aucune ajoutée ni modifiée. Les scripts de test n'utilisent que des modules intégrés à Node (`node:fs`, `node:path`, `node:child_process`). `execFileSync('node', [chemin fixe])` ne reçoit aucune entrée extérieure : pas d'injection de commande possible. |
| **Fichiers exposés** | `docs/` et `tests/` sont exclus de l'archive par `scripts/construire-archive.sh` (lignes 52 et 86). À la racine, le `.htaccess` les refuse aussi (`RewriteRule ^(…|tests|docs|…)(/|$) - [F,L]`). |
| **Droits** | Rien de nouveau : aucun fichier exécutable ni aucun fichier de configuration ajouté. Le `.gitignore` exclut toujours `config/config.local.php`, `.env*`, `vendor/`, `storage/*`. |

## 3. Remarques pour les lots suivants (sans effet sur ce lot)

- Quand les maquettes deviendront des écrans Vue, n'utiliser ni `v-html` ni `innerHTML` pour l'aperçu Discord : le Markdown du message est saisi par l'utilisateur et doit être rendu par un analyseur qui échappe le HTML.
- L'URL complète d'un webhook est un secret : la chiffrer en base, comme le prévoit le cahier des charges, et ne l'afficher que masquée, comme dans les maquettes.
- Les confirmations de suppression (webhooks, messages suivis) devront passer par un POST protégé par jeton CSRF, jamais par un lien GET.

## 4. Conclusion

Ce lot ne contient que de la conception graphique et des tests hors livraison, et je n'y ai trouvé aucun problème à corriger.
