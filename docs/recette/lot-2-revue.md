# Revue du lot 2 : « Lot 1 — Validation des maquettes (carte blanche design) »

**Verdict : approuvé.** Aucun point bloquant. Il reste cinq corrections mineures.

## Ce que j'ai vérifié

J'ai lu les 6 commits (`main..HEAD`), tous préfixés `docs:`, puis le diff complet. J'ai lancé les deux scripts du lot et j'ai écrit mes propres mesures. Elles tournent dans Chromium sans interface (Playwright de l'atelier), dans un dossier temporaire hors du dépôt.

| Contrôle | Résultat |
|---|---|
| Fichiers modifiés hors de `docs/` | Seulement `tests/maquettes/contrastes.mjs` et `tests/maquettes/coherence.mjs` (autorisés). Ni le cahier des charges ni le code ne sont modifiés. Le dernier commit ne touche aucune maquette HTML. |
| `node tests/maquettes/coherence.mjs` | ✓ 13 pages, 1 059 valeurs de variables identiques à la charte. Aucun lien cassé ni ancre absente. Pied de page identique partout. `index.html` a un lien vers chaque page. |
| `node tests/maquettes/contrastes.mjs` | 1 échec connu et documenté : `--acc` sur `--bg` clair, 4,46:1. J'ai vérifié qu'aucune maquette ne l'emploie : `color:var(--acc)` ne sert qu'au logotype, posé sur `--sf`. J'ai recalculé à la main deux ratios (par exemple blanc sur `#B0581A` = 4,93:1) : ils sont exacts. |
| Cibles tactiles (mes mesures) | **0 cible sous 44 × 44 px et 0 champ sous 48 px** dans les 13 pages, zones repliables ouvertes. Pages mobile mesurées à 320, 360, 480 et 1 280 px ; les trois pages tablette et ordinateur à 320, 700, 767, 768, 820, 1 024, 1 199, 1 200 et 1 440 px. |
| Défilement horizontal | Aucun, à toutes ces largeurs. |
| Sélecteur ◐ ☀ ☾ | Clair ↔ sombre fonctionne dans les 13 pages. Le mode Automatique suit bien le réglage clair ou sombre du système. |
| Contraste réel de chaque texte (clair et sombre ; aperçu en « Comme le site », Discord clair et Discord sombre) | 0 échec, sauf le **spoiler masqué** (illisible exprès, et documenté). Aucun texte sous 12 px. |
| `<script>`, ressources externes, glisser-déposer | Aucun. Pas de `draggable`. La seule animation (le rond de « vérification en cours ») respecte `prefers-reduced-motion`. |
| Identifiants en double, références ARIA cassées, `lang` | Aucun identifiant en double, aucune référence cassée, `lang="fr"` partout. |
| Mise en page tablette et ordinateur | Sous 768 px : seul le message de renvoi vers le mobile s'affiche. À 768 et 1 024 px : deux colonnes. À 1 440 px : mise en page large avec le sommaire. L'aperçu reste collé en haut (`sticky`, 76 px) après le défilement, et le bloc d'envoi reste visible. |
| Confirmation « Enregistrer la modification » | La boîte s'ouvre bien en plein écran à 320, 360 et 1 024 px. « Annuler » et « Oui, modifier » sont visibles, cliquables et font au moins 44 px. |
| Messages suivis (4 fichiers) | Aucun bouton ni lien « Renvoyer », « Envoyer », « Dupliquer vers », « Supprimer le message » ou « Supprimer sur Discord ». Les seuls « Dupliquer » et « Supprimer » visent un embed ou un champ dans l'éditeur, ce qui est attendu. |

## Critères des tâches

- **Charte et état des lieux** : ✓. Elle contient les variables du site et de l'aperçu Discord en clair et en sombre, les contrastes à deux décimales avec seuil et verdict dans les deux thèmes, les règles (44 px, 48 px, focus, pas de glisser-déposer, sélecteurs natifs), les composants avec leurs classes et les trois points de rupture. L'état des lieux couvre toutes les exigences d'interface et recense les cibles de moins de 44 px, avec fichier et élément.
- **Maquettes mobile** : ✓. L'éditeur montre tous les éléments demandés, y compris le bouton « Vérifier et envoyer » grisé avec son explication. L'aperçu est complet, avec la bascule de l'aperçu seul, le bloc « Comparer » et la mention « Aperçu indicatif ». `installation.html` dit bien « PHP 8.2 ou plus ».
- **Messages suivis (mobile)** : ✓. Liste « 3 / 100 », Modifier, Renommer, Retirer avec sa mention, un élément en erreur, le formulaire complet avec le fil détecté, l'aide téléphone et ordinateur, la vérification avec « Oui, le suivre » et « Non, changer », et les trois erreurs. La modification a le nom et l'avatar en lecture seule (`readonly` et `aria-readonly`), les pièces jointes conservées, les onglets dans la page, un seul bouton principal, la confirmation qui nomme le message, la réussite, deux erreurs et deux modes de repli.
- **Tablette et ordinateur** : ✓ (voir les mesures plus haut).
- **Page d'entrée** : ✓. Mode d'emploi, lien vers chaque maquette, et lien « Toutes les maquettes » sur chaque page.
- **Point d'avancement et grille** : ✓. Les quatre rubriques y sont. La validation est dite bloquante. Le texte dit qu'il n'y a pas d'archive ZIP, ce qui est cohérent avec le §5 du cahier. La grille couvre les 12 écrans, chacun avec un lien et les cases clair et sombre, plus les cinq questions et les trois choix de décision.

## Points mineurs

1. **`charte.md` contient des comptes périmés.**
   - Ligne 6 : « Reste… les pages légales », alors qu'elles sont faites.
   - §2.1 `--wbd` : « déclarée dans les treize pages », mais n'en énumère que onze.
   - §3.5 : « cohérence entre les **onze** maquettes », avec une liste de 11 fichiers, alors que le script en contrôle 13. Le même paragraphe dit « chaque texte des six maquettes ».
   - §7.1 : « les onze + §3 » et « les onze + §7.2 ».
   - §7.2 n'a pas de paragraphe « Version 1.4 » pour `index` et `pages-legales` : la mesure n'apparaît que dans l'historique.
2. **La politique de confidentialité et le mode de repli se contredisent en apparence.** `pages-legales.html` dit « Le contenu d'un message suivi n'est pas stocké chez nous ». Or `modification-mobile.html` et `modification-ordinateur.html` montrent un repli « Nous sommes partis du dernier contenu enregistré sur ce site ». C'est ce que prévoit le cahier, mais on ne dit pas d'où vient ce contenu. Il faut lever l'ambiguïté. Par ailleurs, la rubrique Hébergeur n'a ni l'adresse ni le téléphone d'o2switch : la loi pour la confiance dans l'économie numérique (LCEN) les impose, d'après `docs/cadrage/conformite.md` §3.
3. **Titre principal (`h1`) absent sur six écrans** : `editeur-mobile`, `apercu-mobile`, `bibliotheque-mobile`, `compte-mobile`, `suivis-mobile`, `pages-legales`. Ce n'est pas un échec WCAG strict, mais cela gêne la navigation au lecteur d'écran. La charte doit aussi fixer la règle « un `h1` par écran » pour les lots suivants.
4. **Un peu de jargon dans ce que lit MilFister.**
   - `index.html` : « (768 px et plus) » et « calculés par un script ».
   - `validation.md` : « remplacer `[ ]` par `[x]` ».
   - `docs/avancement/lot-1.md` : « appels depuis un navigateur ».
   - Le lien « Charte d'identité visuelle » de `index.html` pointe vers un fichier `.md`, peu lisible sur téléphone.
5. **`contrastes.mjs --strict` échoue toujours** (code 1), à cause de la paire interdite connue. L'option ne peut donc pas servir de garde-fou.
