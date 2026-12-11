# Revue du lot 3 — « Lot 2 — Thèmes, éditeur de texte et envoi (v0.2) »

Branche relue : `main..HEAD` (31 commits, jusqu'à 9a65a95).

## Contrôles relancés

| Contrôle | Résultat |
|---|---|
| `php tests/run.php` | ✔ 31 réussis, 0 échec, 2 ignorés (il faut une vraie base pour ces deux tests) |
| `cd frontend && npx vitest run` | ✔ **178 réussis, 10 fichiers** |
| `npm run build` | ✔ `public/` reconstruit à l'identique (`git status` propre) |
| `node tests/maquettes/contrastes.mjs --strict` | ✔ 0 paire en échec, 0 écart de variables |
| `v-html`, `innerHTML`, `console.` dans `src/` | ✔ Aucun |
| Ombres, polices, ressources tierces dans les CSS | ✔ Une seule `box-shadow` (`.btn.pri`), ni `@font-face` ni `url()` externe |
| Licences des nouvelles dépendances | ✔ vitest, happy-dom et @vue/test-utils sont sous MIT, en dépendances de développement seulement. Aucune nouvelle dépendance d'exécution |
| Analyseur | ✔ 23 cas. Arbre de jetons rendu avec `h()`, liens limités à http(s) |
| Analyse du lien | ✔ Plus de 12 cas (`it.each` valides et invalides) |
| Envoi | ✔ `POST ?wait=true`, `allowed_mentions {parse: []}`, sans double envoi (`envoi.etat`). Codes 400, 401/404, 413, 429 et erreur réseau traités, avec jeton expurgé du détail Discord |
| Brouillon | ✔ Seuls `content`, `username` et `avatar_url` sont enregistrés (`CHAMPS_BROUILLON`). Un brouillon illisible ou d'une version inconnue est ignoré |
| Thème | ✔ `theme-init.js` chargé dans le `<head>` avant le CSS ; le mode Automatique suit le système en direct |

Les correctifs de la revue précédente sont en place :
- La barre d'outils a son `role="toolbar"`, ses groupes et ses noms tirés de la maquette.
- Les crochets échappés sont reconnus dans un lien masqué.
- Un lien sans `https://` est accepté.
- Le `.why` donne l'écart, comme la maquette.
- La pastille n'a plus de style en ligne.
- La police est `--font-titre`.
- La charte 1.6 cite bien six feuilles de style.
- Après l'envoi, le focus va au bandeau.
- La confirmation mentionne le lien.
- La réserve sous la barre est mesurée par `ResizeObserver`.

## Points bloquants

### 1. `docs/avancement/lot-2.md` est de nouveau périmé (chiffres et empreintes)
- **Tests :** le document annonçait « 163 réussis… (10 fichiers) ». `npx vitest run` en donne aujourd'hui **179** (178 au moment de cette revue, plus un test ajouté avec la correction de l'aperçu défilant). Le critère « résultats chiffrés reportés fidèlement » n'est pas rempli.
- **Archives :** les ZIP de `dist/` datent de 18:40, mais `public/` a changé ensuite (34c4ce2, e96c33d et 9a65a95, entre 18:42 et 18:44).
  - `discord-webhook-messages-v0.2.0.zip` contient `public/assets/index-9lvGIkf3.js` et `index-DuG66z-R.css`.
  - Le dépôt contient `index-BiVB6nLO.js` et `index-BeFO9DcJ.css`.
  - Les archives ne contiennent donc pas la dernière version de l'interface, et les empreintes SHA-256 du document correspondent à ces archives périmées.
- Il reste aussi du jargon dans « Contrôles avant livraison » : `public/`, `database/schema.sql`, `theme-init.js`, `<head>`, « identifiants de format ».
- `docs/recette/lot-3-revue.md` (document interne) annonçait 163 tests (état antérieur de cette revue ; le document d'avancement indique désormais 179).

### 2. La zone défilante de l'aperçu n'est pas atteignable au clavier
- Ce que demandent la maquette et la charte :
  - Dans `ordinateur.html` et `modification-ordinateur.html`, on a `<div class='pv-body' tabindex='0' role='region' aria-label='Aperçu du message, zone défilante'>`.
  - La charte (§6, « Colonne d'aperçu collante ») exige `tabindex="0"` et `role="region"`.
- Ce que fait le code : dans `EditeurMessage.vue`, `.pv-body` n'a ni `tabindex`, ni rôle, ni nom. Le CSS prévoit pourtant `.pv-body:focus-visible`.
- La conséquence :
  - À partir de 768 px, `.pv-body` défile (`overflow: auto`, hauteur limitée).
  - Avec un long message, un utilisateur au clavier ne peut pas faire défiler l'aperçu sur les navigateurs qui ne rendent pas d'eux-mêmes une zone défilante focalisable (Safari notamment).
  - Il ne peut donc pas lire la fin de l'aperçu (WCAG 2.1.1).

## Points mineurs

3. **Guide de test v0.2 :** les lignes 6 à 8 utilisent encore les anciens noms.
   - Les groupes s'appellent « Titres », « Listes » et « Code » au lieu de « Titres et petit texte », « Listes et citation » et « Code et lien ».
   - Les boutons s'appellent « Titre 1, 2, 3 » au lieu de « H1, H2, H3 ».
   - Ligne 5 : on demande de toucher « Gras, Italique… », mais l'écran affiche B, I, U, S. Il faudrait l'indiquer (« B (gras) »…).
4. **Compteurs :** le `.cnts` de la maquette porte `role="group"` et `aria-label="Limites de Discord"` (« …, limite dépassée » en cas de dépassement). `Compteurs.vue` n'a ni l'un ni l'autre.

## Remarques sans correction demandée

- Le `.why` en `role="alert"` (comme dans la maquette) change à chaque frappe tant que le texte dépasse, car il contient l'écart. Un lecteur d'écran l'annonce donc à chaque caractère. C'est conforme à la maquette, mais à revoir avec la designer pour un prochain lot.
- `.col-ed .sec > .hint:empty { display: none; }` masque la zone `role="status"` du brouillon tant qu'elle est vide. Une zone d'annonce qui apparaît déjà remplie n'est pas toujours lue. Si l'annonce compte, mieux vaut la garder rendue.
- Un 400 renvoyé lors de la **vérification** du lien (et non de l'envoi) affiche « Discord ne répond pas. Vérifiez votre connexion », ce qui est un peu trompeur. C'est rare.
- `setRangeText` ne passe pas par l'historique d'annulation du navigateur : Ctrl+Z n'annule pas une action de la barre d'outils.

## Points forts

- L'analyseur maison ne produit aucun HTML. `<script>` et `javascript:` restent du texte, comme le confirment les tests.
- Une seule règle, `raisonIndisponible`, décide si le bouton est disponible et ce que dit l'explication ; elle est commune à `.bar` et `.sendbox`.
- La confidentialité du lien est bien tenue :
  - lien canonique reconstruit ;
  - jeton expurgé des réponses Discord ;
  - lien tronqué à 4 caractères ;
  - jamais dans le brouillon, la console ou l'adresse.
- La fenêtre de confirmation est accessible : `alertdialog`, focus piégé, Échap, retour du focus.
- Le CSS est bien découpé et documenté, fidèle à la charte.
