# Revue du lot 2 : « Lot 1 — Validation des maquettes (carte blanche design) »

**Verdict : approuvé.** Je n'ai trouvé aucun point bloquant. Il reste quatre corrections mineures.

## Ce que j'ai vérifié

- J'ai lu les 18 commits de `main..HEAD`. Tous sont préfixés `docs:`, sauf un commit `test:` qui ajoute un script dans `tests/`.
- J'ai lu le diff complet, et en détail les deux derniers commits, qui traitent les retours de la revue précédente.
- J'ai lancé les scripts du dépôt.
- J'ai écrit mes propres mesures Chromium, dans un dossier temporaire hors du dépôt.

| Contrôle | Résultat |
|---|---|
| Fichiers hors de `docs/` | Seulement `tests/maquettes/*.mjs` : ce sont des scripts de vérification, qui ne partent pas chez l'hébergeur. Le cahier des charges n'a pas changé. |
| `coherence.mjs` | ✓ 13 pages et 1 059 valeurs de variables identiques à la charte. Aucun lien cassé. Le pied de page est identique partout. Plus aucune ligne « Manquant » ni « À corriger ». |
| `contrastes.mjs` et `--strict` | ✓ 0 paire en échec, code de sortie 0. |
| `charte-alignement.mjs` | ✓ Les 4 écarts relevés par le rapport de tests sont corrigés : §3.1, §3.5, §7.1 et la confirmation du webhook « Annonces ». |
| `<script>`, `http(s)://`, `draggable` | Aucun, dans les 13 pages. |
| Cibles tactiles (mes mesures) | Aucune cible de moins de 44 px à 320, 360, 768, 1 024 et 1 440 px, en clair et en sombre, avec les zones repliables ouvertes. Les champs font 48 px. Le seul champ mesuré à 46 px est le sélecteur de fichier transparent, posé sur un `label` de 48 px : la cible réelle fait bien 48 px. |
| Défilement horizontal | Aucun à ces largeurs, ni à 767 px. |
| Sélecteur ◐ ☀ ☾ | Il fait 44 × 44 px partout. ☾ puis ☀ changent vraiment le fond et le texte dans les 13 pages. |
| Titre `h1` | Un seul `h1` visible par écran. Sur les trois maquettes tablette et ordinateur, sous 768 px, seul le `h1` du renvoi vers la maquette mobile s'affiche. |
| Aperçu collant | `aside.pv` est en `sticky` à 768, 1 024 et 1 440 px. À 1 440 px s'ajoute le sommaire (`nav.rail`). |
| Messages suivis (4 fichiers) | Aucun bouton, lien, résumé ni étiquette contenant « Renvoyer », « Envoyer », « Dupliquer vers », « Supprimer le message » ou « Supprimer sur Discord ». Dans `modification-ordinateur`, il y a trois `.pri` : le renvoi vers la version mobile (visible seulement sous 768 px), le bouton « Enregistrer la modification » et son état « limite dépassée », grisé et expliqué. |
| `installation.html` | « PHP 8.2 ou plus est demandé », dans l'état réussi comme dans l'état refusé. |
| Éditeur mobile | Toutes les commandes demandées sont là. Barre d'outils (Gras, Italique, Souligné, Barré, code, spoiler, liste…), embeds avec toutes leurs sections, ↑↓, fichiers, mentions, dates, options d'envoi, Nouveau message, brouillon, compteurs, et « Vérifier et envoyer » grisé, relié à son explication par `aria-describedby='why'`. |
| Avancement et grille | Les quatre rubriques sont présentes. Le document dit que la validation est bloquante et qu'il n'y a pas d'archive ZIP. La grille couvre 12 écrans, chacun avec son lien relatif et ses cases clair et sombre. Elle pose les cinq questions et finit par les trois choix de décision. |

## Critères des tâches

- **Charte et état des lieux** : ✓. Une réserve mineure : le tableau des pastilles n'indique pas son seuil (point 1).
- **Maquettes mobile** : ✓
- **Messages suivis, mobile** : ✓
- **Tablette et ordinateur** : ✓
- **Page d'entrée** : ✓
- **Point d'avancement et grille** : ✓
- **Tâches de suivi** : ✓
  - Comptes de pages à jour.
  - Mode de repli et hébergeur.
  - `h1` sur chaque écran.
  - Jargon retiré.
  - `--strict` utilisable.
  - Alignement sur le script de contrastes : il reste une incohérence (point 1).
  - Avertissement à la suppression du webhook « Annonces ».

## Points mineurs

1. **`charte.md` §3.3 et §3.5 : l'alignement n'est pas fini.**
   - Le tableau de synthèse du §3.5 a toujours une ligne « **Échec connu** » pour `--acc` sur `--bg` clair. Or la ligne juste en dessous dit maintenant « Paires en échec : 0 », et §3.1 dit « usage interdit (documenté) ».
   - Le tableau des pastilles (§3.3) n'a toujours pas de colonne « Seuil ». La lecture ne donne le seuil d'aucune pastille, alors que le critère demande « le seuil visé et le verdict pour chaque paire ».
2. **`bibliotheque-mobile.html` : le compte de la confirmation « Événements » est faux.** Elle annonce « 1 message suivi (« Horaires du serveur ») ». Or « Planning tournoi » utilise aussi ce webhook : c'est écrit dans `suivis-mobile.html` et `suivis-ordinateur.html`. Il y a donc 2 messages suivis concernés.
3. **`index.html` : deux phrases maladroites, déjà relevées et pas corrigées.** MilFister les lira.
   - « Essayez les écrans larges sur une tablette (une tablette ou un écran d'ordinateur) ou un ordinateur » : la parenthèse répète la phrase.
   - « Contrastes vérifiés dans les deux thèmes, vérifiés un par un. » : « vérifiés » est répété.
4. **`docs/avancement/lot-1.md` : « MilForge t'envoie le lien de l'aperçu ».** D'après le rapport de tests, l'aperçu ne sert pas `docs/maquettes/`. Il vaut mieux écrire « un lien vers les maquettes, ou les fichiers », comme le fait déjà `validation.md`.

## Remarques sans correction demandée

- `index.html` vouvoie, alors que `validation.md` et `lot-1.md` tutoient MilFister. Le mélange est acceptable, mais on pourrait harmoniser.
- `installation.html` n'a pas de pied de page légal. C'est justifié dans la charte.
