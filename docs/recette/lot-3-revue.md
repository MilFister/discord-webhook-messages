# Revue du lot 3 — « Lot 2 — Thèmes, éditeur de texte et envoi (v0.2) »

## Contrôles relancés

| Contrôle | Résultat |
|---|---|
| `php tests/run.php` (PHP 8.5.4) | ✔ 31 réussis, 0 échec, 2 ignorés : il faut une vraie base pour ces deux tests |
| `cd frontend && npm test` | ✔ **163 réussis, 10 fichiers**. L'analyseur a 22 cas, l'analyse du lien et le transport en ont plus de 12 |
| `npm run build` | ✔ Le `public/` reconstruit est identique à celui du dépôt (`git status` propre) |
| `node tests/maquettes/contrastes.mjs --strict` | ✔ 0 paire en échec, 0 écart de variables |
| `bash scripts/construire-archive.sh` | ✔ Les deux ZIP et leurs `.sha256` sont produits, sans `docs/`, `tests/`, `frontend/` ni `config.local.php`. L'archive de mise à jour n'a pas d'`install.php`. `dist/` n'est pas suivi par git |
| Variables §2.1 et `--d-*` §2.2 | ✔ Toutes présentes, trois fois chacune : clair, sombre et `prefers-color-scheme`. L'aperçu prend son propre thème avec `data-d-theme` sur `.dc` |
| Ombres | ✔ Une seule `box-shadow`, celle de `.btn.pri` |
| Points de rupture | ✔ 768 et 1 200 px. Champs de 48 px, cibles de 44 px, anneau de focus de 3 px |
| `v-html` / `innerHTML` / `console.` dans `src/` | ✔ Aucun. Le seul `console.error` du code compilé vient de Vue lui-même |
| Liens `javascript:` et `<script>` | ✔ Rendus comme du texte (vérifié à la main et par les tests) |
| `limits.js` | ✔ Seule source des limites ; comptage en points de code |
| Envoi | ✔ `POST ?wait=true`, `allowed_mentions {parse: []}`, pas de double envoi, brouillon conservé. Codes 400, 401/404, 413 et 429 et erreur réseau traités |
| Confidentialité du lien | ✔ Jamais dans le brouillon, la console ni les erreurs ; le jeton est retiré des messages de Discord ; le lien n'est affiché que tronqué |
| Version | ✔ `VERSION`, `package.json` et `package-lock.json` valent 0.2.0 ; le code compilé affiche « Version 0.2.0 » |
| CSP | ✔ Aucune origine ajoutée. `img-src https:` couvre les avatars |
| Performances de l'analyseur | ✔ Textes piégés de 2 000 caractères traités en moins de 15 ms |

Les correctifs de la revue précédente sont en place :
- La réserve de la barre est sur `.app`.
- Les titres du message sont rendus en `div.h1` / `div.h2` / `div.h3`.
- Le focus est géré à l'arrivée et au retour d'écran.
- Les bandeaux ont un titre en gras.
- L'erreur 400 est expliquée en français.
- L'assistant de lien n'a plus de second `.pri`.
- Les langages ont un libellé clair.
- Les onglets ont maintenant des `tabpanel`.

**Non vérifié :**
- Je n'ai pas pu ouvrir le site dans un navigateur : Chromium ne démarre pas dans l'atelier, il manque des bibliothèques système. Les mises en page de 320 à 1 440 px ont donc été vérifiées en lisant le CSS.
- En relançant `construire-archive.sh`, j'ai **remplacé les ZIP v0.2.0 de `dist/`**. Ce dossier est ignoré par git, mais les ZIP ne sont pas reproductibles à l'octet près (horodatages). Il faut donc les reconstruire avant la livraison et recalculer leurs empreintes (voir point 1).

## Point bloquant

### 1. `docs/avancement/lot-2.md` : chiffres faux, empreintes périmées, jargon
- **Tests :** le document annonce « 153 réussis, 0 échec, 0 ignoré (9 fichiers de tests) ». On en compte aujourd'hui **163 dans 10 fichiers**, car `reserve-barre.test.js` et d'autres cas ont été ajoutés après. Le critère « résultats chiffrés reportés fidèlement » n'est pas rempli.
- **Empreintes SHA-256 :** elles ont été calculées avant les derniers correctifs (2b6f46f, 16aecf2, 4409ba0 ont changé `public/`). Elles ne correspondent donc à aucune archive qui contient la version actuelle.
- **Jargon :** la section « Pied de page et barre collante » parle de `.bar`, `.app`, `.foot`, `env(safe-area-inset-bottom)`, `.why` et `#/envoi`, ce qui est contraire au critère « en français simple, sans jargon ». Elle présente aussi comme un « contrôle manuel » un rendu qui n'a pas pu être vu dans un navigateur.
- `docs/recette/lot-3-revue.md` reprend aussi « 153 réussis » ; ce document interne est moins grave.

## Points mineurs

2. **Barre d'outils et maquette :**
   - Il manque `role="toolbar"` et `aria-label="Mise en forme du texte"` sur `.tb`.
   - Les groupes s'appellent « Titres », « Listes », « Code » au lieu de « Titres et petit texte », « Listes et citation », « Code et lien ».
   - Les boutons s'appellent « Titre 1 » au lieu de « Titre niveau 1 ».
   - Le nom accessible ne contient pas le texte visible (« H1 » → « Titre 1 »), ce qui gêne la commande vocale (WCAG 2.5.3).
3. **Lien masqué avec crochets :** l'assistant écrit `[voir \[doc\]](https://ex.fr)`, mais l'expression `LIEN_MASQUE` ne reconnaît pas les crochets échappés. L'aperçu affiche alors `[voir [doc]](` puis l'adresse en lien brut, puis `)`.
4. **Lien et explication du bouton :**
   - Un lien de webhook collé sans `https://` (`discord.com/api/webhooks/…`) est refusé, alors que la maquette `editeur-mobile.html` le montre comme « Lien valide ».
   - Le `.why` dit « Le texte dépasse 2 000 caractères : raccourcissez-le. » alors que la maquette donne l'écart (« dépasse de 143 caractères… le bouton se réactive dès que… »).
5. **Petits écarts de style :**
   - `Pastille.vue` utilise `:style` pour la taille au lieu d'une classe.
   - `editeur.css` emploie `var(--font-serif, serif)`, une variable qui n'existe pas (c'est `--font-titre`).
6. **Charte (§7.4 et notes de la version 1.6) :**
   - Elle annonce cinq feuilles importées par `main.css` ; il y en a six, avec `editeur.css`.
   - Elle cite `<main class="page">` dans `App.vue`, qui n'existe plus.
7. **Accessibilité et textes des écrans :**
   - Après un envoi réussi, le focus va sur le titre masqué « Résultat de l'envoi ». Le lecteur d'écran n'annonce pas forcément « Message envoyé ».
   - La confirmation « Repartir d'un message vide ? » ne dit pas que le lien du webhook sera aussi vidé.
8. **Réserve fixe de 190 px sous la barre :** elle suffit avec la taille de texte par défaut, mais pas si l'utilisateur agrandit le texte de son téléphone. Le pied de page repasserait alors sous la barre. Il faudrait mesurer la hauteur réelle de la barre.

## Points forts
- L'analyseur produit un arbre de jetons rendu avec `h()`, sans aucun HTML injecté. Les liens sont limités à http(s).
- Une seule règle, `raisonIndisponible`, décide si le bouton principal est disponible.
- Les tests de confidentialité sont complets : stockage, console, adresse de la page et messages affichés.
- Le CSS est bien découpé et documenté, fidèle à la charte (une seule ombre, couleurs uniquement en variables).
- La fenêtre de confirmation est accessible : `alertdialog`, focus piégé, Échap, retour du focus.
