# Revue du lot 3 — « Lot 2 — Thèmes, éditeur de texte et envoi (v0.2) »

## Ce que j'ai vérifié

| Contrôle | Résultat |
|---|---|
| `php tests/run.php` | ✔ 31 réussis, 0 échec, 2 ignorés (les deux demandent une vraie base de données) |
| `cd frontend && npm test` | ✔ 153 réussis, 9 fichiers. L'analyseur a 22 cas et l'analyse du lien 14 (`it.each`), au-delà des 20 et 12 demandés |
| `npm run build` | ✔ Il reproduit à l'identique le `public/` commité (`git status` reste propre) |
| `tests/maquettes/contrastes.mjs --strict`, `coherence.mjs`, `charte-alignement.mjs` | ✔ |
| Variables du §2.1 et `--d-*` du §2.2 | ✔ Valeurs identiques à la charte, en clair et en sombre. Thème propre à l'aperçu par `data-d-theme` sur `.dc` |
| Une seule ombre | ✔ Seul `.btn.pri` en a une dans la feuille compilée |
| Points de rupture | ✔ 768 px et 1 200 px, conformes au §6 |
| `theme-init.js` | ✔ Chargé dans le `<head>` avant la feuille de style ; le mode Automatique suit le système en direct |
| Styles et scripts en ligne | ✔ Aucun dans `public/index.html`. Les adresses externes du code compilé sont `discord.com` et `cdn.discordapp.com`, plus des textes sans appel réseau |
| Texte de l'utilisateur injecté comme HTML | ✔ Aucun `v-html` ni `innerHTML`. Les liens sont limités à http(s) par `adresseHttp`, et les tests couvrent `<script>` et `javascript:` |
| Confidentialité du lien | ✔ Seuls `content`, `username` et `avatar_url` vont dans le brouillon. Aucun `console.` dans le code. Lien tronqué « …abcd » à l'affichage, jeton retiré des erreurs de Discord. Demandes sans cookies ni référent (`credentials: omit`, `no-referrer`) |
| Envoi | ✔ `POST ?wait=true` avec `allowed_mentions {parse: []}`, un seul envoi à la fois, brouillon conservé |
| Limites | ✔ `limits.js` est l'unique source ; comptage en points de code |
| Versions | ✔ `VERSION`, `package.json` et `package-lock.json` valent 0.2.0 ; le code compilé contient 0.2.0 |
| Archives | ✔ Empreintes `.sha256` conformes. Pas de `docs/`, `tests/`, `frontend/` ni `config.local.php`, pas d'`install.php` dans l'archive de mise à jour, `dist/` ignoré par git |
| `docs/avancement/lot-2.md` | ✔ Chiffres des tests et empreintes reportés fidèlement |
| `database/schema.sql` | ✔ Inchangé |
| Secrets | ✔ Aucun commité |

Je n'ai pas pu ouvrir le site dans un navigateur : Chromium ne démarre pas dans l'atelier, il manque des bibliothèques système. La mise en page a été vérifiée en lisant le CSS et en le comparant aux maquettes.

## Points bloquants

### 1. Le pied de page (et la version) est caché sur téléphone
- **Cause.** `.bar` est fixée en bas de l'écran. La place qu'on lui réserve est mise sur `.layout`, avec `padding-bottom: 130px` (`mise-en-page.css`), donc **avant** le pied de page. La maquette `editeur-mobile.html` la met sur `.app` (`.app{padding-bottom:130px}`), donc **après**.
- **Sur l'éditeur, sous 768 px.** La barre mesure environ 100 px, et environ 165 px avec l'explication `.why`. Le pied de page fait environ 77 px. Même tout en bas de la page, « Version 0.2.0 » et les mentions « Service non affilié à Discord · 15 ans et plus » sont entièrement recouverts.
- **Sur l'écran d'envoi.** Même problème avec `.page-envoi { padding-bottom: 130px }`, mais à toutes les largeurs, puisque `.bar-envoi` y reste visible.
- **Conséquence.** La ligne 2 du guide de test, l'étape 4 de « Mettre à jour depuis la v0.1 » et le critère « le pied de page affiche Version… » échouent sur téléphone, l'appareil de test de MilFister.

### 2. L'aperçu crée de vrais titres `<h1>`, `<h2>` et `<h3>` dans la page
- `TexteDiscord.js` rend `# Titre` par `h('h' + b.niveau)`.
- La charte §4.3 n'autorise qu'**un seul `<h1>` par écran**, qui nomme l'écran.
- La maquette `apercu-mobile.html` utilise `<div class='h1'>`.
- Un lecteur d'écran annonce donc les titres du message comme des titres de la page, au milieu des sections de l'éditeur.
- Le test `apercu.test.js` (`.tx h1`) vérifie ce mauvais comportement.

### 3. Le focus clavier se perd lors des changements d'écran
- **Après un envoi réussi.** Le bouton « Envoyer le message › » disparaît (`v-if="!envoye"`) alors qu'il a le focus. Le focus retombe au début de la page.
- **Retour à l'éditeur.** C'est la même chose avec « ‹ Modifier le message », « ‹ Retour », « Retour à l'éditeur » ou « Nouveau message » → « Oui, effacer » depuis l'écran d'envoi. `App.vue` ne gère le focus qu'à l'arrivée sur `#/envoi`.
- **Conséquence.** Une personne au clavier ou au lecteur d'écran doit tout reparcourir depuis le début de la page.

## Points mineurs

- **Documents :**
  - `INSTALLATION.md` (ligne 57) promet « base joignable » sur la page d'accueil, qui ne l'affiche plus en v0.2.
  - La ligne 11 du guide parle de l'« Écran d'envoi » pour coller le lien ; le champ est dans l'éditeur, section 1.
  - `lot-2.md` contient du jargon : `v-html`, `console.log`, « carte de source », « espaces de noms (w3.org) », « Vitest ».
- **Charte §7.4 :** elle décrit l'état sélectionné avec « un anneau intérieur en ombre ». Le CSS n'en a pas, et la phrase contredit la règle d'une seule ombre.
- **Bandeaux et erreurs :**
  - La charte §4.3 demande « icône + texte en gras + phrase », et la maquette d'envoi montre « **Envoi impossible.** », « **Message envoyé** »… L'application n'affiche que la phrase.
  - Une erreur 400 affiche le message anglais de Discord sans dire en français quoi faire.
- **Assistant « Lien masqué » :** son bouton « Insérer le lien » est un `.btn.pri`. Il crée un second bouton principal à l'écran ; la maquette met `.btn full`.
- **Langages du bloc de code :** la liste affiche « txt », « js »… La maquette affiche « Texte brut (txt) », « JavaScript (js) »…, plus clair pour un non-développeur.
- **« Nouveau message » :** avec un texte vide, le bouton ne fait rien du tout, même si un lien est collé. Ailleurs, la confirmation efface aussi le lien.
- **Onglets Éditer/Aperçu :** les zones qu'ils montrent n'ont ni `role="tabpanel"` ni `aria-labelledby`.

## Points forts
- L'analyseur ne produit jamais de HTML : son rendu est construit élément par élément.
- Les règles d'activation du bouton tiennent dans une seule fonction (`raisonIndisponible`).
- Les tests de confidentialité du lien sont nombreux.
- Le CSS est bien découpé et documenté.
- Les cibles de 44 px et les champs de 48 px sont respectés, et `aria-disabled` est bien relié à `.why`.
