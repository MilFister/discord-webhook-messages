# Revue du lot 3 — « Lot 2 — Thèmes, éditeur de texte et envoi (v0.2) » (version 4)

Branche relue : `main..HEAD`, soit 37 commits jusqu'à `2daf910`.

## Contrôles relancés

| Contrôle | Résultat |
|---|---|
| `php tests/run.php` (PHP 8.5.4) | ✔ 31 réussis, 0 échec, 2 ignorés (ces deux tests demandent une vraie base) |
| `cd frontend && npm test` | ✔ **183 réussis, 11 fichiers** |
| `npm run build` dans une copie propre du dépôt | ✔ `public/` reproduit à l'identique |
| `node tests/maquettes/contrastes.mjs --strict` | ✔ 0 paire en échec, 0 écart de variables |
| `v-html`, `innerHTML`, `console.` dans `frontend/src` | ✔ Aucun |
| Ombres, `@font-face`, `url()` externes dans les CSS | ✔ Une seule `box-shadow` (`.btn.pri`), aucune police ni ressource tierce |
| `public/index.html` | ✔ Aucun script ni style en ligne ; `theme-init.js` est chargé avant le CSS |
| Version | ✔ `VERSION`, `package.json` et `package-lock.json` valent 0.2.0 ; « Version 0.2.0 » est présente dans le JS compilé |
| Archives reconstruites dans une copie temporaire | ✔ Contenu conforme : ni `docs/`, ni `tests/`, ni `frontend/`, ni `config.local.php` ; pas d'`install.php` dans l'archive de mise à jour ; `dist/` est ignoré par git |
| Secrets, `schema.sql` | ✔ Aucun secret ; schéma inchangé dans ce lot |
| Performances de l'analyseur sur des textes piégés (10 000 à 16 000 caractères) | ✔ Moins de 300 ms dans le pire cas mesuré |
| Contrôle visuel de 320 à 1 440 px | ⚠ Pas fait : le Chromium de l'atelier ne démarre pas (il manque `libglib-2.0`). Le reste est vérifié par lecture du CSS (points de rupture à 768 et 1 200 px, `min-width: 0`, cibles de 44 px, champs de 48 px) |

Les corrections demandées par la revue précédente sont en place :
- La zone défilante de l'aperçu est atteignable au clavier : `tabindex="0"`, `role="region"` et nom donné, comme la maquette.
- Le guide de test reprend les bons noms de groupes et de boutons.
- Les compteurs sont en `role="group"` « Limites de Discord », avec « , limite dépassée » quand il le faut.

## Point bloquant

### 1. Archives, empreintes et nombre de tests de nouveau périmés dans `docs/avancement/lot-2.md`

L'ordre des commits de la fin de branche :

| Commit | Heure | Ce qu'il fait |
|---|---|---|
| `58220b4` | 18:51:14 | Met à jour le point d'avancement : 179 tests, 10 fichiers, empreintes `f9794f4b…` et `27507a1e…` |
| `2daf910` | 18:52:15 | Ajoute le test `compteurs.test.js` **et recompile l'interface** : `index-BQaslCB5.js` devient `index-DTGhVBrf.js` |

Les conséquences :
- **Tests :** `npm test` donne aujourd'hui **183 réussis dans 11 fichiers**. Le document annonce 179 dans 10 fichiers. Le critère « résultats chiffrés reportés fidèlement » n'est donc pas rempli.
- **Archives :** les ZIP de `dist/` datent de 18:51. Ils contiennent encore `public/assets/index-BQaslCB5.js` (vérifié avec `unzip -l`), alors que le dépôt contient `index-DTGhVBrf.js`. Le groupe nommé « Limites de Discord » manque donc dans les archives, et les empreintes SHA-256 du document correspondent à ces archives périmées.
- Les empreintes changent à chaque construction : ma reconstruction donne `5e04717…` et `70c8f22…`. La reconstruction doit donc être **la dernière étape** avant de mettre à jour le document.

C'est la troisième fois que ce décalage revient. Il faut figer l'ordre : derniers changements de code, build, tests, archives, puis seulement le point d'avancement.

## Points mineurs

2. **Espace vide sous le pied de page après un envoi réussi, sur téléphone.**
   - Après la réussite, la barre `.bar-envoi` disparaît (`v-if="!envoye"`). Le démontage retire alors `--h-bar` de `.app`.
   - La barre de l'éditeur reste dans le DOM, mais masquée par le `v-show` de son `<main>`. `.app:has(.bar:not(.demo))` est donc toujours vrai, et la réserve repasse à `190px + 12px`.
   - Résultat : environ 200 px de blanc sous le pied de page, sans aucune barre. Ce cas n'existe que sous 768 px. Au-delà, la règle `padding-bottom: 0` s'applique.
3. **Charte §7.4 et point d'avancement se contredisent sur le navigateur.**
   - La charte (§7.4, « Contrôles faits pour ce lot ») affirme des contrôles sous « Chromium sans interface », de 320 à 1 440 px, avec « la page d'accueil (`App.vue`) ».
   - `lot-2.md` dit au contraire qu'« aucun navigateur n'a été utilisé » pour le contrôle de 320 à 1 440 px.
   - Aujourd'hui, Chromium ne démarre pas dans l'atelier. Il faut préciser ce qui a vraiment été contrôlé dans un navigateur et à quelle date : la page de démonstration et la page d'accueil v0.1, pas l'éditeur v0.2.

## Remarques sans correction demandée

- Le `.why` en `role="alert"` contient l'écart (« dépasse de N caractères »). Tant que le texte dépasse, il est donc annoncé à chaque frappe. C'est conforme à la maquette ; à revoir avec la designer plus tard.
- Un 400 reçu pendant la **vérification** du lien affiche « Discord ne répond pas ». Le message est un peu trompeur, mais le cas est rare.
- Pendant la saisie de l'adresse d'avatar, l'aperçu charge chaque adresse intermédiaire (`https://e`, `https://ex`…) vers des hôtes tiers (CSP `img-src https:`). Un délai avant d'afficher l'image limiterait ces requêtes inutiles.
- Ctrl+Z n'annule pas une action de la barre d'outils, car `setRangeText` ne passe pas par l'historique d'annulation.
- Un « Nouveau message » sans texte, mais avec un lien collé, vide le lien sans confirmation.

## Points forts

- L'analyseur maison produit un arbre de jetons rendu avec `h()`, sans aucun HTML. `<script>` et `javascript:` restent du texte, comme le confirment les tests.
- Une seule règle, `raisonIndisponible`, décide si « Vérifier et envoyer » est disponible et ce que dit l'explication. Elle est commune à `.bar` et `.sendbox`.
- La confidentialité du lien est bien tenue :
  - lien canonique reconstruit vers `discord.com` ;
  - `credentials: 'omit'` et `no-referrer` ;
  - jeton expurgé des réponses de Discord ;
  - lien affiché tronqué à 4 caractères ;
  - jamais dans le brouillon, la console ni l'adresse.
- L'envoi fait un `POST ?wait=true` avec `allowed_mentions: {parse: []}`, sans double envoi possible. Chaque erreur a son message en français, avec quoi faire.
- L'accessibilité est soignée :
  - onglets avec la navigation aux flèches ;
  - barre d'outils en `role="toolbar"` avec un seul arrêt de tabulation ;
  - `alertdialog` avec le focus piégé, Échap et le retour du focus ;
  - focus géré entre les écrans et après l'envoi.
- Le build est reproductible et le CSS est bien découpé en six feuilles documentées.
