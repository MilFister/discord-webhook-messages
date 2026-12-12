# Contrastes et finitions visuelles — v1.0

Lot 8 (« Légal, sécurité, version finale et recette »), étape « Finitions visuelles et contrastes WCAG AA dans les deux thèmes ».
Références : critères 8 (aucun flash de thème), 10 (écrans lisibles et contrastés dans les deux thèmes), 11 (maquettes respectées) et 29 (zones tactiles de 44 px, pas de glisser-déposer) du cahier des charges ; charte `docs/maquettes/charte.md` (§2 couleurs, §3 contrastes, §4 règles d'usage).

## 1. Résultat

- **Toutes les paires texte/fond et tous les composants d'interface atteignent 4,5:1 (texte) ou 3:1 (composants, focus)**, dans le thème clair et dans le thème sombre, sur le site (pages légales et pied de page compris) et dans `install.php`.
- **Aucune couleur de la charte n'a été modifiée** : toutes les couleurs de `variables.css` (et celles reprises dans `install.php`) passaient déjà. Les écarts trouvés ne venaient pas des couleurs mais de **constructions** qui les dégradaient ou ne suffisaient pas : des opacités dans `install.php`, des points de couleur d'embed sans contour en thème sombre, un lien sans zone de 44 px et deux ombres de sélection hors charte (§4).
- Le contrôle est **automatique** : `frontend/tests/unit/contrastes.test.js` lit les variables des deux thèmes et échoue si une paire passe sous son seuil. Un second fichier, `frontend/tests/unit/theme-sans-flash.test.js`, garde l'absence de flash de thème.

## 2. Méthode

- **Formule** : luminance relative et rapport de contraste de WCAG 2.1 (critère 1.4.3 pour le texte, 1.4.11 pour les composants d'interface et le focus). Les rapports sont **tronqués** (jamais arrondis) à deux décimales, comme dans la charte : 4,496 s'affiche 4,49 et échoue face à 4,5. La comparaison du test se fait sur la valeur exacte.
- **Seuils** : 4,5:1 pour tout texte (la règle du « grand texte » n'est pas invoquée, comme dans la charte) ; 3:1 pour les bordures de champ, le contour de focus, les états sélectionnés, les interrupteurs, les jauges et les pastilles. Les filets `--line` sont **décoratifs** : l'information n'y passe jamais (elle passe par la bordure `--bd` des contrôles, le texte, l'icône). Ils sont mesurés sans seuil.
- **Sources lues par le test** : `frontend/src/styles/variables.css` (trois mécanismes : `:root`, `:root[data-theme='dark']` et, sans JavaScript, `@media (prefers-color-scheme: dark)` sur `:root:not([data-theme])`) et `src/Install/views/style.css` (`:root`, `:has(#th-dark:checked)` et `:has(#th-auto:checked)` sous `@media`). Le test vérifie que les trois mécanismes portent **les mêmes valeurs** et qu'`install.php` reprend **exactement** les couleurs du site.
- **Paires** : listées une à une dans `frontend/tests/unit/contrastes-lib.js`, d'après les règles réelles des composants. En plus, le test **relit chaque règle CSS** qui pose `color: var(--x)` et `background: var(--y)` ensemble et vérifie 4,5:1 : une nouvelle règle fautive est attrapée sans toucher à la liste.
- **Gardes** : toute variable utilisée existe dans les deux thèmes ; aucune couleur écrite en dur hors des exceptions de la charte §2.3 (sept pastilles, coche et rond blancs, avatar, aperçu Discord) ; aucune opacité autre que `0` (cases natives invisibles posées sur leur `<label>`) ; aucune transition de couleur ; une seule ombre (celle du bouton principal).
- **Limite de la méthode** : l'atelier n'a pas de navigateur. Les contrastes sont **calculés** à partir des feuilles de style, pas mesurés sur un rendu (la charte §3 a été mesurée dans un navigateur à l'étape des maquettes). Les zones tactiles sont contrôlées par les hauteurs minimales fixées dans le CSS, les seules fiables sans rendu. Une vérification visuelle sur l'aperçu reste à faire par MilFister à la recette (§7).

## 3. Paires vérifiées

Lecture : « **Clair** » et « **Sombre** » donnent le rapport dans chaque thème. Les rapports « avant » et « après » de ces paires sont **identiques** : aucune variable n'a changé. Les éléments dont le rapport a changé sont au §4.

### 3.1 Site : texte, bandeaux, composants et focus

| Réf. | Paire (texte ou composant / fond) | Usage | Seuil | Clair | Sombre |
|---|---|---|---|---|---|
| T01 | `--ink` / `--bg` | Corps de page | 4,5:1 | 14,88:1 — réussi | 16,16:1 — réussi |
| T02 | `--ink` / `--sf` | Cartes, champs, barre du haut, pages légales (.doc) | 4,5:1 | 16,46:1 — réussi | 14,68:1 — réussi |
| T03 | `--ink` / `--sf2` | Onglets du sommaire légal, .lnk, .how, thème, en-têtes de tableau légal | 4,5:1 | 13,62:1 — réussi | 16,71:1 — réussi |
| T04 | `--mut` / `--bg` | Pied de page .foot et ses liens, .hint, .diff dt, .hello small | 4,5:1 | 6,15:1 — réussi | 8,57:1 — réussi |
| T05 | `--mut` / `--sf` | Aides, compteurs, .doc .upd, ::placeholder des champs | 4,5:1 | 6,80:1 — réussi | 7,78:1 — réussi |
| T06 | `--mut` / `--sf2` | Onglets inactifs, interrupteur de thème, bouton grisé, choix indisponible | 4,5:1 | 5,63:1 — réussi | 8,86:1 — réussi |
| T07 | `--mut` / `--accs` | Aide dans une zone teintée accent | 4,5:1 | 5,67:1 — réussi | 6,72:1 — réussi |
| T08 | `--ink` / `--accs` | Option cochée (.opt), survol du sommaire | 4,5:1 | 13,72:1 — réussi | 12,68:1 — réussi |
| T09 | `--mut` / `--bads` | Aide à l’intérieur de la zone sensible (.zone .hint, .zone .chk small) | 4,5:1 | 5,73:1 — réussi | 7,25:1 — réussi |
| T10 | `--ink` / `--wars` | Texte courant dans un bandeau d’avertissement (.warn) | 4,5:1 | 14,57:1 — réussi | 11,73:1 — réussi |
| T11 | `--mut` / `--wars` | Aide dans un bandeau d’avertissement | 4,5:1 | 6,02:1 — réussi | 6,21:1 — réussi |
| T12 | `--mut` / `--oks` | Aide dans un bandeau de réussite | 4,5:1 | 5,86:1 — réussi | 6,63:1 — réussi |
| B01 | `--onacc` / `--acc` | Bouton principal .btn.pri, onglet de bibliothèque actif, étape courante de l’installeur | 4,5:1 | 4,93:1 — réussi | 8,01:1 — réussi |
| B02 | `--acc` / `--sf` | Mot « Messages » du logotype, accent en texte sur carte | 4,5:1 | 4,93:1 — réussi | 7,17:1 — réussi |
| B03 | `--acci` / `--bg` | Liens .link et .lnkrow sur le fond de page | 4,5:1 | 7,63:1 — réussi | 10,73:1 — réussi |
| B04 | `--acci` / `--sf` | Liens .lnkrow, .lien-contact et .link sur carte, pages légales | 4,5:1 | 8,44:1 — réussi | 9,74:1 — réussi |
| B05 | `--acci` / `--sf2` | Lien sur un fond de groupe | 4,5:1 | 6,98:1 — réussi | 11,09:1 — réussi |
| B06 | `--acci` / `--accs` | .btn.yes, .chip, .note.in, .tag.cur, onglet principal courant, avatar | 4,5:1 | 7,03:1 — réussi | 8,42:1 — réussi |
| B07 | `--bad` / `--sf` | .btn.dng, compteur dépassé, message d’erreur, .zone .btn, .etat .badv | 4,5:1 | 6,53:1 — réussi | 7,29:1 — réussi |
| B08 | `--bad` / `--bg` | Message d’erreur sur le fond de page | 4,5:1 | 5,90:1 — réussi | 8,03:1 — réussi |
| B09 | `--ok` / `--sf` | .etat .good, compteurs conformes | 4,5:1 | 7,09:1 — réussi | 8,62:1 — réussi |
| B10 | `--mut` / `--sf2` | Bouton désactivé (aria-disabled, [disabled]) : texte --mut sur fond --sf2 | 4,5:1 | 5,63:1 — réussi | 8,86:1 — réussi |
| B11 | `--bad` / `--bads` | Bouton « supprimer » ouvert (details.conf[open] > summary) | 4,5:1 | 5,50:1 — réussi | 6,80:1 — réussi |
| B12 | `--acci` / `--bads` | Lien dans la zone sensible (.zone .lnk-danger) | 4,5:1 | 7,11:1 — réussi | 9,08:1 — réussi |
| N01 | `--oki` / `--oks` | .note.ok, .chip.tag.ok, .okt, .tag.ok, pastille de contrôle réussi | 4,5:1 | 8,91:1 — réussi | 10,35:1 — réussi |
| N02 | `--badi` / `--bads` | .note.er, .why, .cf, .zone, .chip.er, pastille ✖ | 4,5:1 | 9,03:1 — réussi | 10,12:1 — réussi |
| N03 | `--wari` / `--wars` | .note.wa, .warn, pastille ! d’avertissement | 4,5:1 | 9,11:1 — réussi | 9,84:1 — réussi |
| N04 | `--acci` / `--accs` | .note.in, .chip | 4,5:1 | 7,03:1 — réussi | 8,42:1 — réussi |
| N05 | `--badi` / `--sf` | Titre et texte d’une boîte de confirmation (.dlg .cf sur fond --sf) | 4,5:1 | 10,72:1 — réussi | 10,86:1 — réussi |
| N06 | `--ink` / `--sf2` | .note par défaut, .okt.non | 4,5:1 | 13,62:1 — réussi | 16,71:1 — réussi |
| F01 | `--foc` / `--bg` | Anneau de focus sur le fond de page | 3:1 | 5,25:1 — réussi | 8,31:1 — réussi |
| F02 | `--foc` / `--sf` | Anneau de focus sur une carte, un champ, une barre | 3:1 | 5,81:1 — réussi | 7,55:1 — réussi |
| F03 | `--foc` / `--sf2` | Anneau de focus sur un groupe (onglets, thèmes, sommaire légal) | 3:1 | 4,81:1 — réussi | 8,60:1 — réussi |
| F04 | `--foc` / `--accs` | Anneau de focus sur une option cochée, un bouton .yes | 3:1 | 4,84:1 — réussi | 6,52:1 — réussi |
| F05 | `--foc` / `--bads` | Anneau de focus dans la zone sensible | 3:1 | 4,90:1 — réussi | 7,04:1 — réussi |
| F06 | `--foc` / `--wars` | Anneau de focus dans un bandeau d’avertissement | 3:1 | 5,14:1 — réussi | 6,03:1 — réussi |
| F07 | `--foc` / `--oks` | Anneau de focus dans un bandeau de réussite | 3:1 | 5,01:1 — réussi | 6,44:1 — réussi |
| U01 | `--bd` / `--sf` | Bordure des champs et boutons, case radio vide, piste d’interrupteur éteint | 3:1 | 3,68:1 — réussi | 3,85:1 — réussi |
| U02 | `--bd` / `--bg` | Bordure des champs et boutons sur le fond de page, lien « installation » | 3:1 | 3,33:1 — réussi | 4,24:1 — réussi |
| U03 | `--bd` / `--sf2` | Bordure d’un bouton grisé ou posé sur un groupe | 3:1 | 3,04:1 — réussi | 4,39:1 — réussi |
| U04 | #FFFFFF / `--bd` | Rond blanc d’un interrupteur éteint sur sa piste | 3:1 | 3,68:1 — réussi | 4,31:1 — réussi |
| U05 | `--onacc` / `--acc` | Rond d’un interrupteur allumé sur sa piste | 3:1 | 4,93:1 — réussi | 8,01:1 — réussi |
| U06 | `--acc` / `--sf` | Interrupteur allumé, radio cochée, bordure d’état sélectionné sur carte | 3:1 | 4,93:1 — réussi | 7,17:1 — réussi |
| U07 | `--acc` / `--sf2` | Bordure de l’onglet ou du choix sélectionné face au groupe | 3:1 | 4,08:1 — réussi | 8,16:1 — réussi |
| U08 | `--acc` / `--accs` | Radio cochée et bordure sur le fond teinté de l’option choisie (.opt) | 3:1 | 4,11:1 — réussi | 6,19:1 — réussi |
| U09 | `--pb` / `--bg` | Bordure 2 px du bouton principal | 3:1 | 14,88:1 — réussi | 10,73:1 — réussi |
| U10 | `--acc` / `--bg` | Remplissage du bouton principal face au fond de page | 3:1 | 4,46:1 — réussi | 7,89:1 — réussi |
| U11 | `--bad` / `--bads` | Bordure de la zone sensible et de la confirmation | 3:1 | 5,50:1 — réussi | 6,80:1 — réussi |
| U12 | `--bad` / `--sf` | Bordure d’un champ en erreur, d’un bouton dangereux, d’un suivi en erreur | 3:1 | 6,53:1 — réussi | 7,29:1 — réussi |
| U13 | `--wbd` / `--bg` | Bordure du bloc d’avertissement .warn et de la pastille ! | 3:1 | 3,29:1 — réussi | 8,58:1 — réussi |
| U14 | `--wbd` / `--wars` | Bordure de la pastille ! sur son fond d’avertissement | 3:1 | 3,22:1 — réussi | 6,22:1 — réussi |
| U15 | `--ok` / `--oks` | Bordure de la pastille ✔ sur son fond de réussite | 3:1 | 6,11:1 — réussi | 7,35:1 — réussi |
| U16 | `--ok` / `--sf2` | Remplissage de la jauge de limite | 3:1 | 5,87:1 — réussi | 9,82:1 — réussi |
| U17 | `--bad` / `--sf2` | Remplissage de la jauge de limite dépassée | 3:1 | 5,40:1 — réussi | 8,30:1 — réussi |
| D01 | `--line` / `--bg` | Filets et cartes : décoratifs, l’information ne passe pas par eux | — | 1,31:1 — décoratif | 1,54:1 — décoratif |
| D02 | `--line` / `--sf` | Filets dans une carte : décoratifs | — | 1,45:1 — décoratif | 1,40:1 — décoratif |

Les paires T et B couvrent : corps de page, cartes, **pages légales** (`.doc`, `.toc a`, `.upd`, `.lien-contact`, `.table-legal`, `code`), **pied de page** (`.foot`, `.foot a`, `.ver` : `--mut` sur `--bg`, T04), liens (`.link`, `.lnkrow`), pastilles et puces (`.chip`, `.tag`, `.av2`), états succès, erreur, avertissement et information, bouton désactivé (`aria-disabled` et `:disabled`). Les paires F et U couvrent le **focus** et les **composants** (bordures de champ, interrupteurs, états sélectionnés, jauges).

**Règle à garder** : `--acc` en texte seulement sur `--sf` (B02). Sur `--bg` clair (4,46:1), sur `--sf2` ou sur un fond teinté, on prend `--acci`.

### 3.2 `install.php` (mêmes variables, composants locaux de `style.css`)

| Réf. | Paire (texte ou composant / fond) | Usage | Seuil | Clair | Sombre |
|---|---|---|---|---|---|
| I01 | `--mut` / `--bg` | .hint, .mock, .foot, numéro d’étape à venir (.st, .nb) | 4,5:1 | 6,15:1 — réussi | 8,57:1 — réussi |
| I02 | `--mut` / `--sf` | .hint, .ck small, numéro des étapes suivantes (.nb) | 4,5:1 | 6,80:1 — réussi | 7,78:1 — réussi |
| I03 | `--oki` / `--oks` | .tag.ok, .st.done, .bd.ok, .note.ok | 4,5:1 | 8,91:1 — réussi | 10,35:1 — réussi |
| I04 | `--acci` / `--accs` | .tag.cur, .note.in | 4,5:1 | 7,03:1 — réussi | 8,42:1 — réussi |
| I05 | `--wari` / `--wars` | .bd.wa, .tag.wa, .note.wa | 4,5:1 | 9,11:1 — réussi | 9,84:1 — réussi |
| I06 | `--badi` / `--bads` | .bd.ko, .tag.ko, .note.er | 4,5:1 | 9,03:1 — réussi | 10,12:1 — réussi |
| I07 | `--bad` / `--sf` | .err, .ck small.red | 4,5:1 | 6,53:1 — réussi | 7,29:1 — réussi |
| I08 | `--acci` / `--sf` | .ck small a (lien « Ouvrir ce lien ») | 4,5:1 | 8,44:1 — réussi | 9,74:1 — réussi |
| I09 | `--onacc` / `--acc` | .st.cur (numéro de l’étape courante), .btn.pri | 4,5:1 | 4,93:1 — réussi | 8,01:1 — réussi |
| I10 | `--mut` / `--sf2` | Interrupteur de thème (icône), bouton désactivé | 4,5:1 | 5,63:1 — réussi | 8,86:1 — réussi |
| I11 | `--ink` / `--sf2` | .ro (valeur en lecture seule) | 4,5:1 | 13,62:1 — réussi | 16,71:1 — réussi |
| I12 | `--ok` / `--bg` | Trait d’avancement .bl.done | 3:1 | 6,41:1 — réussi | 9,49:1 — réussi |
| I13 | `--bd` / `--bg` | Cercle d’une étape à venir (.st), bordure du bouton de thème | 3:1 | 3,33:1 — réussi | 4,24:1 — réussi |
| I14 | `--bd` / `--sf` | Champs, boutons, puces .nb | 3:1 | 3,68:1 — réussi | 3,85:1 — réussi |

Le test applique aussi à `install.php` les paires des bandeaux, du bouton principal et des bordures de champ du §3.1.

### 3.3 Aperçu Discord (couleurs reproduites : mesurées, non modifiées)

Les couleurs de `apercu-discord.css` reproduisent volontairement Discord : elles n'ont pas été retouchées. Le test vérifie seulement que les palettes figées (`data-d-theme="light"` et `"dark"`) sont identiques à celles de `variables.css`, et que les paires passent. Le seul texte d'interface du site dans ce fichier (`.apercu-comparer .l`, `--mut` sur `--sf`) est couvert par T05.

| Réf. | Paire (texte ou composant / fond) | Usage | Seuil | Clair | Sombre |
|---|---|---|---|---|---|
| A01 | `--d-tx` / `--d-bg` | Texte du message | 4,5:1 | 12,64:1 — réussi | 9,35:1 — réussi |
| A02 | `--d-nm` / `--d-bg` | Nom d’auteur | 4,5:1 | 20,25:1 — réussi | 12,64:1 — réussi |
| A03 | `--d-ts` / `--d-bg` | Horodatage | 4,5:1 | 6,46:1 — réussi | 5,24:1 — réussi |
| A04 | `--d-ln` / `--d-bg` | Lien dans le message | 4,5:1 | 5,91:1 — réussi | 5,52:1 — réussi |
| A05 | `--d-tx` / `--d-em` | Texte d’embed | 4,5:1 | 11,38:1 — réussi | 10,21:1 — réussi |
| A06 | `--d-nm` / `--d-em` | Nom dans l’embed, titre de champ | 4,5:1 | 18,24:1 — réussi | 13,79:1 — réussi |
| A07 | `--d-ln` / `--d-em` | Titre à lien d’embed, mots d’un bloc de code | 4,5:1 | 5,33:1 — réussi | 6,02:1 — réussi |
| A08 | `--d-mu` / `--d-em` | Pied d’embed | 4,5:1 | 7,24:1 — réussi | 7,06:1 — réussi |
| A09 | `--d-mu` / `--d-bg` | Taille de fichier, petit texte | 4,5:1 | 8,03:1 — réussi | 6,47:1 — réussi |
| A10 | `--d-ln` / `--d-fi` | Nom du fichier, @mention et #salon | 4,5:1 | 4,69:1 — réussi | 7,20:1 — réussi |
| A11 | `--d-nm` / `--d-fi` | Badge APP | 4,5:1 | 16,04:1 — réussi | 16,47:1 — réussi |
| A12 | `--d-tx` / `--d-fi` | Code en ligne, dates dynamiques | 4,5:1 | 10,01:1 — réussi | 12,20:1 — réussi |
| A13 | `--d-mu` / `--d-fi` | Taille du fichier joint | 4,5:1 | 6,36:1 — réussi | 8,44:1 — réussi |

### 3.4 Pastilles de couleur d'embed

Couleurs identiques dans les deux thèmes (charte §2.3). La coche blanche doit atteindre 3:1 sur chaque pastille ; la pastille se détache de la carte par une fine bordure `--bd` (3:1) : en thème sombre, la couleur seule n'y suffit pas (colonnes 3 et 4).

| Couleur | Coche blanche (3:1) | Pastille sur la carte `--sf` (clair / sombre) | Anneau `--bd` sur `--sf` (3:1) |
|---|---|---|---|
| orange #C2561A | 4,52:1 | 4,52:1 / 3,67:1 | 3,68:1 / 3,85:1 |
| rouge #C0392B | 5,43:1 | 5,43:1 / 3,06:1 | 3,68:1 / 3,85:1 |
| jaune #B7791F | 3,64:1 | 3,64:1 / 4,57:1 | 3,68:1 / 3,85:1 |
| vert #1B7F4B | 5,01:1 | 5,01:1 / 3,31:1 | 3,68:1 / 3,85:1 |
| bleu #2563B8 | 5,90:1 | 5,90:1 / 2,81:1 | 3,68:1 / 3,85:1 |
| violet #7A3FC4 | 6,29:1 | 6,29:1 / 2,64:1 | 3,68:1 / 3,85:1 |
| gris #5A6070 | 6,28:1 | 6,28:1 / 2,65:1 | 3,68:1 / 3,85:1 |

## 4. Corrections : rapports avant et après

Colonnes « avant » : l'état du dépôt au début de l'étape ; « après » : l'état livré. Dans les lignes « point de couleur », la colonne « après » est le rapport de **l'anneau** `--bd` qui détache désormais le point de la carte (la couleur du point, elle, ne change pas). Pour les lignes d'`install.php`, l'« avant » tient compte de l'opacité (élément posé sur `--sf`).

| Élément | Avant : clair | Avant : sombre | Après : clair | Après : sombre |
|---|---|---|---|---|
| Étapes à venir d’install.php (`.next`, `opacity: .85`) : `--ink` sur `--sf` | 10,27:1 | 10,86:1 | 16,46:1 | 14,68:1 |
| … numéro `.nb` : `--mut` sur `--sf` | 4,71:1 | 6,00:1 | 6,80:1 | 7,78:1 |
| Bouton désactivé d’install.php (`opacity: .5`) : texte `--ink` sur `--sf` | 3,23:1 | 4,67:1 | 5,63:1 | 8,86:1 |
| Bouton principal désactivé d’install.php (`opacity: .5`) : `--onacc` sur `--acc` | 2,14:1 | 2,95:1 | 5,63:1 | 8,86:1 |
| Point de couleur d’embed (`.dot`) rouge sur la carte `--sf` (composant, 3:1) | 5,43:1 | 3,06:1 | 3,68:1 | 3,85:1 |
| Point de couleur d’embed (`.dot`) vert sur la carte `--sf` (composant, 3:1) | 5,01:1 | 3,31:1 | 3,68:1 | 3,85:1 |
| Point de couleur d’embed (`.dot`) bleu sur la carte `--sf` (composant, 3:1) | 5,90:1 | 2,81:1 | 3,68:1 | 3,85:1 |
| Point de couleur d’embed (`.dot`) violet sur la carte `--sf` (composant, 3:1) | 6,29:1 | 2,64:1 | 3,68:1 | 3,85:1 |
| Point de couleur d’embed (`.dot`) gris sur la carte `--sf` (composant, 3:1) | 6,28:1 | 2,65:1 | 3,68:1 | 3,85:1 |
| Point de couleur d’embed (`.dot`) orange sur la carte `--sf` (composant, 3:1) | 4,52:1 | 3,67:1 | 3,68:1 | 3,85:1 |
| Point de couleur d’embed (`.dot`) jaune sur la carte `--sf` (composant, 3:1) | 3,64:1 | 4,57:1 | 3,68:1 | 3,85:1 |

| Correction | Fichier | Ce qui change |
|---|---|---|
| Étapes à venir et bouton désactivé : plus d'opacité | `src/Install/views/style.css` | `.next` perd `opacity: .85` (comme la maquette `installation.html`, charte §3.4) ; `.btn[disabled]` suit la charte §4.3 : fond `--sf2`, texte `--mut`, bordure `--bd`, sans ombre (au lieu de `opacity: .5`, qui donnait 2,14:1 sur le bouton principal en clair). Un composant désactivé est exempté par WCAG, mais ce bouton annonce l'étape : il doit rester lisible. |
| Point de couleur d'embed détaché de la carte | `frontend/src/styles/embeds.css` | `.dot` reçoit `outline: 1px solid var(--bd)`. En sombre, violet, gris et bleu étaient sous 3:1 sur la carte (2,64 à 2,81). La couleur est aussi montrée par les sept pastilles et l'aperçu, et le titre de l'embed est écrit à côté : le contour assure le critère 1.4.11 sans changer la couleur choisie. |
| Lien « Ouvrir ce lien » d'une vérification | `src/Install/views/style.css` | `.ck small a` : sa propre ligne, 44 px de haut (une action ne se cache plus dans une phrase, charte §4.1). |
| Sommaire légal et thème d'`install.php` : état courant en bordure | `frontend/src/styles/legal.css`, `src/Install/views/style.css` | `box-shadow: inset 0 0 0 2px var(--acc)` remplacé par `border: 2px solid transparent` puis `var(--acc)`, comme tous les autres groupes de choix : la seule ombre de l'interface reste celle du bouton principal (charte §4.2). Le test le garde. Aucun contraste ne change (`--acc` sur `--sf`, U06). |

## 5. Zones tactiles, focus et thème

- **44 px** : le test lit la hauteur minimale de `.btn`, `.mainnav a`, `.seg label`, `.chk`, `.sw`, **`.foot a` (44 × 44 px, pied de page)**, **`.toc a` (sommaire des pages légales)**, `.lnkrow` (liens « Licences » et « ↑ Haut de la page »), `.link`, `.biblio-onglets a`, `.opt`, `.rail a`, le sélecteur de thème (44 × 44) et les pastilles (44 × 44), ainsi que ceux d'`install.php`. Aucun glisser-déposer (↑ Monter et ↓ Descendre à la place).
- **Focus visible** : un seul anneau de 3 px en `--foc`, décalé de 2 px, sur `:focus-visible` **et** sur le `<label>` des commandes natives invisibles ; aucune règle ne le supprime. Il atteint 3:1 sur tous les fonds où il peut apparaître : `--bg`, `--sf`, `--sf2`, `--accs`, `--bads`, `--wars`, `--oks` (F01 à F07).
- **Aucun flash de thème** (critère 8) : `theme-init.js` est un script classique, bloquant, dans le `<head>`, **avant** la feuille de style et le module de l'application, dans `frontend/index.html` comme dans `public/index.html` compilé. Il pose `data-theme` de façon synchrone (choix mémorisé, thème du système, valeur invalide, stockage refusé, `matchMedia` absent : sept cas testés). Sans JavaScript, `variables.css` laisse le système décider. Aucune transition ne fait « glisser » les couleurs. `public/theme-init.js` est identique à la source.

## 6. Écarts aux maquettes et justification

| Écart | Maquette | Application | Justification |
|---|---|---|---|
| Point de couleur d'embed cerclé de `--bd` | `editeur-mobile.html` : point sans contour | `outline: 1px solid var(--bd)` | Critère 1.4.11 : en sombre, 3 couleurs sur 7 sont sous 3:1 sur la carte (§4). |
| `install.php` : bouton désactivé en `--sf2` / `--mut` | `installation.html` : bouton `aria-disabled` en `--sf2` / `--mut` | Idem pour `[disabled]` (le bouton reste un vrai `disabled` : il n'envoie rien) | Alignement **sur** la maquette : l'opacité de 50 % était l'écart. |
| `install.php` : étapes à venir non estompées | `installation.html` : puce « À venir » et cartes pleines | `.next` sans opacité, numéro `.nb` en `--mut` | Alignement sur la maquette (charte §3.4). La liste reste un bloc compact : l'écran réel n'affiche que le titre des étapes à venir, pas leur contenu. |
| `install.php` : lien « Ouvrir ce lien » sur sa propre ligne | `installation.html` : pas de lien dans les vérifications | `.ck small a` sur 44 px | Charte §4.1 : aucune action utile cachée dans une phrase. |
| Sommaire légal et thème d'`install.php` : état courant en bordure | Ombre intérieure de 2 px (`pages-legales.html`, `installation.html`) | Bordure de 2 px, même couleur, même épaisseur | Rendu identique ; respecte la règle « une seule ombre » de la charte §4.2 et les autres groupes de choix du site. |
| Lien de contact dans le texte légal (`.lien-contact`) | `pages-legales.html` : lien souligné dans la phrase | Idem, sans zone de 44 px | Charte §4.1 : un lien dans une phrase n'est pas une cible tactile ; l'adresse a aussi son bouton ✉ de 44 px dans la section Contact. |
| Aperçu Discord inchangé | `apercu-mobile.html` | Couleurs reproduites à l'identique | Demande de MilFister : l'aperçu imite Discord. Ses paires passent (§3.3). |
| Pastilles claires ou foncées selon le thème | `charte.md` §2.3 | Couleurs inchangées | Ce sont les couleurs **envoyées à Discord** : elles ne s'adaptent pas au thème du site. Le contour `--bd` assure le contraste du composant. |

Aucun autre écart relevé : les règles du sommaire, des sections `.doc`, des tableaux et du pied de page reprennent celles de `pages-legales.html` (hauteurs, espacements, rayons, tailles de texte), comparées règle par règle.

## 7. Rejouer le contrôle, et ce qui reste à regarder

```
cd frontend && npx vitest run tests/unit/contrastes.test.js tests/unit/theme-sans-flash.test.js
```

Toute retouche de `--acc`, `--bd`, `--sf2`, `--wbd`, `--mut` ou `--foc`, dans `variables.css` **et** dans `src/Install/views/style.css`, doit repasser par ce test. Marges les plus faibles aujourd'hui : bordure de champ clair sur un fond de groupe (`--bd` sur `--sf2`, 3,04:1 pour 3:1), bordure `--wbd` sur `--wars` en clair (3,22:1 pour 3:1) et bouton principal clair (`--onacc` sur `--acc`, 4,93:1 pour 4,5:1).

**À regarder à l'œil sur l'aperçu** (l'atelier n'a pas de navigateur) : alignements et espacements aux largeurs 320, 360, 768, 1 024 et 1 440 px dans les deux thèmes, le contour des points de couleur d'embed, la ligne du lien « Ouvrir ce lien » dans l'étape 4 d'`install.php`, et l'anneau de focus au clavier sur le sommaire légal et le pied de page.
