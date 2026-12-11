# Revue du lot 2 : « Lot 1 — Validation des maquettes (carte blanche design) »

**Verdict : approuvé.** Aucun point bloquant. Il reste trois corrections mineures.

## Ce que j'ai vérifié

J'ai lu les 12 commits de `main..HEAD`, tous préfixés `docs:`, puis le diff complet. J'ai lancé les deux scripts du lot. J'ai aussi écrit mes propres mesures, dans un dossier temporaire hors du dépôt, avec Chromium sans interface.

| Contrôle | Résultat |
|---|---|
| Fichiers modifiés hors de `docs/` | Seulement `tests/maquettes/contrastes.mjs` et `tests/maquettes/coherence.mjs`, ce qui est autorisé. Le cahier des charges n'a pas bougé. |
| `node tests/maquettes/coherence.mjs` | ✓ 13 pages, 1 059 valeurs de variables identiques à la charte. Aucun lien cassé. Le pied de page est identique partout. `index.html` a un lien vers chaque page. Plus aucune ligne « Manquant » ni « À corriger ». |
| `node tests/maquettes/contrastes.mjs` et `--strict` | 0 échec, code de sortie 0. La paire `--acc` sur `--bg` clair est marquée « usage interdit (documenté) ». J'ai vérifié que `color:var(--acc)` ne sert qu'à `.brand i`, posé sur `--sf`. |
| Cibles tactiles et champs | 0 cible sous 44 × 44 px dans les 13 pages, zones repliables ouvertes, à 320, 360, 768, 1 024 et 1 440 px, en clair et en sombre. Les champs sont tous à 48 px ou plus. |
| Défilement horizontal | Aucun, à toutes ces largeurs, y compris 700 et 767 px pour les maquettes tablette et ordinateur. |
| Sélecteur ◐ ☀ ☾ | Le fond et le texte changent réellement dans les 13 pages. |
| Bascule de l'aperçu seul | Elle fonctionne dans `apercu-mobile`, `modification-mobile`, `ordinateur` et `modification-ordinateur` : avec le site en sombre, « Discord clair » garde bien l'aperçu clair. |
| `<script>`, ressources externes, `draggable` | Aucun. Aucun `outline:none`. Le focus (3 px `--foc`) est présent partout. |
| Titre `h1` | Un seul `h1` visible par écran, à chaque largeur. |
| Tablette et ordinateur | Sous 768 px, seul le renvoi vers la maquette mobile s'affiche. À 768 et 1 024 px, deux colonnes avec l'aperçu `sticky`. À 1 440 px, mise en page large avec le sommaire. |
| Messages suivis (4 fichiers) | Aucun libellé de bouton, de lien, de résumé ou d'étiquette contenant « Renvoyer », « Envoyer », « Dupliquer vers », « Supprimer le message » ou « Supprimer sur Discord ». Le seul « envoyé » est dans un message d'erreur. |
| `installation.html` | « PHP 8.2 ou plus est demandé », en état réussi (8.5) et en état refusé (8.1). |

## Critères des tâches

- **Charte et état des lieux** : ✓.
  - Variables du site et de l'aperçu Discord, en clair et en sombre.
  - Contrastes à deux décimales, avec le seuil et le verdict, dans les deux thèmes.
  - Règles d'usage : 44 et 48 px, focus, pas de glisser-déposer, sélecteurs natifs.
  - Composants avec leurs classes, trois points de rupture.
  - État des lieux complet, et §7.2 qui recense les cibles de moins de 44 px.
- **Maquettes mobile** : ✓.
  - L'éditeur montre tout ce qui est demandé : onglets, barre d'outils complète, embeds repliables avec toutes leurs sections, ↑↓, fichiers, mentions, case cochée par défaut, dates, options, Nouveau message, brouillon, compteurs, et « Vérifier et envoyer » grisé avec `aria-describedby` vers l'explication.
  - L'aperçu montre un message complet, la bascule de l'aperçu seul, la comparaison clair et sombre, et la mention « Aperçu indicatif ».
- **Messages suivis (mobile)** : ✓.
  - `suivis-mobile` : liste « 3 / 100 » ; Modifier, Renommer, Retirer avec sa mention ; un élément en erreur ; le formulaire complet avec le fil détecté ; l'aide sur téléphone et sur ordinateur ; la vérification avec « Oui, le suivre » et « Non, changer » ; les trois erreurs en français.
  - `modification-mobile` : nom et avatar en `readonly` et `aria-readonly`, avec leur explication ; pièces jointes conservées ; onglets Éditer et Aperçu ; un seul bouton principal ; confirmation qui nomme le message ; réussite, erreurs et deux modes de repli.
- **Tablette et ordinateur** : ✓. Voir les mesures plus haut. `modification-ordinateur` n'a qu'un bouton actif, « Enregistrer la modification ». Le second exemplaire est l'état « limite dépassée », grisé et expliqué.
- **Page d'entrée** : ✓.
- **Point d'avancement et grille** : ✓.
  - Le point d'avancement a les quatre rubriques. Il dit que la validation est bloquante et qu'il n'y a pas d'archive ZIP, ce qui est conforme au §5 du cahier.
  - La grille couvre 12 écrans, chacun avec son lien et les cases clair et sombre. Elle pose les cinq questions et propose les trois choix de décision.
- **Tâches de suivi de la revue précédente** : traitées.
  - Comptes « treize pages » mis à jour.
  - Mode de repli cohérent avec la confidentialité, hébergeur complet (adresse et téléphone).
  - `h1` sur chaque écran.
  - Jargon retiré.
  - `--strict` utilisable.

## Points mineurs

1. **`charte.md` n'est plus alignée sur la sortie du script de contrastes.** Elle se présente comme le résultat de `contrastes.mjs`, mais le dernier commit a changé ce que le script affiche sans mettre la charte à jour.
   - §3.1 affiche encore « 4,46:1 — **ÉCHEC** », alors que le script affiche « usage interdit (documenté) ».
   - La fin du §3.5 dit « Paires en échec : 1 », alors que le script dit « Paires en échec : 0 ».
   - Le tableau des pastilles (§3.3) n'a pas de colonne « Seuil ». Le seuil de 3:1 n'apparaît que dans la phrase de lecture.
   - §7.1, ligne « Bouton d'action principal toujours accessible » : la barre de `envoi-mobile.html` y est citée comme « Envoyer sur « Annonces » › ». Le vrai libellé est « Envoyer le message › ».
   - §8, version 1.4 : « les onze maquettes ont un bandeau « Toutes les maquettes » ». Il y en a douze.
2. **Les confirmations de suppression de webhook de `bibliotheque-mobile.html` contredisent les données d'exemple et la charte.**
   - Le §7.1 de la charte affirme que la confirmation « prévient qu'un message suivi lié ne pourra plus être modifié ».
   - Or celle du webhook « Annonces » ne dit rien, alors que « Règlement » utilise ce webhook.
   - Celle du webhook « Événements » parle d'« 1 message suivi (« Horaires du serveur ») ». Or « Planning tournoi » utilise aussi ce webhook : il y en a donc 2.
   - C'est justement le genre d'avertissement que MilFister doit pouvoir juger pendant la validation.
3. **Deux phrases maladroites dans `index.html`**, que MilFister lira :
   - « Essayez les écrans larges sur une tablette (une tablette ou un écran d'ordinateur) ou un ordinateur » : la parenthèse répète la phrase.
   - « Contrastes vérifiés dans les deux thèmes, vérifiés un par un. » : « vérifiés » est répété.

## Remarques sans correction demandée

- `installation.html` n'a pas de pied de page légal. C'est justifié dans la charte (l'installation précède l'ouverture du site) et le numéro de version y est bien affiché.
- Dans le mode désactivé, le bouton garde la classe `.pri` dans `editeur-mobile`, `ordinateur` et `modification-ordinateur`, mais pas dans `modification-mobile`. Le rendu est identique, car `.btn[aria-disabled=true]` l'emporte. Dans le code Vue, il faudra harmoniser.
