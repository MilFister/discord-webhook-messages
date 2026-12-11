# Charte d'identité visuelle — Discord Webhook Messages

*Version 1.2 — 11 décembre 2026. Rédigée par le designer de l'équipe, lot 2 (« Lot 1 — Validation des maquettes »). La version 1.0 décrivait les maquettes telles quelles ; la 1.1 (étape 2) met à jour les six maquettes mobile « éditeur, aperçu, envoi, compte, bibliothèque, installation » ; la 1.2 (étape 3) finalise les deux écrans des **messages suivis** (`suivis-mobile`, `modification-mobile`) et l'état des lieux (§7, §8).*
*Sources : cahier des charges v1.3 (§3 « Design de l'interface », « Thèmes clair et sombre », « Mobile, tablette, ordinateur » ; §4 « Accessibilité » ; §6 critères 10, 11 et 29), `docs/cadrage/` (technique, conformité), les neuf maquettes de `docs/maquettes/`, le socle `frontend/src/styles/main.css` (v0.1) et `docs/architecture.md`.*

**À quoi sert ce document.** Il **fait foi pour les lots suivants** : toute couleur, tout rayon, toute taille d'interface s'y lit. Il décrit les maquettes **telles qu'elles sont** (sections 1 à 6), fixe les règles pour la suite, puis dresse l'**état des lieux** (section 7) : ce que les maquettes montrent déjà, ce qui manque et ce qui doit être corrigé **avant** que MilFister les valide (critère 11). L'étape 2 a corrigé **six** maquettes (`editeur-mobile`, `apercu-mobile`, `envoi-mobile`, `compte-mobile`, `bibliotheque-mobile`, `installation`) ; L'étape 3 a refait **`suivis-mobile` et `modification-mobile`** (messages suivis, modification seule). Reste `ordinateur`, traitée par la tâche suivante : elle reste **telle que décrite** dans les sections 1 à 6, sauf mention contraire.

**Ce qui est mesuré, et comment.**
- Les ratios de contraste sont **calculés** (formule WCAG 2.1) par `tests/maquettes/contrastes.mjs`, qui lit les couleurs directement dans les maquettes. Pour recalculer : `node tests/maquettes/contrastes.mjs` (option `--strict` : code de sortie 1 s'il reste un échec).
- Les cibles tactiles sont **mesurées** dans un navigateur sans interface (Chromium sans interface, zones repliables ouvertes). Version 1.0 : 293 cibles à 360 px de large, plus 768, 800, 820, 1 024 et 1 280 px pour `ordinateur.html`. Version 1.1 : les six maquettes mises à jour à 320, 360 et 480 px. L'atelier n'a aucune police système : le navigateur a utilisé DejaVu Sans, plus large que les polices des téléphones. Les **hauteurs fixées par le CSS** (`min-height`) sont donc fiables ; les **largeurs de texte** sont plutôt surestimées.

---

## 1. Principes de l'identité

**Idée directrice : l'atelier de forge.** Un papier crème chaud, une braise orange comme seule couleur vive, des cartes blanches posées dessus. En sombre, la même braise sur une nuit d'aubergine. Le logotype est un carré arrondi à la couleur d'accent portant un avion en papier (le message qui part) : `Webhook` en gras, `Messages` en couleur d'accent.

**Ton.**
- **Vouvoiement**, phrases courtes, mots simples, jamais de jargon ni de JSON. Exemple : « Touchez une carte pour l'ouvrir ou la replier. »
- Un bouton dit ce qu'il fait, par un **verbe** : « Insérer la mention », « Vérifier le message », « Enregistrer la modification ».
- Un message d'erreur dit **ce qui s'est passé**, puis **quoi faire** : « Ce webhook n'existe plus : il a peut-être été supprimé dans Discord. Vérifiez le lien. »
- Les actions qui engagent (écraser, supprimer) **rappellent le nom** de ce qu'elles touchent et précisent ce qui reste intact (« Retirer ne supprime rien sur Discord »).
- Guillemets français « … » ; tout est en français.

**Formes.**
- Des **arrondis généreux** : 12 px pour les champs, 14 px pour les boutons et les bandeaux, 18 px pour les cartes, des puces en pilule, des pastilles et avatars ronds.
- **À plat** : pas de dégradé, pas d'ombre portée, sauf **une seule ombre, celle du bouton principal** (4 px pleins, comme une touche de clavier). C'est ce qui distingue l'action principale de tout le reste.
- Des filets fins (`--line`) pour séparer, des **bordures nettes** (`--bd`, 1,5 px) pour tout ce qui se touche. Un état n'est jamais porté par la couleur seule : contour, coche, point ou icône l'accompagnent.
- **Icônes** : caractères Unicode et émojis, toujours doublés d'un texte visible ou d'un `aria-label` ; une seule icône dessinée (le logotype, en SVG intégré). Aucune police d'icônes, aucune image externe.

**Typographie.** Aucune police n'est téléchargée : **aucune ressource tierce** (cahier §4).
- Titres, logotype : `'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif`, en gras. Elle donne le caractère « imprimé » de l'identité.
- Texte, champs, boutons : `system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`.
- Identifiants tronqués (`…a1b2`) : `ui-monospace, Menlo, Consolas, monospace` (classe `.lnk`).
- Aperçu Discord : la **police du texte du site**, jamais la police de Discord ; aucun logo de Discord.
- Sur Android, ni Iowan, ni Palatino, ni Georgia n'existent : le navigateur prend sa police à empattements par défaut. C'est accepté. Si MilFister veut un titre identique partout, il faudra **héberger** une police libre (licence OFL) dans `public/assets/` : décision à prendre plus tard, pas dans la V1.
- Échelle : corps 16/1,5 ; libellés de champ 14 (600) ; aides 13 ; compteurs 13 (600, chiffres de largeur fixe) ; puces et horodatages 12 (700) ; boutons 16 (700) ; bouton principal d'une barre 17 ; titres de carte 18 (20 pour une liste, 22 pour un titre d'écran de compte, 24 pour l'installation). **Jamais en dessous de 12 px**, et 12 px seulement pour les puces, horodatages, pieds d'embed et le numéro de version.

---

## 2. Couleurs

Deux thèmes (clair, sombre) et un mode **Automatique** qui suit le système. Les couleurs vivent dans des **variables CSS** : le code n'écrit **jamais** une couleur en dur, sauf les exceptions du §2.3. Les valeurs ci-dessous sont lues dans les maquettes ; elles sont **identiques dans les neuf fichiers** (contrôle fait par le script, voir §3). **Les étapes 2 et 3 n'ajoutent aucune variable** : tout se fait avec les variables existantes (les quatre états d'un bandeau, `--sf2` et `--mut` pour un bouton indisponible, `--bad` pour un champ en erreur).

### 2.1 Variables du site

| Variable | Nom | Rôle | Clair | Sombre |
|---|---|---|---|---|
| `--bg` | Fond de page | Corps de page, fond de la colonne | `#F7F3EC` | `#16131D` |
| `--sf` | Surface | Cartes, champs, barre du haut, barre d'action collante, bouton secondaire | `#FFFFFF` | `#201C2A` |
| `--sf2` | Creux | Fond d'un groupe (onglets, sélecteur de thème, segments), jauges, fond hors colonne | `#EFE9DD` | `#120F18` |
| `--ink` | Texte principal | Texte courant, titres, icônes | `#211D2B` | `#F3EFF8` |
| `--mut` | Texte discret | Aides, compteurs, texte indicatif des champs, onglets inactifs, pied de page | `#5E586B` | `#B5AEC4` |
| `--line` | Filet | Filets de séparation, contour des cartes : décoratif, jamais seul porteur d'une information | `#DDD5C7` | `#3A3449` |
| `--bd` | Bordure d'interface | Bordure des champs et des boutons, case radio vide, piste d'interrupteur éteint (3:1 exigé) | `#8A8294` | `#7D7690` |
| `--acc` | Accent | Fond du bouton principal, contour de l'état sélectionné, logotype, interrupteur allumé | `#C8421C` | `#FF8A5C` |
| `--onacc` | Texte sur accent | Texte et icônes posés sur `--acc` | `#FFFFFF` | `#1B1010` |
| `--accs` | Accent doux | Fond d'une option cochée, bandeau d'information, puce | `#FCE6DD` | `#3B2420` |
| `--acci` | Texte sur accent doux | Texte du bandeau d'information et des puces, lien `.link` | `#8E2A0B` | `#FFB594` |
| `--ok` | Succès | Jauge de limite, texte « valide », bordure des étapes terminées | `#17653A` | `#5FD08A` |
| `--oks` | Fond de succès | Fond du bandeau ok | `#DFF3E5` | `#17301F` |
| `--oki` | Texte de succès | Texte du bandeau ok | `#0E4A28` | `#A8EBC1` |
| `--bad` | Danger | Bouton dangereux (texte et bordure), compteur dépassé, texte d'erreur | `#B3261E` | `#FF8A80` |
| `--bads` | Fond d'erreur | Fond du bandeau d'erreur et de la zone sensible | `#FCE7E4` | `#3A1B1B` |
| `--badi` | Texte d'erreur | Texte du bandeau d'erreur | `#7A1710` | `#FFC2BC` |
| `--wars` | Fond d'avertissement | Fond du bandeau d'avertissement | `#FFF0CC` | `#3A2E10` |
| `--wari` | Texte d'avertissement | Texte du bandeau d'avertissement | `#5A3A00` | `#FFD98A` |
| `--wbd` | Contour d'avertissement | Bordure 2 px du grand bloc d'avertissement (compte, installation) et des étapes à vérifier ; **déclarée dans les huit maquettes mises à jour** (les six de l'étape 2, plus `suivis-mobile` et `modification-mobile`), absente de `ordinateur` | `#B7791F` | `#E0A83A` |
| `--foc` | Focus | Contour de focus clavier, 3 px | `#1D5FD1` | `#7DB0FF` |
| `--pb` | Bordure du bouton principal | Bordure 2 px de `.pri` | `#211D2B` | `#FFB594` |
| `--ps` | Ombre du bouton principal | Ombre pleine décalée de 4 px sous `.pri` | `#211D2B` | `#9B4425` |

Associations obligatoires : texte sur fond — `--ink`/`--mut` sur `--bg`, `--sf`, `--sf2` ; `--onacc` sur `--acc` ; `--oki` sur `--oks` ; `--badi` sur `--bads` ; `--wari` sur `--wars` ; `--acci` sur `--accs`. **`--acc` s'utilise en texte seulement sur `--sf`** (4,93:1) ; sur `--bg` clair il tombe à 4,46:1 : on y prend `--acci`.

### 2.2 Variables de l'aperçu Discord (`--d-*`)

L'aperçu a **sa propre palette**, indépendante du site : l'utilisateur peut voir un site clair avec un aperçu Discord sombre, et inversement. Le sélecteur de l'aperçu (« Comme le site », « Discord clair », « Discord sombre ») ne change que ces variables. En mode « Comme le site », le thème clair du site donne Discord clair, et le sombre donne Discord sombre. Les variables `--d-*` sont déclarées dans `apercu-mobile`, `suivis-mobile`, `modification-mobile` et `ordinateur` (même valeurs partout). Dans `modification-mobile`, l'onglet Aperçu reprend le sélecteur « Comme le site / Discord clair / Discord sombre » (`#pv-a`, `#pv-l`, `#pv-d`). Dans `apercu-mobile`, deux classes `.dc.lt` et `.dc.dk` figent la palette claire ou sombre : elles servent au bloc « Comparer : le même message en clair et en sombre », sans toucher au sélecteur.

| Variable | Nom | Rôle | Discord clair | Discord sombre |
|---|---|---|---|---|
| `--d-bg` | Fond du message | Fond de la zone d'aperçu `.dc` | `#FFFFFF` | `#313338` |
| `--d-tx` | Texte du message | Corps du message, description d'embed | `#313338` | `#DBDEE1` |
| `--d-nm` | Nom et titres | Nom de l'auteur, badge « APP », nom d'auteur, titre de champ et titre d'un embed sans lien | `#060607` | `#FFFFFF` |
| `--d-ts` | Horodatage | « Aujourd'hui à 18:42 » | `#5C5E66` | `#A4A7AE` |
| `--d-em` | Fond d'embed | Fond de la carte d'embed et du bloc de code (la barre de couleur à gauche prend la couleur de l'embed) | `#F2F3F5` | `#2B2D31` |
| `--d-ln` | Lien | Titre d'embed à lien, lien dans le texte, @mention et #salon, nom de fichier, mots colorés d'un bloc de code. **Corrigée à l'étape 2** : le clair passe de `#006CE7` à **`#005FD0`** (voir §3.2) | `#005FD0` | `#4FB4F5` |
| `--d-mu` | Texte discret | Pied d'embed, taille de fichier, petit texte (`-#`), barre de la citation, bloc du spoiler masqué | `#4E5058` | `#B5BAC1` |
| `--d-fi` | Fond de fichier | Pastille d'un fichier joint, badge « APP », code en ligne, @mention, dates dynamiques (déclarée aussi dans `suivis-mobile` et `modification-mobile` : badge « APP », mention, fichier joint) | `#E3E5E8` | `#1E1F22` |
| `--d-bd` | Bordure | Contour de la zone d'aperçu : décoratif | `#D9DBDF` | `#26272B` |

La barre de couleur à gauche d'un embed prend la **couleur choisie pour l'embed** (§2.3), pas une variable.

### 2.3 Couleurs écrites en dur dans les maquettes

| Élément | Valeur | Remarque |
|---|---|---|
| Pastilles de couleur d'embed (`.c`) | Orange `#C2561A`, Rouge `#C0392B`, Jaune `#B7791F`, Vert `#1B7F4B`, Bleu `#2563B8`, Violet `#7A3FC4`, Gris `#5A6070` | Identiques en clair et en sombre : c'est la couleur de l'embed envoyé, pas celle du site. Choisies pour que la coche blanche reste lisible (§3.3). Ce sont de vrais boutons radio (`label.c` + `input[type=radio]`). Le choix « Autre » ouvre le **sélecteur natif** du téléphone. |
| Avatar par défaut (`.av`) | Dégradé `#C8421C` → **`#B0581A`**, initiales blanches | Remplace l'avatar du webhook tant qu'il n'est pas chargé. **Fin de dégradé corrigée à l'étape 2** (ancienne valeur `#E8A33A`, 2,15:1) : 4,93:1, voir §3.3. |
| Point d'embed (`.dot`), barre d'embed de l'aperçu, icône d'auteur | **Une seule couleur par embed**, celle de sa pastille : `#C2561A` (Orange) pour l'embed 1, `#2563B8` (Bleu) pour l'embed 2 | Dans l'aperçu, la barre prend la couleur par une variable locale `--ec`. L'ancien `#E8833A` n'existe plus : aucune nouvelle couleur. |
| Bouton blanc d'un interrupteur éteint | `#FFFFFF` | Contraste avec `--bd` calculé au §3. |
| Illustrations d'exemple de l'aperçu (miniature, image d'embed) | `#C2561A`, `#211D2B`, `#4FB4F5`, `#1E3A4A`, `#0B6E78`, `#12303B` | **Contenu d'exemple**, pas de l'interface : une image envoyée par l'utilisateur. Aucun contraste exigé ; l'image porte un `aria-label`. |

### 2.4 Dans le code

Le socle v0.1 (`frontend/src/styles/main.css`) reprend déjà les variables du §2.1, mais pose le thème par `:root[data-theme='dark']` (posé sur `<html>` par `public/theme-init.js`, sans flash) et non par `:has(#th-…:checked)` comme les maquettes. **Les maquettes sont des documents sans JavaScript** : leur mécanisme `:has` ne sert qu'à les montrer. Les **variables, elles, sont les mêmes**. Il manque encore au socle : `--wars`, `--wari`, `--wbd`, `--pb`, `--ps` et toutes les `--d-*` (voir §7.4).

---

## 3. Contrastes calculés

**Méthode.** Luminance relative et rapport de contraste de WCAG 2.1 (critère 1.4.3 pour le texte, 1.4.11 pour les éléments d'interface), calculés par `tests/maquettes/contrastes.mjs` à partir des variables des maquettes. Les ratios sont **tronqués** (jamais arrondis) à deux décimales : 4,496 s'affiche 4,49 et échoue face à 4,5. Le verdict est lu sur la valeur exacte.

**Seuils visés** (WCAG 2.1 AA, cahier §4, dans **les deux thèmes**) :
- **4,5:1** pour tout texte. Nous n'invoquons pas la règle du « gros texte » : même le bouton principal (17 px gras, sous les 18,66 px gras requis) est jugé à 4,5:1.
- **3:1** pour les éléments d'interface : bordures de champ (`--bd`), contour de focus (`--foc`), états sélectionnés, interrupteurs, jauges.
- Les filets décoratifs (`--line`) ne sont pas soumis à un seuil, **parce qu'aucune information n'y repose** (les champs ont `--bd`, les cartes ont leur fond).

### 3.1 Site (clair et sombre)

| Paire (texte / fond) | Usage | Seuil | Thème clair | Thème sombre |
|---|---|---|---|---|
| Texte principal : `--ink` / `--bg` | Corps de page | 4,5:1 | 14,88:1 — réussi | 16,16:1 — réussi |
| Texte principal : `--ink` / `--sf` | Cartes, champs | 4,5:1 | 16,46:1 — réussi | 14,68:1 — réussi |
| Texte principal : `--ink` / `--sf2` | Onglet actif, fond de groupe | 4,5:1 | 13,62:1 — réussi | 16,71:1 — réussi |
| Texte discret : `--mut` / `--bg` | Aides, pied de page, aperçu des champs | 4,5:1 | 6,15:1 — réussi | 8,57:1 — réussi |
| Texte discret : `--mut` / `--sf` | Aides, compteurs, texte indicatif des champs | 4,5:1 | 6,80:1 — réussi | 7,78:1 — réussi |
| Texte discret : `--mut` / `--sf2` | Onglets et thèmes inactifs, bouton grisé | 4,5:1 | 5,63:1 — réussi | 8,86:1 — réussi |
| Texte discret : `--mut` / `--accs` | Détail d'une option cochée (.opt small) | 4,5:1 | 5,67:1 — réussi | 6,72:1 — réussi |
| Texte principal : `--ink` / `--accs` | Titre d'une option cochée (.opt) | 4,5:1 | 13,72:1 — réussi | 12,68:1 — réussi |
| Texte sur accent : `--onacc` / `--acc` | Bouton principal (17 px gras, pas « gros texte ») | 4,5:1 | 4,93:1 — réussi | 8,01:1 — réussi |
| Accent en texte : `--acc` / `--sf` | Liens, mot « Messages » du logotype | 4,5:1 | 4,93:1 — réussi | 7,17:1 — réussi |
| Accent en texte : `--acc` / `--bg` | Liens sur le fond de page | 4,5:1 | 4,46:1 — **ÉCHEC** | 7,89:1 — réussi |
| Accent foncé en texte : `--acci` / `--bg` | Lien .link du socle | 4,5:1 | 7,63:1 — réussi | 10,73:1 — réussi |
| Accent foncé en texte : `--acci` / `--sf` | Lien .link du socle sur une carte | 4,5:1 | 8,44:1 — réussi | 9,74:1 — réussi |
| Bandeau ok : `--oki` / `--oks` | .note.ok, .tag.ok | 4,5:1 | 8,91:1 — réussi | 10,35:1 — réussi |
| Bandeau erreur : `--badi` / `--bads` | .note.er, zone sensible | 4,5:1 | 9,03:1 — réussi | 10,12:1 — réussi |
| Bandeau avertissement : `--wari` / `--wars` | .note.wa, .warn | 4,5:1 | 9,11:1 — réussi | 9,84:1 — réussi |
| Bandeau information : `--acci` / `--accs` | .note.in, .chip | 4,5:1 | 7,03:1 — réussi | 8,42:1 — réussi |
| Texte de succès : `--ok` / `--sf` | .good du socle, compteurs OK | 4,5:1 | 7,09:1 — réussi | 8,62:1 — réussi |
| Texte d'erreur : `--bad` / `--sf` | Bouton dangereux, compteur dépassé, message d'erreur | 4,5:1 | 6,53:1 — réussi | 7,29:1 — réussi |
| Texte d'erreur : `--bad` / `--bg` | Idem sur le fond de page | 4,5:1 | 5,90:1 — réussi | 8,03:1 — réussi |
| Focus visible : `--foc` / `--bg` | Contour de focus 3 px sur la page | 3:1 | 5,25:1 — réussi | 8,31:1 — réussi |
| Focus visible : `--foc` / `--sf` | Contour de focus sur une carte | 3:1 | 5,81:1 — réussi | 7,55:1 — réussi |
| Focus visible : `--foc` / `--sf2` | Contour de focus sur un groupe (onglets, thèmes) | 3:1 | 4,81:1 — réussi | 8,60:1 — réussi |
| Bordure de champ : `--bd` / `--sf` | Champs, boutons (bordure 1,5 px) | 3:1 | 3,68:1 — réussi | 3,85:1 — réussi |
| Bordure de champ : `--bd` / `--bg` | Champs posés sur le fond de page | 3:1 | 3,33:1 — réussi | 4,24:1 — réussi |
| Bordure de champ : `--bd` / `--sf2` | Champs ou boutons sur un groupe | 3:1 | 3,04:1 — réussi | 4,39:1 — réussi |
| Interrupteur éteint : `#FFFFFF` / `--bd` | Bouton blanc sur la piste éteinte (.sw) | 3:1 | 3,68:1 — réussi | 4,31:1 — réussi |
| Piste d'interrupteur : `--bd` / `--sf` | Piste éteinte sur la carte | 3:1 | 3,68:1 — réussi | 3,85:1 — réussi |
| État sélectionné : `--acc` / `--sf` | Contour d'onglet actif, interrupteur allumé, radio | 3:1 | 4,93:1 — réussi | 7,17:1 — réussi |
| État sélectionné : `--acc` / `--sf2` | Contour de l'onglet actif face au groupe | 3:1 | 4,08:1 — réussi | 8,16:1 — réussi |
| Contour du bouton principal : `--pb` / `--bg` | Bordure 2 px .pri | 3:1 | 14,88:1 — réussi | 10,73:1 — réussi |
| Remplissage du bouton principal : `--acc` / `--bg` | Fond .pri face à la page | 3:1 | 4,46:1 — réussi | 7,89:1 — réussi |
| Barre de limite : `--ok` / `--sf2` | Remplissage de la jauge .lim .t | 3:1 | 5,87:1 — réussi | 9,82:1 — réussi |
| Contour d'avertissement : `--wbd` / `--bg` | Bordure du bloc .warn (compte, installation) | 3:1 | 3,29:1 — réussi | 8,58:1 — réussi |
| Séparateur décoratif : `--line` / `--bg` | Filets et cartes : décoratif, non soumis au seuil | — | 1,31:1 — sans objet | 1,54:1 — sans objet |
| Séparateur décoratif : `--line` / `--sf` | Filets dans une carte : décoratif, non soumis au seuil | — | 1,45:1 — sans objet | 1,40:1 — sans objet |

**Lecture.** Tout passe, **sauf une paire dont l'usage est restreint** : `--acc` en texte sur `--bg` clair (4,46:1). Aucune maquette ne l'emploie aujourd'hui : la règle du §2.1 (« en texte, `--acc` seulement sur `--sf` ») la maintient hors de portée. Les **marges les plus faibles** : le bouton principal clair (`--onacc` sur `--acc`, 4,93:1 pour un seuil de 4,5:1), la bordure de champ clair sur un fond de groupe (`--bd` sur `--sf2`, 3,04:1 pour 3:1) et le contour d'avertissement clair (`--wbd` sur `--bg`, 3,29:1). Toute retouche de `--acc`, `--bd`, `--sf2` ou `--wbd` doit **relancer le script**.

### 3.2 Aperçu Discord (Discord clair et Discord sombre)

| Paire (texte / fond) | Usage | Seuil | Discord clair | Discord sombre |
|---|---|---|---|---|
| Message : `--d-tx` / `--d-bg` | Texte du message | 4,5:1 | 12,64:1 — réussi | 9,35:1 — réussi |
| Nom d'auteur : `--d-nm` / `--d-bg` | Nom, gras | 4,5:1 | 20,25:1 — réussi | 12,64:1 — réussi |
| Horodatage : `--d-ts` / `--d-bg` | Heure, 12 px | 4,5:1 | 6,46:1 — réussi | 5,24:1 — réussi |
| Lien : `--d-ln` / `--d-bg` | Lien dans le message | 4,5:1 | 5,91:1 — réussi | 5,52:1 — réussi |
| Texte d'embed : `--d-tx` / `--d-em` | Description, bloc de code | 4,5:1 | 11,38:1 — réussi | 10,21:1 — réussi |
| Nom dans l'embed : `--d-nm` / `--d-em` | Auteur, titre de champ | 4,5:1 | 18,24:1 — réussi | 13,79:1 — réussi |
| Titre à lien d'embed : `--d-ln` / `--d-em` | Titre cliquable | 4,5:1 | 5,33:1 — réussi | 6,02:1 — réussi |
| Pied d'embed : `--d-mu` / `--d-em` | Pied de page, 12 px | 4,5:1 | 7,24:1 — réussi | 7,06:1 — réussi |
| Texte discret : `--d-mu` / `--d-bg` | Taille de fichier, petit texte | 4,5:1 | 8,03:1 — réussi | 6,47:1 — réussi |
| Fichier joint, mention : `--d-ln` / `--d-fi` | Nom du fichier, @mention et #salon | 4,5:1 | 4,69:1 — réussi | 7,20:1 — réussi |
| Badge APP : `--d-nm` / `--d-fi` | Badge « APP » à côté du nom, 12 px | 4,5:1 | 16,04:1 — réussi | 16,47:1 — réussi |
| Code en ligne, date : `--d-tx` / `--d-fi` | Code en ligne et dates dynamiques | 4,5:1 | 10,01:1 — réussi | 12,20:1 — réussi |
| Mots d'un bloc de code : `--d-ln` / `--d-em` | Mots mis en couleur dans un bloc de code | 4,5:1 | 5,33:1 — réussi | 6,02:1 — réussi |
| Fichier joint : `--d-mu` / `--d-fi` | Taille du fichier | 4,5:1 | 6,36:1 — réussi | 8,44:1 — réussi |

**Lecture.** **Tout passe, en clair comme en sombre.** À la version 1.0, Discord clair avait deux échecs (titre d'embed à lien 4,39:1, nom de fichier 3,87:1) : la couleur de lien de Discord, reproduite à l'identique, est trop pâle sur le gris des embeds. La correction calculée au §3.5, **`--d-ln` clair `#005FD0`** (un bleu à peine plus foncé, donc toujours reconnaissable), est **appliquée dans `apercu-mobile.html`**. Elle est **reportée à l'étape 3** dans `suivis-mobile.html` et `modification-mobile.html` ; reste `ordinateur.html`. Le **spoiler masqué** (texte de la couleur de son fond, comme dans Discord) est volontairement illisible : c'est son rôle, le texte reste dans le code pour les lecteurs d'écran.

### 3.3 Pastilles de couleur d'embed et avatar

| Pastille | Couleur | Blanc sur la pastille | Verdict |
|---|---|---|---|
| Orange | `#C2561A` | 4,52:1 | réussi |
| Rouge | `#C0392B` | 5,43:1 | réussi |
| Jaune | `#B7791F` | 3,64:1 | réussi |
| Vert | `#1B7F4B` | 5,01:1 | réussi |
| Bleu | `#2563B8` | 5,90:1 | réussi |
| Violet | `#7A3FC4` | 6,29:1 | réussi |
| Gris | `#5A6070` | 6,28:1 | réussi |

Avatar par défaut (initiales blanches, dégradé `#C8421C` → `#B0581A`, **corrigé à l'étape 2**) :

- blanc sur `#C8421C` : 4,93:1 (seuil 4,5:1 : réussi)
- blanc sur `#B0581A` : 4,93:1 (seuil 4,5:1 : réussi) — l'ancienne fin de dégradé `#E8A33A` donnait 2,15:1 (échec)

**Lecture.** Les sept pastilles passent (la plus juste est le jaune, 3,64:1, pour une coche qui est un élément d'interface). **L'avatar passe désormais sur toute sa surface.** Il reste décoratif (`aria-hidden`) : le nom de l'auteur est écrit à côté.

### 3.4 Cas particuliers

Aucun. Dans `installation.html`, les étapes à venir ne sont plus estompées (`opacity: .85` supprimée) : ce sont des cartes pleines, avec une puce « À venir » (`--mut` sur `--sf2`, 5,63:1 en clair, 8,86:1 en sombre). La valeur de la version 1.0 (4,77:1 et 5,97:1) n'a plus d'objet.

### 3.5 Synthèse

| Résultat | Paires |
|---|---|
| Réussies, dans les deux thèmes | Toutes les paires du site (texte principal et discret sur les trois fonds, texte sur accent, quatre bandeaux, texte de succès et d'erreur, focus, bordures de champ, états, jauge, contour d'avertissement) ; toutes les paires de l'aperçu Discord clair **et** sombre, y compris les nouvelles (badge, code, dates, mentions) ; l'avatar ; les sept pastilles |
| **Échec connu** | `--acc` sur `--bg` clair **en texte** (4,46:1) : usage interdit par la règle du §2.1, aucune maquette ne l'emploie |
| Corrigées à l'étape 2 | `--d-ln` clair `#006CE7` → `#005FD0` ; fin du dégradé de l'avatar `#E8A33A` → `#B0581A` |

Corrections appliquées, **calculées par le même script** (`node tests/maquettes/contrastes.mjs`) :

- Lien Discord clair `#005FD0` : --d-bg 5,91:1, --d-em 5,33:1, --d-fi 4,69:1 (seuil 4,5:1 : réussi)
- Fin du dégradé de l'avatar (initiales blanches) `#B0581A` : blanc 4,93:1 (seuil 4,5:1 : réussi)

**Contrôle complémentaire dans le navigateur** (étape 2) : pour chaque texte des six maquettes, en clair, en sombre, et avec l'aperçu forcé en Discord clair ou sombre, le contraste réel (couleur calculée du texte contre la couleur effective du fond) est ≥ 4,5:1 et aucun texte ne fait moins de 12 px. Seuls les initiales de l'avatar (fond en dégradé, calculé ci-dessus) échappent à cette mesure automatique.

Cohérence des variables entre les maquettes (même script) :

- apercu-mobile.html : variables identiques
- bibliotheque-mobile.html : variables identiques
- compte-mobile.html : variables identiques
- editeur-mobile.html : variables identiques
- envoi-mobile.html : variables identiques
- installation.html : variables identiques
- modification-mobile.html : variables identiques
- ordinateur.html : variables identiques
- suivis-mobile.html : variables identiques

---

## 4. Règles d'usage

### 4.1 Cibles tactiles

| Élément | Taille minimale | Pourquoi |
|---|---|---|
| **Toute cible tactile** (bouton, lien isolé, onglet, case, interrupteur, pastille, élément de liste) | **44 × 44 px** | Cahier §3 et critère 29. La cible est la **zone qui réagit au toucher**, pas le dessin : une case de 28 px est valable si son `<label>` couvre 44 px de haut. |
| **Champ** (texte, URL, mot de passe, liste, date) | **48 px de haut** | Plus de marge pour le doigt et pour le texte saisi. Les textes saisis restent à 16 px minimum, pour que iOS ne zoome pas. |
| Zone de texte (`textarea`) | 96 px de haut, extensible | |
| Bouton principal d'un écran (barre collante, validation d'un formulaire) | 54 px de haut, police 17 px | Action la plus importante, atteignable du pouce. |
| Bouton pleine largeur isolé | 48 px de haut | |
| Ligne d'option (`.opt`) | 60 px ; ligne d'interrupteur (`.sw`) 64 px | |
| Résumé d'une zone repliable (`summary`) | 48 px | |

- **Écart** entre deux cibles voisines : **4 px minimum** (barres d'outils), **8 px** dès que l'une est un bouton **dangereux** (supprimer, retirer).
- Un **lien dans une phrase** ne compte pas comme cible tactile, mais **aucune action utile ne s'y cache** : une aide, un lien légal ou une action vont sur **leur propre ligne**, dans un `.btn` ou un lien de 44 px.
- Le **logotype** est un lien (retour à l'accueil) : il fait 44 px de haut, comme le reste de la barre du haut.

### 4.2 Espacements, rayons, ombre

- **Espacement** : unité de 4 px. Valeurs à employer : 4, 8, 12, 16, 20. Les maquettes en utilisent aussi 6, 10, 14 et 18 (barres d'outils serrées, intérieur d'une carte à 14 px) : elles sont tolérées là où elles existent, on n'en ajoute pas.
- **Marges** : cartes à 12 px du bord de l'écran et 12 px entre elles ; intérieur d'une carte 14 px ; écart entre boutons d'un groupe 8 px (6 px dans les barres d'outils et rangées d'actions) ; libellé → champ 4 px ; champ → libellé suivant 12 à 14 px.
- **Rayons** (valeurs existantes, pas d'autres) : 4 px (aperçu Discord : carte d'embed, jauge) ; 6 px (images de l'aperçu) ; 8 px (identifiant tronqué) ; 12 px (champs, cellules de groupe, onglets internes) ; 14 px (boutons, bandeaux, lignes, sélecteur de thème) ; 16 px (conteneurs de groupe : onglets, options, aperçu) ; 18 px (cartes, blocs) ; 99 px (puces) ; 50 % (pastilles, avatars).
- **Ombre** : une seule, celle du **bouton principal** : `border: 2px solid var(--pb); box-shadow: 0 4px 0 var(--ps)`. Aucune autre ombre. Sur une barre collante, le bouton laisse 4 px sous lui pour son ombre.
- **Filets** : `1px solid var(--line)` pour séparer ; `1.5px solid var(--bd)` pour tout contrôle ; `2px solid` en accent pour un état sélectionné ou un bloc important (modification, confirmation, avertissement).

### 4.3 Focus, états, lisibilité

- **Focus visible partout** : `outline: 3px solid var(--foc); outline-offset: 2px` sur `:focus-visible` et sur `label:has(input:focus-visible)` (les cases, radios et interrupteurs natifs sont rendus invisibles et recouvrent leur `<label>` : c'est le `<label>` qui porte l'anneau). **Jamais** de `outline: none`.
- **État sélectionné** = contour 2 px `--acc` + fond (`--sf` ou `--accs`) + marque (coche, point, texte plus foncé). Jamais la couleur seule.
- **Succès, erreur, avertissement, information** = bandeau `.note` avec **icône + texte en gras + phrase**. Les erreurs bloquantes portent `role="alert"`, les confirmations `role="status"`.
- **Bouton indisponible** (limite dépassée) : fond `--sf2`, texte `--mut`, sans ombre, **toujours accompagné de l'explication en français juste dessous**. Dans le code, préférer `aria-disabled="true"` + `aria-describedby` vers l'explication à l'attribut `disabled` : un bouton `disabled` sort de l'ordre de tabulation et son explication reste invisible pour qui navigue au clavier ou au lecteur d'écran.
- **Compteur** : `X / limite`, chiffres de largeur fixe ; au-delà de la limite, rouge `--bad`, gras, et le symbole ✖ **en plus** de la couleur.
- **Thèmes** : jamais de noir pur ni de blanc pur en fond de page ; le sombre est un violet nuit, `--sf2` y est **plus sombre** que `--bg` (creux). Le choix Automatique / Clair / Sombre est mémorisé ; aucun flash au chargement (script de thème dans le `<head>`).

### 4.4 Interactions

- **Aucun glisser-déposer**, nulle part (cahier §3, critère 29). Réordonner un embed ou un champ se fait par les boutons **↑ Monter** et **↓ Descendre**. Les boutons ↑ du premier élément et ↓ du dernier restent visibles mais grisés (`aria-disabled`).
- **Sélecteurs natifs** : la **couleur** passe par `<input type="color">` (avec les sept pastilles prédéfinies), la **date** et l'heure par `<input type="datetime-local">`, les **fichiers** par `<input type="file">`, le **type de mention** par `<select>`. Aucune bibliothèque de calendrier ou de palette.
- **Zones repliables** (carte d'embed, sections « Auteur », « Champs »…) : `<details>`/`<summary>`, une flèche ▾ / ▸ à droite, 48 px de haut.
- **Actions destructives** (supprimer un embed ou un champ, retirer un message suivi, supprimer un compte) : bouton `.dng`, **séparé de 8 px** des autres, jamais le premier de la rangée. Les suppressions importantes passent par une **confirmation** qui nomme l'objet ; la suppression d'un élément d'embed propose au minimum **« Annuler »** juste après.
- **Messages suivis** : aucun bouton « Renvoyer », « Dupliquer vers un envoi » ni « Supprimer le message » nulle part sur ces écrans ni dans l'onglet Aperçu qui leur correspond (cahier §3, critère 20).
- **Mouvement** : aucune animation nécessaire à la compréhension ; si on en ajoute, elles respectent `prefers-reduced-motion`.

---

## 5. Composants

Les noms de classe sont ceux des maquettes ; le code Vue les **reprend tels quels** (le socle v0.1 le fait déjà pour `.top`, `.brand`, `.theme`, `.sec`, `.note`, `.btn`, `.foot`, `.ver`, `.hint`, `.vh`).

| Composant | Classe(s) | Anatomie et variantes | Maquettes |
|---|---|---|---|
| **Barre du haut** | `.top` (+ `.brand`, `.theme`, bouton compte `.btn.ghost`) | Collante en haut, fond `--sf`, filet dessous, 44 px de contrôles. Logotype à gauche (`.brand`, SVG + « Webhook *Messages* »), sélecteur de thème, compte. **Sous 350 px, seul le pictogramme reste visible** (le texte est lu par les lecteurs d'écran) : sinon le sélecteur de thème le recouvre. Sur les écrans secondaires (`.top.sub`) : bouton « ‹ Retour » + titre `h1` ; **sous 420 px, le titre passe sous les boutons**, sur sa propre ligne. Ordinateur : ajoute « ＋ Nouveau message », « 📁 Mes messages », le nom du compte ; passe à la ligne si besoin (`flex-wrap`). | toutes |
| **Sélecteur de thème** | `.theme` (3 `label` de 44 × 44 + `input[type=radio]` invisible) ; version dans une page : `.seg` | ◐ Automatique, ☀ Clair, ☾ Sombre, dans un groupe `role="radiogroup"` ; l'actif a fond `--sf` et contour 2 px `--acc`. Le texte de chaque choix est dans un `.vh` (masqué à l'écran, lu par les lecteurs d'écran). `.seg` : même principe en pleine largeur, avec des libellés écrits (« Automatique / Clair / Sombre », ou « Comme le site / Discord clair / Discord sombre » pour l'aperçu). | toutes ; `.seg` : `apercu-mobile`, `bibliotheque-mobile`, `ordinateur` |
| **Onglets** | `.tabs` (conteneur, fond `--sf2`, rayon 16) + `a` (44 px) ; actif `[aria-current=page]`. **Variante dans la page** (`modification-mobile`) : `label` + `input[type=radio]` (`#tb-ed`, `#tb-ap`), le contenu bascule en CSS `:has` (`.pane-ed` / `.pane-ap`), sans quitter l'écran du message suivi | Deux onglets « ✏️ Éditer » / « 👁 Aperçu » sur mobile ; quatre onglets de section « Messages / Suivis / Webhooks / Compte » ; deux onglets « Créer un compte / Se connecter ». Dans l'application : `role="tablist"`, l'état est conservé d'un onglet à l'autre. | `editeur`, `apercu`, `modification`, `bibliotheque`, `suivis`, `compte` |
| **Carte** | `.sec` (bloc de formulaire), `.item` (élément de liste), `.conf` (confirmation), `.dc` (aperçu Discord) | Fond `--sf`, filet `--line`, rayon 18, intérieur 14 px. Titre `h2` serif 18 px, avec un compteur `.cnt` à droite. | toutes |
| **Bouton principal** | `.btn.pri` (+ `.full`) | Fond `--acc`, texte `--onacc`, bordure 2 px `--pb`, ombre `0 4px 0 var(--ps)`. **Un seul par écran**. 54 px et 17 px dans la barre collante. | `editeur`, `apercu`, `envoi`, `modification`, `compte`, `installation`, `bibliotheque` |
| **Bouton de confirmation (non principal)** | `.btn.yes` | Fond `--accs`, texte `--acci`, bordure 2 px `--acc`, sans ombre. Sert à « Oui, modifier » dans une confirmation : **l'écran garde un seul `.pri`** (« Enregistrer la modification »). | `modification` |
| **Bouton secondaire** | `.btn` (+ `.full`, `.ghost` sans bordure ni fond) | Fond `--sf`, bordure 1,5 px `--bd`, texte `--ink`, 44 px, gras. Rangée d'actions : `.acts`, `.row` (elles passent à la ligne, jamais de défilement). **Bouton indisponible** : `.btn[aria-disabled=true]` (fond `--sf2`, texte `--mut`, sans ombre), défini une fois pour toutes les maquettes mises à jour. | toutes |
| **Bouton dangereux** | `.btn.dng` | Secondaire dont le texte et la bordure sont `--bad`. Pour « Supprimer mon compte » : posé sur `--sf` dans un bloc `--bads`. | `editeur` (🗑), `bibliotheque` |
| **Bandeaux** | `.note` + `.ok` / `.er` / `.wa` / `.in` | Icône (✔ ✖ ⚠ ℹ) + texte, fond `--oks` / `--bads` / `--wars` / `--accs`, texte `--oki` / `--badi` / `--wari` / `--acci`. Variantes grandes : `.warn` (avertissement du compte, bordure `--wbd`), `.banner` (modification d'un message publié, bordure `--acc`). | toutes |
| **Puce** | `.chip` (+ `.tag` pour l'état d'une étape) | Pilule 12 px gras, fond `--accs`, texte `--acci` (`en ligne`, `dans un fil`). `.tag.ok` : fond `--oks`. | `editeur`, `suivis`, `installation` |
| **Carte repliable d'embed** | `details.card` > `summary` (+ `.dot`) > `.body` ; sous-zones `details.sub` | Résumé de 48 px : point de la couleur de l'embed, titre, flèche ▾ / ▸. Corps : actions **⧉ Dupliquer, ↑ Monter, ↓ Descendre** (↑ grisé sur le premier embed, ↓ sur le dernier), titre, lien, description + barre d'outils complète, couleur, auteur, champs, miniature et image, pied de page et date, puis **🗑 Supprimer l'embed** tout en bas, séparé des autres actions, avec sa confirmation `.cf` qui nomme l'embed et propose « Annuler ». | `editeur`, `modification` |
| **Champ d'embed** | `details.fld` (+ `.t`, `.v`, `.chip`) > `.in` | Résumé de 56 px : nom, valeur, puce « en ligne ». Ouvert : **formulaire du champ** (nom, valeur, case « Afficher en ligne »), puis les actions `.acts` : ↑ Monter, ↓ Descendre (grisés aux extrémités), ⧉ Dupliquer, puis **✕ Supprimer le champ** en pleine largeur sur sa propre ligne, à 8 px au-dessus. Après une suppression : bandeau « champ « Lieu » supprimé » + bouton **Annuler**. | `editeur`, `ordinateur` (résumé seul) |
| **Barre d'outils du texte** | `.tb` (+ `.btn`, `.w` pour un bouton à libellé) | Boutons de 44 px en **quatre groupes qui passent à la ligne** (`role="group"`), **sans défilement horizontal** : Style (B, I, U, S, ▮ Spoiler) ; Titres (H1, H2, H3, Petit texte) ; Listes (• liste à puces, 1. liste numérotée, ❝ citation) ; Code (`</>`, Bloc de code, 🔗 Lien masqué). Sous la barre du message : liste **« Langage du bloc de code »** (`.lang`, 10 choix). Le lien masqué a son assistant (texte + adresse). Le même composant sert à la description d'un embed. | `editeur`, `modification` et `ordinateur` (à reprendre) |
| **Barre d'action collante** | `.bar` (+ `.cnt`) | Fixe en bas, largeur 480 max, fond `--sf`, filet dessus, marge de sécurité iOS (`env(safe-area-inset-bottom)`) ; compteurs au-dessus (ils passent à la ligne), bouton principal en dessous. Le contenu réserve 110 à 130 px en bas. **État « limite dépassée »** : compteur en `--bad` gras avec ✖, bouton `aria-disabled="true"` relié par `aria-describedby` à son explication `.why` (`role="alert"`, fond `--bads`). La maquette de l'éditeur le montre dans un cadre `.etat` avec `.bar.demo` (même barre, non collée). | `editeur`, `apercu`, `envoi`, `modification` |
| **Pied de page légal** | `.foot` (+ `.ver`) | Quatre liens de 44 px (Mentions légales, Confidentialité, CGU, Contact), « Service non affilié à Discord · Réservé aux 15 ans et plus », numéro de version en 12 px. | toutes sauf `installation` |
| Option à choix unique | `.opt` (+ `.rd`) | Ligne de 60 px, point radio de 24 px, détail `small` ; cochée : contour et fond d'accent. Dans un `fieldset` + `legend` (« Quel webhook a posté ce message ? »). Le choix « Coller un lien à la main » ouvre le champ `.paste` par `.sec:has(#w-p:checked)`. | `editeur`, `suivis` |
| Interrupteur | `.sw` | Ligne de 64 px : texte + aide, piste 52 × 32. Éteint : `--bd` ; allumé : `--acc`. | `envoi` |
| Pastilles de couleur | `.sws` + `label.c` (+ `input[type=radio]`) | 44 px rondes, coche blanche si choisie, anneau `--ink` ; le choix est **un vrai bouton radio** (clavier, lecteur d'écran) ; suivies de l'entrée native « Autre couleur » (`input[type=color]`, 48 px de haut). | `editeur`, `modification` |
| Aperçu Discord | `.dc` (+ `.msg`, `.who`, `.em`, `.ea`, `.et`, `.ed`, `.fl`, `.fi`, `.ft`) | Reproduit la mise en page, avec les variables `--d-*`. | `apercu`, `suivis`, `ordinateur` |
| Jauges de limites | `.lim` (+ `.r`, `.t`) | Compteur et jauge de 8 px par limite. | `apercu`, `ordinateur` (`.lm`) |
| Fichier joint | `.file` (+ `.fpick` pour l'ajout) | Ligne avec nom, taille, bouton ✕ « Retirer le fichier … » (ou 🔒 en lecture seule, puce « conservée » sur un message suivi). L'ajout est un `label.btn` enveloppant `input[type=file][multiple]` : le sélecteur de fichiers du téléphone s'ouvre. Erreur dès l'ajout : bandeau `.wa` « Fichier trop lourd ». | `editeur`, `modification` |
| Étapes d'installation | `.steps`, `.st`, `.bl`, `.ck`, `.bd` | Pastilles numérotées reliées ; contrôles listés en vert / orange. | `installation` |
| **Confirmation d'action** | `.cf` (+ `details.conf`) | Bloc à bordure et fond d'erreur (`--bad`, `--bads`, texte `--badi`) qui **nomme l'objet** (« Supprimer le message « Règlement du serveur » ? »), dit ce qui reste intact, et propose **Annuler** puis le bouton dangereux, à 8 px. S'ouvre depuis un bouton `.dng`. Dans l'application : boîte de dialogue (`role="alertdialog"`). | `editeur`, `bibliotheque`, `compte` |
| **Bouton qui ouvre un panneau** | `label.tgl` + `.pnl` | Pour Renommer, Supprimer, Ajouter un webhook : une case invisible enveloppée par le bouton ouvre le panneau juste en dessous (CSS `:has`) ; le bouton ouvert prend le fond d'accent doux (`--accs`) ou d'erreur. Dans l'application : un bouton qui ouvre une boîte de dialogue ou un formulaire. | `bibliotheque` |
| **Aide illustrée** | `details.sub` > `.how` (+ `ol.steps`) | Deux schémas SVG (`role="img"` + texte), **téléphone** et **ordinateur**, puis les étapes (copier le lien, copier l'identifiant seul avec le mode développeur), dans une zone repliable de 48 px. `.how` passe à la ligne : `repeat(auto-fit, minmax(132px, 1fr))`. | `editeur`, `suivis` |
| **Boîte de dialogue en CSS** | `.dlgx` (+ `:target`) | Confirmation avant d'écraser (`modification`) : posée dans la page en cadre d'état ; **« Enregistrer la modification » (`href="#confirmation"`) l'ouvre en plein écran** (`:target`, voile `color-mix(--sf2 88 %)`, aucune nouvelle couleur), « Annuler » (`#haut`) la ferme, « Oui, modifier » (`#reussite`) mène à l'état de réussite. Contient : titre qui nomme le message suivi, webhook et identifiant tronqué, bloc `.diff` « Ce qui change » (avant / après), rappel de ce qui ne change pas. Dans l'application : `role="alertdialog"`. | `modification` |
| **Carte de message suivi** | `.item` (+ `.meta`, `.bad`) | Nom (`h3`) + puce `.chip` (« dans un fil », « post de forum »), lignes `.meta` (webhook, identifiants `.lnk`, dernière vérification), **Modifier** (`.pri`, 48 px, pleine largeur), puis **Renommer** et **Retirer de la liste** (`label.tgl`, panneaux `.pnl`) ; la mention « Retirer ne supprime rien sur Discord » est sous les boutons et dans la confirmation `.cf`. En erreur : bordure `--bad`, bandeau `.er`, Modifier grisé (`aria-disabled` + `aria-describedby`). Un seul `.pri` « Modifier » par carte. | `suivis` |
| **Interrupteur à champ** | `.sw-x` > `.sw` + `.more` | Un interrupteur qui **ouvre son champ** une fois allumé (« Publier dans un fil » → identifiant du fil ; « Créer un post de forum » → titre). | `editeur`, `envoi` |
| **Bascule de thème d'une page** | `.seg` + `label[for=th-…]` | Dans `compte` et `bibliotheque`, les trois choix « Automatique / Clair / Sombre » sont des `label` qui **commandent les mêmes cases** que ◐ ☀ ☾ de la barre du haut (aucune case en double). | `compte`, `bibliotheque` |
| Cadre d'état | `.etat` (+ `.lbl`) | **Réservé aux maquettes** : cadre en pointillés qui montre un état qu'on ne voit qu'après une action (lien au mauvais format, limite dépassée, fichier trop lourd, PHP trop ancien…). Ne part **pas** dans l'interface. | `editeur`, `compte`, `installation` |
| Bandeau de maquette | `.mock` | **Réservé aux maquettes** (explication au lecteur). Ne part **pas** dans l'interface. | toutes |

---

## 6. Points de rupture

Approche **mobile d'abord** : le CSS de base est celui du mobile, les `@media (min-width: …)` ajoutent.

| Nom | Largeur | Disposition | Navigation | Action principale |
|---|---|---|---|---|
| **Mobile** | moins de 768 px | **Une colonne**, 480 px au plus, centrée au-delà. Cartes pleine largeur. | **Deux onglets « Éditer » / « Aperçu »** (`.tabs`). | **Barre collante** `.bar` en bas (« Vérifier et envoyer », ou « Enregistrer la modification » sur un message suivi). |
| **Tablette** | 768 à 1 199 px | **Éditeur et aperçu côte à côte** : deux colonnes égales, la colonne d'aperçu et des limites reste collée sous la barre du haut (`position: sticky`). | Plus d'onglets Éditer / Aperçu ; la barre du haut peut passer à la ligne. | Le bouton Envoyer, ou « Enregistrer la modification » (et les limites), vivent **dans la colonne d'aperçu**, collés eux aussi ; la barre collante du bas disparaît. |
| **Ordinateur** | 1 200 px et plus | Les mêmes deux colonnes ; contenu centré, **1 180 px au plus** ; libellés complets dans la barre du haut. | Idem tablette. | Idem tablette. |

- **Réglages CSS** : `@media (min-width: 768px)` pour passer à deux colonnes, `@media (min-width: 1200px)` pour borner la largeur. **Rien ne bascule entre 768 et 1 199 px** à part le confort (largeur des colonnes).
- **Largeurs de contrôle** : 320, 360, 390 (téléphones), 768 et 820 (tablettes portrait), 1 024 (tablette paysage, petit portable), 1 280 (ordinateur). Aucun défilement horizontal de la page à 320 px (contrôlé : `scrollWidth` = largeur de fenêtre dans les neuf maquettes, et à 360 et 480 px pour les six maquettes mises à jour). **Plus aucune zone ne défile à l'horizontale** : la barre d'outils du texte passe à la ligne (§5).
- **Écart connu** : `ordinateur.html` bascule aujourd'hui à **860 px** et non à 768 px : à corriger (§7.1, ligne « Tablette »).

---

## 7. État des lieux

*Légende : **Présent** = la maquette le montre ; **Manquant** = aucune maquette ne le montre ; **À corriger** = montré, mais incomplet, faux ou en désaccord avec le cahier des charges ou la charte ; **Traité** = corrigé ou ajouté à l'étape 2 (version 1.1), dans les six maquettes mobile concernées. Quand une ligne est « Traité » mais que `suivis-mobile`, `modification-mobile` ou `ordinateur` doivent encore la reprendre, la colonne « Raison » le dit : ce reste est pour les tâches suivantes. Chaque ligne cite le fichier de `docs/maquettes/` et la raison.*

### 7.1 Exigences d'interface du cahier des charges

| Exigence (cahier des charges) | État | Maquette | Raison et correction attendue |
|---|---|---|---|
| **Mobile — onglets « Éditer » et « Aperçu »** (§3) | Présent | `editeur-mobile.html`, `apercu-mobile.html` (`nav.tabs`, `aria-current`) | Dans les maquettes, ce sont deux pages reliées par des liens ; dans l'application, un vrai `role="tablist"` qui garde la saisie. |
| Onglet « Aperçu » d'un **message suivi** | **Traité** (étape 3) | `modification-mobile.html` (`#tb-ap`, `.pane-ap`) | L'onglet reste **dans l'écran** : il montre l'aperçu du « Règlement » après modification (avatar, nom, badge « APP », titre, liste, embed bleu, fichier `reglement.pdf`), avec la bascule « Comme le site / Discord clair / Discord sombre » et la mention « Aperçu indicatif ». La barre collante reste « **Enregistrer la modification** » : le lien vers `apercu-mobile.html` et sa barre d'envoi sont supprimés. |
| **Bouton d'action principal toujours accessible** — Envoyer (§3) | Présent | `editeur-mobile.html`, `apercu-mobile.html` (`.bar` collante « Vérifier et envoyer ›»), puis `envoi-mobile.html` (`.bar` « Envoyer sur « Annonces » ›») | Deux temps : on vérifie le récapitulatif, puis on envoie. Le contenu réserve la place de la barre (`padding-bottom` 110 à 130 px). |
| Bouton d'action principal — **Enregistrer la modification** (§3) | **Traité** (étape 3) | `modification-mobile.html` (`.bar`) | Barre collante : compteurs « Texte 140 / 2 000 » et « Embeds 125 / 6 000 », puis **le seul `.pri` de l'écran** ; il ouvre la confirmation. État « limite dépassée » montré (bouton grisé et expliqué). |
| **Webhook : choix de la destination**, lien collé, nom et avatar (§3) | **Traité** (étape 2) | `editeur-mobile.html` (« 1. Où envoyer ? »), `envoi-mobile.html` (« Où envoyer ? ») ; reste `ordinateur.html` | Trois choix : webhooks enregistrés (…a1b2, …9f3c) et « Coller un lien à la main », qui **ouvre le champ du lien** (CSS `:has`), avec le bandeau « Lien valide » et le nom et l'avatar détectés (Forge Bot). État **sans compte** : champ seul et lien « Créer un compte pour enregistrer vos webhooks ». Sur `ordinateur.html` : tâche suivante. |
| **Lien de webhook invalide** : format vérifié avant l'envoi, erreur claire (§3, critère 5) | **Traité** (étape 2) | `editeur-mobile.html` (cadre « État possible : lien au mauvais format »), `envoi-mobile.html` (« Lien refusé ») | Champ au contour rouge (`input.bad`, `aria-invalid`), bandeau `.er` en `role="alert"` qui dit quoi faire (« Paramètres du salon › Intégrations › Webhooks › Copier l'URL »), et rappel que « Vérifier et envoyer » reste indisponible. |
| **Barre d'outils du texte** (§3) | **Traité** (étape 2 et 3) | `editeur-mobile.html` (`.tb`), `modification-mobile.html` (texte et description de l'embed) ; reste `ordinateur.html` | Quinze boutons en quatre groupes : B, I, U, S, Spoiler ; H1, H2, H3, Petit texte ; liste à puces, liste numérotée, citation ; code, **Bloc de code avec liste « Langage du bloc de code »**, **Lien masqué**. La barre **passe à la ligne** : plus de défilement horizontal. `ordinateur` doit encore reprendre cette barre complète. |
| **Embeds repliables et toutes leurs sections** (§3) | Présent | `editeur-mobile.html`, `modification-mobile.html` (étape 3 : titre, lien, description + barre d'outils, couleur à sept pastilles + sélecteur natif, auteur, champs, miniature et image, pied de page et date) | Toutes les sections du cahier y sont, dans l'éditeur **comme** dans la modification. Réserve : `ordinateur.html` montre un embed **non repliable** (`div.coll`, sans `summary`) et partiel. |
| **Couleur de l'embed** : prédéfinies + sélecteur natif (§3) | **Traité** (étape 2) | `editeur-mobile.html` (`.sws`), `apercu-mobile.html` | Sept pastilles (vrais boutons radio) et le sélecteur natif « Autre couleur ». **Une seule couleur** par embed, reprise partout : `#C2561A` (Orange) dans la pastille cochée, le point de l'embed, le sélecteur natif et la barre de l'aperçu ; `#2563B8` pour l'embed 2. |
| **Champs d'embed, réordonnables par ↑↓** (§3) | **Traité** (étape 2) | `editeur-mobile.html` (`details.fld`) ; reste `ordinateur.html` | Chaque champ s'ouvre sur son **formulaire** : nom, valeur, case « Afficher en ligne », puis ↑ Monter, ↓ Descendre (↑ du premier et ↓ du dernier grisés), ⧉ Dupliquer et ✕ Supprimer. Compteur « Champs (3 / 25) ». `ordinateur.html` garde un résumé sans Dupliquer : tâche suivante. |
| **Ajouter, dupliquer, supprimer, déplacer** — embeds (§3) | **Traité** (étape 2 et 3) | `editeur-mobile.html`, `modification-mobile.html` (« ＋ Ajouter un embed (1 / 10) », « ⧉ Dupliquer », ↑ ↓ grisés pour l'embed unique, « 🗑 Supprimer cet embed » avec confirmation qui nomme l'embed) | Le libellé est **« Dupliquer »** partout (c'est un embed, jamais « Dupliquer vers un envoi »). La suppression d'un **embed** reste permise : elle modifie le contenu du message, elle ne supprime pas le message. |
| **Ajouter, dupliquer, supprimer, déplacer** — champs (§3) | **Traité** (étape 2) | `editeur-mobile.html` (« ＋ Ajouter un champ », ⧉, ✕, ↑, ↓) | ↑ du premier et ↓ du dernier grisés (`aria-disabled`) ; « ✕ Supprimer le champ » en pleine largeur sur sa propre ligne, à 8 px des autres ; après une suppression, bandeau avec **« Annuler »**. |
| **Fichiers depuis l'appareil** : jusqu'à 10, ~10 Mo, jamais stockés (§3) | **Traité** (étape 2) | `editeur-mobile.html` (« 6. Fichiers » : liste, ✕, sélecteur natif « Ajouter une photo ou un fichier », compteur « 1 / 10 · 2,4 Mo / 10 Mo », erreur « Fichier trop lourd » **dès l'ajout**, note « directement vers Discord »), `envoi-mobile.html` | L'erreur de poids s'affiche maintenant dans l'éditeur, au moment de l'ajout, avec la raison (total au-dessus de 10 Mo) et quoi faire. |
| **Mentions** : rôle, membre, salon, avec explication (§3) | **Traité** (étape 2) | `editeur-mobile.html` (« 4. Assistants » : type, identifiant, « Insérer la mention ») ; reste `ordinateur.html` (bouton « @ Mention ») | « Comment trouver l'identifiant ? » est une **zone repliable de 48 px** avec deux schémas (mode développeur, copier l'identifiant) et les étapes pour un rôle, un membre et un salon : plus de lien mort de 15 px. |
| **Protection des notifications cochée par défaut** (§3, critère 6) | Présent | `envoi-mobile.html` (interrupteur `.sw`, 1ʳᵉ option, coché), rappel « **activée** » dans `editeur-mobile.html` § 5 | Absente de `ordinateur.html`, qui n'a aucune option d'envoi (voir « Ordinateur » plus bas). |
| **Dates dynamiques** (§3) | **Traité** (étape 2) | `editeur-mobile.html` (date et heure natives + liste « Comment l'afficher » + « Insérer la date ») ; reste `ordinateur.html` (bouton « 🕒 Date ») | Cinq formats au choix, avec leur rendu écrit : « dans 7 jours », « 18 décembre 2026 à 20:00 », avec le jour, date seule, heure seule. |
| **Options d'envoi** : silencieux, masquer l'aperçu des liens, fil, post de forum (§3) | **Traité** (étape 2) | `editeur-mobile.html` (« 7. Options d'envoi »), `envoi-mobile.html` (5 interrupteurs) | « Publier dans un fil » ouvre le champ **« Identifiant du fil »** et « Créer un post de forum » le champ **« Titre du post »** (interrupteur à champ). La protection des notifications est une case cochée dans « Assistants » de l'éditeur, et le premier interrupteur de l'envoi. |
| **Compteurs de limites en direct** (§3, critère 4) | Présent | `editeur-mobile.html` (`.cnt` dans les titres, barre collante), `apercu-mobile.html` (`.lim`, jauges), `envoi-mobile.html` (`.sum`), `ordinateur.html` (état dépassé) | Texte 2 000, embeds 6 000, description 4 096, champs 25, fichiers 10. |
| **Bouton Envoyer grisé avec explication** quand une limite est dépassée (§3, critère 4) | **Traité** (étape 2, mobile) | `editeur-mobile.html` (cadre « État possible : limite dépassée »), `ordinateur.html` | La barre collante en état dépassé : compteur « ✖ Texte 2 143 / 2 000 » en rouge, bouton « Vérifier et envoyer » grisé (`aria-disabled`, fond `--sf2`, texte `--mut`, sans ombre), et l'explication en français juste dessous : « Le texte dépasse de 143 caractères : Discord n'en accepte que 2 000. Raccourcissez-le : le bouton se réactive dès que la limite est respectée. » |
| **Bouton d'aperçu qui bascule clair / sombre seul** (§3, critère 3) | Présent (précisé à l'étape 2) | `apercu-mobile.html` (`.seg` : « Comme le site / Discord clair / Discord sombre », cases radio CSS, aucun JavaScript), `ordinateur.html` | Il change `--d-*` sans toucher au site. Par défaut l'aperçu suit le thème du site. Un bloc replié « Comparer » montre le même message en clair et en sombre l'un sous l'autre. |
| **Aperçu fidèle, clair et sombre**, sans logo ni police Discord (§3) | **Traité** (étape 2 et 3) pour `apercu-mobile.html`, `suivis-mobile.html`, `modification-mobile.html` ; reste `ordinateur.html` | `apercu-mobile.html`, `suivis-mobile.html` (aperçu de vérification), `modification-mobile.html` (onglet Aperçu) | Avatar, nom, badge « APP », horodatage, titre, liste, embed avec barre de couleur, champs, pied de page, fichier joint (« (modifié) » sur un message modifié). Police du site, aucun logo. **`--d-ln` clair `#005FD0` reporté** (§3.2). |
| **Mention « aperçu indicatif »** (§3) | **Traité** (étape 3) sauf `ordinateur.html` | `apercu-mobile.html`, `suivis-mobile.html` (« **Aperçu indicatif** : le rendu réel sur Discord peut légèrement varier… » sous « C'est bien celui-ci ? »), `modification-mobile.html` (sous le sélecteur de thème de l'aperçu) | Reste `ordinateur.html` (seul le mot « indicatif » suit le titre) : écrire « Aperçu indicatif » partout. |
| **Brouillon sauvegardé automatiquement** (§3, critère 7) | **Traité** (étape 2) | `editeur-mobile.html` (en tête : « Brouillon enregistré sur cet appareil. Rien n'est perdu si vous fermez la page… », `role="status"`) | Le témoin est visible dès l'ouverture ; la reprise du brouillon à la réouverture est dite dans la même phrase. |
| **Bouton « Nouveau message »** (§3) | **Traité** (étape 2) | `editeur-mobile.html` (« ＋ Nouveau message » + confirmation), `bibliotheque-mobile.html` (« ＋ Nouveau message ») ; `ordinateur.html` l'avait déjà | Un seul libellé, **« Nouveau message »**, partout. Dans l'éditeur, une confirmation nomme le brouillon (« Le brouillon « Soirée jeux de décembre » sera effacé de cet appareil ») et précise que les messages enregistrés ne sont pas touchés. |
| **Thèmes** : sélecteur Automatique / Clair / Sombre toujours accessible, mémorisé dans le compte (§3, critères 8 et 9) | Présent | Les neuf maquettes (`.theme`, ◐ ☀ ☾, 44 px) ; `bibliotheque-mobile.html` (`.seg` « Thème du site » dans le compte) | Les deux thèmes existent partout. L'absence de flash est une affaire de code (`theme-init.js`). |
| **Compte — création**, identifiant + mot de passe (10 caractères) (§3) | Présent | `compte-mobile.html` | Identifiant, mot de passe avec « Afficher », confirmation, case « 15 ans ou plus », « Continuer sans compte ». |
| **Compte — avertissement « pas de récupération du mot de passe »** (§3) | Présent (précisé à l'étape 2) | `compte-mobile.html` (`.warn` : « **Aucune récupération possible** — Mot de passe oublié = compte perdu »), rappel dans « Se connecter » et « Changer mon mot de passe » | Bloc orange bordé, visible avant le formulaire ; repris là où l'on saisit un mot de passe. |
| **Compte — connexion** (§3, critère 15) | **Traité** (étape 2) | `compte-mobile.html` (« Se connecter ») | Formulaire identifiant + mot de passe avec « Afficher », « Se connecter », rappel « Mot de passe oublié ? », erreur « Identifiant ou mot de passe incorrect… il vous reste 2 essais » et **blocage après 5 essais** : « Connexion bloquée pendant 15 minutes… », bouton grisé et expliqué. |
| **Compte — suppression** : efface tout, les messages Discord restent (§3, critère 16) | **Traité** (étape 2) | `compte-mobile.html` (« Supprimer mon compte »), `bibliotheque-mobile.html` (« Zone sensible ») | Écran de confirmation : liste de ce qui est effacé (2 webhooks, 4 messages, 3 messages suivis, identifiant), rappel que **les messages publiés restent sur Discord**, saisie du mot de passe, case « Je comprends que c'est définitif », « Annuler » puis bouton rouge grisé tant que les deux ne sont pas faits ; et **écran de fin** « Compte supprimé ». |
| **Compte — export des données** (§3, critère 16) | **Traité** (étape 2) | `compte-mobile.html` (« Exporter mes données »), `bibliotheque-mobile.html` | Écran dédié : ce que contient le fichier (identifiant, webhooks, messages, messages suivis), bouton « Télécharger mes données » et mise en garde (le fichier contient les liens en entier). **L'écran de changement de mot de passe existe** : actuel, nouveau avec compteur, confirmation, bandeaux de réussite et d'erreur. |
| **Webhooks enregistrés, liens tronqués « …a1b2 »** (§3, critère 13) | **Traité** (étape 2) | `bibliotheque-mobile.html` (« Mes webhooks », `.lnk`, compteur 2 / 50, note 🔒), `editeur-mobile.html`, `envoi-mobile.html` | Troncature respectée partout. **Formulaire d'ajout** (nom, lien collé, « Vérifier et ajouter », exemples de réussite et d'erreur), **Renommer** (champ + « Enregistrer le nom ») et **Supprimer** avec confirmation qui nomme le webhook et prévient qu'un message suivi lié ne pourra plus être modifié. |
| **Messages enregistrés** : liste, ouvrir, modifier, dupliquer, renommer, supprimer, quotas (§3) | **Traité** (étape 2) | `bibliotheque-mobile.html` (« Mes messages » 4 / 200, tri par date de modification, quotas, avertissement sur les fichiers non enregistrés), `editeur-mobile.html` (« 8. Enregistrer ce message ») | Chaque message : « ✎ Ouvrir et modifier », « ⧉ Dupliquer », « Renommer » (champ + « Enregistrer le nom ») et « 🗑 Supprimer » (confirmation avec le nom). Bloc « Vos quotas » : 4 / 200 messages, 2 / 50 webhooks, 3 / 100 suivis, 64 Ko par message. **L'éditeur propose « Enregistrer le message »** avec son nom. |
| **Messages suivis — déclaration** : nom, webhook, lien **ou** identifiant du message, fil (§3, critère 17) | **Traité** (étape 3) | `suivis-mobile.html` (« Suivre un nouveau message ») | Champ **« Nom (pour vous) »** ; **« Quel webhook a posté ce message ? »** (deux webhooks enregistrés, **« Coller un lien à la main » qui ouvre le champ « Lien du webhook »** en CSS `:has`, avec la mention du chiffrement et de « …a1b2 ») ; champ unique **« Lien ou identifiant du message »** ; bandeau « Lien reconnu : message …6615, **fil …2216 détecté dans le lien** » ; cadre « identifiant seul, sans fil » avec le champ facultatif « Identifiant du fil » ; rappel de la limite (« un webhook ne peut suivre que les messages qu'il a lui-même postés ») ; états « vérification en cours » et « limite atteinte 100 / 100 ». |
| **Messages suivis — aide illustrée** (téléphone et ordinateur) (§3) | **Traité** (étape 3) | `suivis-mobile.html` (`details.how`) | Deux schémas SVG (téléphone, ordinateur, `role="img"` + texte) puis les étapes : copier **le lien** (téléphone, ordinateur) et copier **l'identifiant seul** (mode développeur). Zone repliable de 48 px, ouverte. |
| **Messages suivis — vérification** : aperçu du message trouvé (§3, critère 17) | **Traité** (étape 3) | `suivis-mobile.html` (« Vérification : message trouvé ») | Bandeau « Message trouvé dans le fil …2216, posté par le webhook « Annonces » », **« C'est bien celui-ci ? »**, mention « Aperçu indicatif », aperçu façon Discord, puis **« Non, changer » / « Oui, le suivre »** et la précision que le message n'est pas modifié sur Discord. État de chargement : « Vérification en cours… » avec bouton grisé. |
| **Messages suivis — erreurs claires** (§3, critère 19) | **Traité** (étape 3) | `suivis-mobile.html` (trois cadres d'erreur, `item.bad`), `modification-mobile.html` (quatre états) | Déclaration : « **Ce message n'a pas été envoyé par ce webhook** », « **Message introuvable ou supprimé** », « **Ce lien n'est pas reconnu** » (champ au contour rouge, `aria-invalid`). Modification : refusée, Discord injoignable, message supprimé à l'ouverture. Chaque erreur dit ce qui s'est passé puis quoi faire. Non maquetté : rien. |
| **Messages suivis — modification** : contenu rechargé, éditeur habituel (§3, critère 18) | **Traité** (étape 3) | `modification-mobile.html` | Bandeau « Vous modifiez le message suivi « Règlement » » (webhook, identifiant), encart « on peut seulement modifier », bandeau « Contenu rechargé depuis Discord » + « Recharger depuis Discord », texte avec la barre d'outils complète, embed complet, onglets Éditer / Aperçu dans la page. **Mode de repli** : deux cadres d'avertissement (dernier contenu enregistré, éditeur vide) avec « Réessayer le rechargement ». |
| **Messages suivis — confirmation avant d'écraser, avec le nom** (§3, §7 « aperçu avant/après ») | **Traité** (étape 3) | `modification-mobile.html` (`#confirmation`, `.dlgx`) | **« Enregistrer la modification » ouvre la boîte** (CSS `:target`) : « Modifier le message « Règlement » ? », webhook et identifiant, **bloc « Ce qui change » avec avant / après**, rappel de ce qui ne change pas (nom, avatar, pièce jointe), puis « Annuler » et « Oui, modifier ». Aucun nouveau message n'est publié : c'est dit. Réussite (« Message « Règlement » modifié sur Discord ») montrée ensuite. |
| **Messages suivis — nom et avatar en lecture seule** (§3) | **Traité** (étape 3) | `modification-mobile.html` (« Nom et avatar affichés 🔒 ») | Avatar et champ « Nom affiché » en `readonly` (fond `--sf2`, `aria-readonly`), explication reliée au champ : « Lecture seule. Discord ne permet pas de changer le nom ni l'avatar d'un message déjà publié. » |
| **Messages suivis — pièces jointes conservées** (§3, critère 18) | **Traité** (étape 3) | `modification-mobile.html` (« Pièces jointes 🔒 ») | `reglement.pdf`, puce « conservée », mention « conservées telles quelles », ni ajout ni retrait pour l'instant (V2) ; la pièce jointe figure aussi dans l'aperçu. |
| **Messages suivis — aucun « Renvoyer », « Dupliquer vers un envoi », « Supprimer le message »** (§3, critère 20) | **Traité** (étape 3) | `suivis-mobile.html`, `modification-mobile.html` | Aucun bouton ni lien de ce genre, ni « Envoyer » comme libellé : contrôlé par recherche (`grep -i`) sur les deux fichiers. Un encart sur chaque écran dit que **« sur un message suivi, on peut seulement modifier »**. L'onglet Aperçu ne mène plus à `apercu-mobile.html` (la brèche est fermée). `bibliotheque-mobile.html` : Modifier / Voir seulement. |
| **Messages suivis — « Retirer » avec sa mention** (§3, critère 20) | **Traité** (étape 3) | `suivis-mobile.html` (« Retirer de la liste » + panneau de confirmation) | Mention **sous les boutons de chaque carte** (« Retirer ne supprime rien sur Discord : le message reste en place ») **et** confirmation qui nomme le message : « Retirer « Planning tournoi » de la liste ? Le message reste en place sur Discord : rien n'y est supprimé ni modifié. » Bouton dangereux séparé de 8 px, jamais le premier. |
| **Tablette : éditeur et aperçu côte à côte** (§3, critère 2) | **À corriger** | `ordinateur.html` (`.cols`) | La bascule en une colonne est à **860 px** (`@media (max-width: 860px)`). Mesuré : à **768 px et 820 px** (iPad portrait), une **seule colonne** ; deux colonnes seulement à partir de 1 024 px. Le cahier veut côte à côte sur tablette : bascule à **768 px** (§6). Aucune capture dédiée 768-1 199 px. |
| **Ordinateur : éditeur et aperçu côte à côte** (§3, critère 2) | **À corriger** | `ordinateur.html` (deux colonnes de 578 px à 1 280 px, aperçu collant, `.app` 1 180 px) | La mise en page est là, mais la maquette est **partielle** : pas de choix de webhook dans la liste, pas d'options d'envoi (donc pas de protection des notifications), couleur / auteur / miniature / image / pied de page absents, fichiers réduits à un bouton, aucun accès aux messages suivis. À compléter par les mêmes composants que sur mobile. |
| **Pages légales** : mentions légales, confidentialité, CGU (§3) | **Manquant** | — | Les liens sont dans tous les pieds de page (`href="#"`), mais **aucune page de lecture** n'est maquettée : titre, sommaire, texte long, retour à l'éditeur. |
| **Pied de page** : liens légaux, « non affilié à Discord », « réservé aux 15 ans et plus » (§3, critère 26) | Présent | `editeur-mobile`, `apercu-mobile`, `envoi-mobile`, `compte-mobile`, `bibliotheque-mobile`, `suivis-mobile`, `modification-mobile`, `ordinateur` (`.foot`) | Quatre liens de 44 px sur chaque page. Absent de `installation.html`, qui est une page autonome (sans objet). Adresse de contact : lien « Contact », l'adresse vient de l'installation. |
| **Numéro de version affiché discrètement** (§3) | **Traité** (étape 2 et 3) pour huit maquettes ; reste `ordinateur` | `.ver`, 12 px | Les huit maquettes affichent **« Version 0.1.0 »**, la valeur du fichier `VERSION`. Dans l'application, la valeur vient du fichier `VERSION` ; ne jamais figer un numéro dans l'interface. |
| **`install.php`** : six étapes, PHP 8.2 ou plus (§3, `docs/architecture.md` §8.2) | **Traité** (étape 2) | `installation.html` | « PHP 8.5 — Version suffisante : **PHP 8.2 ou plus** est demandé » ; état « PHP 8.1 : trop ancienne » avec quoi faire dans cPanel. Les **étapes 3 à 6** (tables, clé et configuration avec auto-test d'exposition, pages légales, fin et verrou) et l'écran **« Ce site est déjà installé »** (403) sont maquettés sous l'étape 2. |
| **Contrastes lisibles dans les deux thèmes** (§4, critère 10) | **Traité** (étape 2 et 3) pour huit maquettes ; reste `ordinateur` (reporter `--d-ln` et l'avatar) | les huit + §3 | Calculés au §3 et **contrôlés dans le navigateur** (étape 3 : chaque texte de `suivis` et `modification`, à 320, 360 et 480 px, thème clair et sombre, aperçu en « Comme le site », « Discord clair » et « Discord sombre » : tout ≥ 4,5:1). Seul échec : `--acc` en texte sur `--bg` clair, interdit par la règle et jamais employé. |
| **Zones tactiles de 44 px, aucun glisser-déposer** (§3, critère 29) | **Traité** (étape 2 et 3) pour huit maquettes ; reste `ordinateur` | les huit + §7.2 | **Aucun glisser-déposer**. Mesuré à 320, 360 et 480 px, zones repliables ouvertes : **0 cible sous 44 px, 0 champ sous 48 px, 0 défilement horizontal** dans `suivis` et `modification`. |
| **Sélecteurs natifs pour la couleur et la date** (§3) | Présent | `editeur-mobile.html` (`input[type=color]`, `datetime-local` ×2) | Aussi `<select>` pour le type de mention. |
| **Polices et ressources hébergées chez nous, aucune ressource tierce** (§3, §4, critère 26) | Présent | les neuf maquettes | Aucun `<link>`, `<script>`, `@import`, `@font-face` ni `url()` : tout est en CSS et SVG intégrés, polices du système. |

### 7.2 Cibles tactiles de moins de 44 px (critère 29)

**Version 1.0** : 293 cibles mesurées à 360 px, 9 sous 44 px (logotype, lien d'aide des mentions, deux liens de la case des conditions), et 16 champs à 46 px au lieu de 48.

**Version 1.1 (étape 2)** : les six maquettes mises à jour n'ont **aucune cible sous 44 × 44 px ni aucun champ sous 48 px** (mesure à 320, 360 et 480 px, Chromium sans interface, zones repliables ouvertes, DejaVu Sans). Corrections faites :

| Fichier | Élément | Correction |
|---|---|---|
| les six | Lien du logotype `a.brand` (37,8 px) | `min-height: 44px` ; **sous 350 px, seul le pictogramme reste visible** (le texte devient `.vh`), car le texte passait sous le sélecteur de thème. |
| `editeur-mobile.html` | Lien « Comment trouver l'identifiant ? » (15 px) | Zone repliable `summary` de 48 px avec schémas et étapes. |
| `compte-mobile.html` | Liens des conditions dans la phrase de la case (18 px) | Deux lignes « Lire les conditions d'utilisation ›» et « Lire la politique de confidentialité ›» de 44 px (`.lnkrow`), sous la case. |
| les six | Champs de 46 px | `min-height: 48px` sur tous les champs, listes et zones de texte ; sélecteur de couleur à 48 px. |
| les six | Lien « CGU » du pied de page | `min-width: 44px` sur `.foot a`. |
| `editeur-mobile.html` | ↑ ↓ ⧉ ✕ d'un champ à 4 px les uns des autres | Boutons à libellé qui passent à la ligne ; **✕ Supprimer le champ en pleine largeur, sur sa propre ligne**, à 8 px au-dessus. |
| `bibliotheque-mobile.html` | Boutons « Renommer » / « 🗑 Supprimer » côte à côte | « Supprimer » est sur sa propre ligne, jamais le premier de la rangée. |

**Version 1.2 (étape 3)** : `suivis-mobile` et `modification-mobile` n'ont **aucune cible sous 44 × 44 px ni aucun champ sous 48 px** (mêmes conditions, 320, 360 et 480 px, thèmes clair et sombre, onglet Aperçu compris). Corrections faites : logotype de `suivis` à 44 px (pictogramme seul sous 350 px) ; champs de `modification` de 44 à 48 px ; barre d'outils à 44 px qui passe à la ligne ; boutons « Modifier » de 48 px, « Renommer » et « Retirer de la liste » de 44 px, séparés de 8 px ; case des pastilles de couleur et « Autre couleur » à 44 et 48 px.

**Reste à corriger, par la tâche suivante** : le logotype de `ordinateur` (34 px) et ses champs de 46 px.

À surveiller, sans être en échec :
- **Contrôles dessinés plus petits que 44 px, dans une cible plus grande** : interrupteur `.sw input` 52 × 32 dans une ligne de 64 px ; case `.chk input` 28 × 28 dans une étiquette de 48 px ; radio `.opt .rd` 24 × 24 dans une ligne de 60 px ; case invisible d'un `label.tgl`. **Valables à condition que le `<label>` enveloppe le contrôle**, comme dans les maquettes.
- Pastilles de couleur : 44 × 44 px, écart de 4 px entre elles : conforme.
- Les textes de l'aperçu Discord (liens, mentions, spoiler) ne sont **pas des cibles** : l'aperçu n'est pas interactif.

### 7.3 Autres écarts relevés dans les maquettes

| Fichier | Constat | Correction |
|---|---|---|
| tous | `--wbd` (contour d'avertissement) n'était déclarée que dans `compte-mobile` et `installation` ; `--d-fi` manque dans `suivis-mobile`. | **Traité** : `--wbd` est déclarée dans les six maquettes mises à jour. **Traité** pour `suivis` et `modification` (étape 3). Reste `ordinateur`. |
| `modification-mobile.html` | Le focus est écrit `:focus-visible, label:has(input:checked):focus-within` : l'anneau n'apparaît que sur l'étiquette **cochée**. | **Traité** (étape 3) : `:focus-visible, label:has(input:focus-visible)` comme les autres fichiers. |
| `editeur-mobile.html`, `apercu-mobile.html` | Pastille d'embed, point, barre de l'aperçu et sélecteur natif n'étaient pas la même couleur. | **Traité** : une seule couleur par embed (`#C2561A`, `#2563B8`). |
| `editeur-mobile.html` | Le bouton d'embed s'appelait « ⧉ Copier ». | **Traité** : « Dupliquer » partout. |
| `editeur-mobile.html` | Le sélecteur de webhook proposait « Coller un lien à la main » sans le champ. | **Traité** : champ, état « lien invalide » et état « sans compte ». |
| `ordinateur.html` | `.btn[disabled]` n'est défini que dans ce fichier. | **Traité côté mobile** : `.btn[aria-disabled=true]` est défini dans chacune des six maquettes (fond `--sf2`, texte `--mut`, sans ombre, bordure `--bd`) ; `ordinateur.html` à aligner. |
| tous | Le numéro de version affichait « Version 1.0.0 » ; le site est en **0.1.0**. | **Traité** dans les six maquettes (« Version 0.1.0 »). Dans le code : lire le fichier `VERSION`. **Traité** pour `suivis` et `modification` (étape 3). Reste `ordinateur`. |
| `installation.html` | `.next { opacity: .85 }` sur les étapes à venir. | **Supprimé** : cartes pleines avec une puce « À venir ». |
| `editeur-mobile.html` | La barre d'outils défilait à l'horizontale sans indice. | **Traité** : elle passe à la ligne, en quatre groupes. |
| les six | En dessous de 350 px, le texte du logotype passait sous le sélecteur de thème (titre sur trois lignes dans `envoi`). | **Traité** : pictogramme seul sous 350 px ; titre des écrans secondaires sur sa propre ligne sous 420 px. |

### 7.4 Écarts entre le socle v0.1 (`main.css`) et la charte

| Sujet | Socle v0.1 | Charte | Action pour le lot concerné |
|---|---|---|---|
| Variables absentes | pas de `--wars`, `--wari`, `--wbd`, `--pb`, `--ps`, ni de `--d-*` | §2.1 et §2.2 | Les ajouter (clair et sombre) avant les bandeaux d'avertissement, le bouton principal et l'aperçu. |
| Bouton principal, dangereux, secondaire ghost | seul `.btn` existe | §5 | Ajouter `.pri`, `.dng`, `.ghost`, `.full`. |
| Taille des aides | `.hint` 14 px | 13 px dans les maquettes | Aligner sur les maquettes (13 px, jamais moins de 12). |
| Largeur de page | `.app` 760 px au plus | §6 : 480 px (mobile), deux colonnes à partir de 768 px, 1 180 px au plus | Remplacer par les trois modes du §6 au lot de l'éditeur. |
| Taille des champs | non défini | 48 px (§4.1) | Dès le premier formulaire (installation, éditeur). |
| Mise en forme du lien | `.link` = `--acci` | §2.1 (`--acc` interdit en texte sur `--bg`) | Conforme ; garder. |
| Thème | `data-theme` sur `<html>`, `theme-init.js` | §2.4 | Conforme. |

---

## 8. Historique

### Version 1.1 — étape 2 : maquettes mobile mises à jour

**Fichiers modifiés** : `editeur-mobile.html`, `apercu-mobile.html`, `envoi-mobile.html`, `compte-mobile.html`, `bibliotheque-mobile.html`, `installation.html`, et `tests/maquettes/contrastes.mjs` (nouvelles paires de l'aperçu, avatar corrigé).

**Carte blanche utilisée** (le style reste celui de l'atelier de forge) :
- La barre d'outils du texte **passe à la ligne** au lieu de défiler (§5).
- Les confirmations (`.cf`), les panneaux Renommer / Supprimer (`label.tgl`), les interrupteurs à champ et l'aide illustrée sont de nouveaux composants **construits avec les variables existantes**.
- Les maquettes montrent aussi les **états qu'on ne voit qu'après une action** (lien invalide, limite dépassée, fichier trop lourd, connexion bloquée, PHP trop ancien…), dans des cadres en pointillés `.etat`.

**Couleurs** : **aucune nouvelle variable, aucune nouvelle couleur** ; deux valeurs corrigées, calculées au §3 : `--d-ln` clair `#006CE7` → `#005FD0`, fin du dégradé de l'avatar `#E8A33A` → `#B0581A`. L'ancien `#E8833A` (embed) est remplacé par `#C2561A`, déjà présent parmi les pastilles.

**Reste pour les tâches suivantes** : tablette et ordinateur (`ordinateur`), pages légales, et le report de `--d-ln`, de l'avatar, de la barre d'outils complète, de « Version 0.1.0 » et du logotype de 44 px dans `ordinateur`. (Les messages suivis sont traités à l'étape 3, ci-dessous.)

### Version 1.2 — étape 3 : messages suivis (modification seule)

**Fichiers modifiés** : `suivis-mobile.html`, `modification-mobile.html` (réécrits sur le CSS des six maquettes de l'étape 2) et cette charte. Aucune autre maquette, aucun code.

**Ce que montrent les deux écrans** (cahier des charges §3 « Messages suivis — modification seule », critères 17 à 21) :
- `suivis-mobile` : liste (compteur « 3 / 100 » et jauge), cartes avec nom, webhook, identifiant tronqué, puce « dans un fil » ou « post de forum », date de dernière vérification, **Modifier** (action principale, mène à `modification-mobile.html`), **Renommer**, **Retirer de la liste** (mention et confirmation qui disent que Discord n'est pas touché) ; un message en erreur ; formulaire de déclaration (nom, webhook choisi ou collé, lien **ou** identifiant, fil détecté), aide illustrée téléphone et ordinateur, vérification avec aperçu, « Oui, le suivre » / « Non, changer », trois erreurs en français, limite de 100.
- `modification-mobile` : bandeau « Vous modifiez le message suivi « Règlement » », contenu rechargé dans l'éditeur habituel, nom et avatar en lecture seule, pièces jointes conservées, onglets Éditer / Aperçu **dans la page**, barre collante avec les compteurs et **le seul bouton principal « Enregistrer la modification »**, confirmation qui rappelle le nom (avant / après), réussite, trois erreurs, deux modes de repli.
- **Interdits tenus** : aucun bouton ni lien « Renvoyer », « Envoyer », « Dupliquer vers un envoi », « Supprimer le message » ou « Supprimer sur Discord » ; un encart sur chaque écran dit qu'on peut seulement modifier. L'ancien lien de l'onglet Aperçu vers `apercu-mobile.html` (et sa barre d'envoi) est supprimé.

**Carte blanche utilisée** : l'onglet Aperçu et la boîte de confirmation sont **fonctionnels sans JavaScript** (radios `:has`, ancres `:target`) ; « Oui, modifier » est un bouton `.yes`, non principal, pour garder un seul `.pri` sur l'écran de modification ; la déclaration montre aussi les états « vérification en cours », « identifiant seul, sans fil » et « limite atteinte ».

**Couleurs** : **aucune nouvelle couleur et aucune nouvelle variable**. Les valeurs écrites en dur sont celles qui existent déjà (pastilles d'embed §2.3, dégradé d'avatar corrigé `#C8421C` → `#B0581A`, `--d-ln` clair `#005FD0`). Le voile de la boîte de confirmation est calculé par `color-mix` sur `--sf2` : ce n'est pas une couleur de plus. Les paires nouvelles sont déjà au §3 : `--acci` sur `--accs` (bouton `.yes`, 7,03:1 clair, 8,42:1 sombre), `--ink` sur `--sf2` (champ en lecture seule, 13,62:1 et 16,71:1), `--mut` sur `--sf2` (bouton grisé, 5,63:1 et 8,86:1), `--d-ts` sur `--d-bg` (« (modifié) », 6,46:1 et 5,24:1). Contrôle dans le navigateur : voir le §7.1 (ligne « Contrastes »).
