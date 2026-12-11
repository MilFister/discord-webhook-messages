# Charte d'identité visuelle — Discord Webhook Messages

*Version 1.0 — 11 décembre 2026. Rédigée par le designer de l'équipe, lot 2 (« Lot 1 — Validation des maquettes »).*
*Sources : cahier des charges v1.3 (§3 « Design de l'interface », « Thèmes clair et sombre », « Mobile, tablette, ordinateur » ; §4 « Accessibilité » ; §6 critères 10, 11 et 29), `docs/cadrage/` (technique, conformité), les neuf maquettes de `docs/maquettes/`, le socle `frontend/src/styles/main.css` (v0.1) et `docs/architecture.md`.*

**À quoi sert ce document.** Il **fait foi pour les lots suivants** : toute couleur, tout rayon, toute taille d'interface s'y lit. Il décrit les maquettes **telles qu'elles sont** (sections 1 à 6), fixe les règles pour la suite, puis dresse l'**état des lieux** (section 7) : ce que les maquettes montrent déjà, ce qui manque et ce qui doit être corrigé **avant** que MilFister les valide (critère 11). Les maquettes HTML n'ont **pas** été modifiées par cette tâche.

**Ce qui est mesuré, et comment.**
- Les ratios de contraste sont **calculés** (formule WCAG 2.1) par `tests/maquettes/contrastes.mjs`, qui lit les couleurs directement dans les maquettes. Pour recalculer : `node tests/maquettes/contrastes.mjs` (option `--strict` : code de sortie 1 s'il reste un échec).
- Les cibles tactiles sont **mesurées** dans un navigateur sans interface (Chromium sans interface, 293 cibles relevées à 360 px de large, les zones repliables étant ouvertes ; contrôle à 320 px, puis à 768, 800, 820, 1 024 et 1 280 px pour `ordinateur.html`). L'atelier n'a aucune police système : le navigateur a utilisé DejaVu Sans, plus large que les polices des téléphones. Les **hauteurs fixées par le CSS** (`min-height`) sont donc fiables ; les **largeurs de texte** sont plutôt surestimées.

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

Deux thèmes (clair, sombre) et un mode **Automatique** qui suit le système. Les couleurs vivent dans des **variables CSS** : le code n'écrit **jamais** une couleur en dur, sauf les exceptions du §2.3. Les valeurs ci-dessous sont lues dans les maquettes ; elles sont **identiques dans les neuf fichiers** (contrôle fait par le script, voir §3).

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
| `--wbd` | Contour d'avertissement | Bordure 2 px du grand bloc d'avertissement (compte, installation) ; absente de 7 maquettes sur 9 | `#B7791F` | `#E0A83A` |
| `--foc` | Focus | Contour de focus clavier, 3 px | `#1D5FD1` | `#7DB0FF` |
| `--pb` | Bordure du bouton principal | Bordure 2 px de `.pri` | `#211D2B` | `#FFB594` |
| `--ps` | Ombre du bouton principal | Ombre pleine décalée de 4 px sous `.pri` | `#211D2B` | `#9B4425` |

Associations obligatoires : texte sur fond — `--ink`/`--mut` sur `--bg`, `--sf`, `--sf2` ; `--onacc` sur `--acc` ; `--oki` sur `--oks` ; `--badi` sur `--bads` ; `--wari` sur `--wars` ; `--acci` sur `--accs`. **`--acc` s'utilise en texte seulement sur `--sf`** (4,93:1) ; sur `--bg` clair il tombe à 4,46:1 : on y prend `--acci`.

### 2.2 Variables de l'aperçu Discord (`--d-*`)

L'aperçu a **sa propre palette**, indépendante du site : l'utilisateur peut voir un site clair avec un aperçu Discord sombre, et inversement. Le sélecteur de l'aperçu (« Comme le site », « Discord clair », « Discord sombre ») ne change que ces variables. En mode « Comme le site », le thème clair du site donne Discord clair, et le sombre donne Discord sombre. Les variables `--d-*` ne sont déclarées que dans `apercu-mobile`, `suivis-mobile` et `ordinateur`.

| Variable | Nom | Rôle | Discord clair | Discord sombre |
|---|---|---|---|---|
| `--d-bg` | Fond du message | Fond de la zone d'aperçu `.dc` | `#FFFFFF` | `#313338` |
| `--d-tx` | Texte du message | Corps du message, description d'embed | `#313338` | `#DBDEE1` |
| `--d-nm` | Nom et titres | Nom de l'auteur, nom d'auteur et titre de champ d'embed | `#060607` | `#FFFFFF` |
| `--d-ts` | Horodatage | « Aujourd'hui à 18:42 » | `#5C5E66` | `#A4A7AE` |
| `--d-em` | Fond d'embed | Fond de la carte d'embed (la barre de couleur à gauche prend la couleur de l'embed) | `#F2F3F5` | `#2B2D31` |
| `--d-ln` | Lien | Titre d'embed à lien, lien dans le texte, nom de fichier | `#006CE7` | `#4FB4F5` |
| `--d-mu` | Texte discret | Pied d'embed, taille de fichier | `#4E5058` | `#B5BAC1` |
| `--d-fi` | Fond de fichier | Pastille d'un fichier joint (absente de `suivis-mobile`, qui n'en a pas besoin) | `#E3E5E8` | `#1E1F22` |
| `--d-bd` | Bordure | Contour de la zone d'aperçu : décoratif | `#D9DBDF` | `#26272B` |

La barre de couleur à gauche d'un embed prend la **couleur choisie pour l'embed** (§2.3), pas une variable.

### 2.3 Couleurs écrites en dur dans les maquettes

| Élément | Valeur | Remarque |
|---|---|---|
| Pastilles de couleur d'embed (`.c`) | Orange `#C2561A`, Rouge `#C0392B`, Jaune `#B7791F`, Vert `#1B7F4B`, Bleu `#2563B8`, Violet `#7A3FC4`, Gris `#5A6070` | Identiques en clair et en sombre : c'est la couleur de l'embed envoyé, pas celle du site. Choisies pour que la coche blanche reste lisible (§3.3). Le choix « Autre » ouvre le **sélecteur natif** du téléphone. |
| Avatar par défaut (`.av`) | Dégradé `#C8421C` → `#E8A33A`, initiales blanches | Remplace l'avatar du webhook tant qu'il n'est pas chargé. **Fin de dégradé à corriger** (§3.3). |
| Point d'embed (`.dot`), barre d'embed de l'aperçu | `#E8833A` (embed 1), `#2563B8` (embed 2) | Doivent toujours reprendre la couleur choisie de l'embed. |
| Bouton blanc d'un interrupteur éteint | `#FFFFFF` | Contraste avec `--bd` calculé au §3. |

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
| Lien : `--d-ln` / `--d-bg` | Lien dans le message | 4,5:1 | 4,88:1 — réussi | 5,52:1 — réussi |
| Texte d'embed : `--d-tx` / `--d-em` | Description | 4,5:1 | 11,38:1 — réussi | 10,21:1 — réussi |
| Nom dans l'embed : `--d-nm` / `--d-em` | Auteur, titre de champ | 4,5:1 | 18,24:1 — réussi | 13,79:1 — réussi |
| Titre à lien d'embed : `--d-ln` / `--d-em` | Titre cliquable | 4,5:1 | 4,39:1 — **ÉCHEC** | 6,02:1 — réussi |
| Pied d'embed : `--d-mu` / `--d-em` | Pied de page, 12 px | 4,5:1 | 7,24:1 — réussi | 7,06:1 — réussi |
| Texte discret : `--d-mu` / `--d-bg` | Taille de fichier | 4,5:1 | 8,03:1 — réussi | 6,47:1 — réussi |
| Fichier joint : `--d-ln` / `--d-fi` | Nom du fichier | 4,5:1 | 3,87:1 — **ÉCHEC** | 7,20:1 — réussi |
| Fichier joint : `--d-mu` / `--d-fi` | Taille du fichier | 4,5:1 | 6,36:1 — réussi | 8,44:1 — réussi |

**Lecture.** Discord sombre passe partout. **Discord clair a deux échecs** : le titre d'embed à lien (`--d-ln` sur `--d-em`, 4,39:1) et le nom de fichier (`--d-ln` sur `--d-fi`, 3,87:1). C'est la couleur de lien de Discord : la reproduire à l'identique donne un texte trop pâle sur le gris des embeds. Correction proposée, calculée : `--d-ln` clair `#005FD0` (5,91:1 sur le message, 5,33:1 sur l'embed, 4,69:1 sur le fichier), un bleu à peine plus foncé, donc toujours reconnaissable.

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

Avatar par défaut (initiales blanches, dégradé `#C8421C` → `#E8A33A`) :

- blanc sur `#C8421C` : 4,93:1 (seuil 4,5:1 : réussi)
- blanc sur `#E8A33A` : 2,15:1 (seuil 4,5:1 : ÉCHEC)

**Lecture.** Les sept pastilles passent (la plus juste est le jaune, 3,64:1, pour une coche qui est un élément d'interface). **Les initiales blanches de l'avatar échouent** sur la fin du dégradé : correction proposée `#B0581A` (4,93:1). L'avatar est décoratif (`aria-hidden`) et le nom de l'auteur est écrit à côté ; la correction reste demandée pour la lisibilité.

### 3.4 Cas particuliers

- installation.html, `.next{opacity:.85}` (étapes suivantes), thème clair : `--mut` sur `--sf` mélangés à 85 % avec `--bg` = 4,77:1 (seuil 4,5:1 : réussi)
- installation.html, `.next{opacity:.85}` (étapes suivantes), thème sombre : `--mut` sur `--sf` mélangés à 85 % avec `--bg` = 5,97:1 (seuil 4,5:1 : réussi)

### 3.5 Synthèse

| Résultat | Paires |
|---|---|
| Réussies, dans les deux thèmes | Toutes les paires du site (texte principal et discret sur les trois fonds, texte sur accent, quatre bandeaux, texte de succès et d'erreur, focus, bordures de champ, états, jauge, contour d'avertissement) |
| **Échec** | `--acc` sur `--bg` clair en texte (4,46:1, usage interdit par la règle) ; **Discord clair** : `--d-ln` sur `--d-em` (4,39:1) et sur `--d-fi` (3,87:1) ; **avatar** : blanc sur `#E8A33A` (2,15:1) |
| Corrections proposées, calculées | `--d-ln` clair → `#005FD0` ; fin du dégradé de l'avatar → `#B0581A` |

Corrections proposées, **calculées par le même script** :

- Lien Discord clair `#005FD0` : --d-bg 5,91:1, --d-em 5,33:1, --d-fi 4,69:1 (seuil 4,5:1 : réussi)
- Fin du dégradé de l'avatar (initiales blanches) `#B0581A` : blanc 4,93:1 (seuil 4,5:1 : réussi)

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
| **Barre du haut** | `.top` (+ `.brand`, `.theme`, bouton compte `.btn.ghost`) | Collante en haut, fond `--sf`, filet dessous, 44 px de contrôles. Logotype à gauche (`.brand`, SVG + « Webhook *Messages* »), sélecteur de thème, compte. Sur les écrans secondaires : bouton « ‹ Retour » (`.btn.ghost`) + titre `h1` à la place du logotype. Ordinateur : ajoute « ＋ Nouveau message », « 📁 Mes messages », le nom du compte ; passe à la ligne si besoin (`flex-wrap`). | toutes |
| **Sélecteur de thème** | `.theme` (3 `label` de 44 × 44 + `input[type=radio]` invisible) ; version dans une page : `.seg` | ◐ Automatique, ☀ Clair, ☾ Sombre, dans un groupe `role="radiogroup"` ; l'actif a fond `--sf` et contour 2 px `--acc`. Le texte de chaque choix est dans un `.vh` (masqué à l'écran, lu par les lecteurs d'écran). `.seg` : même principe en pleine largeur, avec des libellés écrits (« Automatique / Clair / Sombre », ou « Comme le site / Discord clair / Discord sombre » pour l'aperçu). | toutes ; `.seg` : `apercu-mobile`, `bibliotheque-mobile`, `ordinateur` |
| **Onglets** | `.tabs` (conteneur, fond `--sf2`, rayon 16) + `a` (44 px) ; actif `[aria-current=page]` | Deux onglets « ✏️ Éditer » / « 👁 Aperçu » sur mobile ; quatre onglets de section « Messages / Suivis / Webhooks / Compte » ; deux onglets « Créer un compte / Se connecter ». Dans l'application : `role="tablist"`, l'état est conservé d'un onglet à l'autre. | `editeur`, `apercu`, `modification`, `bibliotheque`, `suivis`, `compte` |
| **Carte** | `.sec` (bloc de formulaire), `.item` (élément de liste), `.conf` (confirmation), `.dc` (aperçu Discord) | Fond `--sf`, filet `--line`, rayon 18, intérieur 14 px. Titre `h2` serif 18 px, avec un compteur `.cnt` à droite. | toutes |
| **Bouton principal** | `.btn.pri` (+ `.full`) | Fond `--acc`, texte `--onacc`, bordure 2 px `--pb`, ombre `0 4px 0 var(--ps)`. **Un seul par écran**. 54 px et 17 px dans la barre collante. | `editeur`, `apercu`, `envoi`, `modification`, `compte`, `installation`, `bibliotheque` |
| **Bouton secondaire** | `.btn` (+ `.full`, `.ghost` sans bordure ni fond) | Fond `--sf`, bordure 1,5 px `--bd`, texte `--ink`, 44 px, gras. Rangée d'actions : `.acts`, `.row`. | toutes |
| **Bouton dangereux** | `.btn.dng` | Secondaire dont le texte et la bordure sont `--bad`. Pour « Supprimer mon compte » : posé sur `--sf` dans un bloc `--bads`. | `editeur` (🗑), `bibliotheque` |
| **Bandeaux** | `.note` + `.ok` / `.er` / `.wa` / `.in` | Icône (✔ ✖ ⚠ ℹ) + texte, fond `--oks` / `--bads` / `--wars` / `--accs`, texte `--oki` / `--badi` / `--wari` / `--acci`. Variantes grandes : `.warn` (avertissement du compte, bordure `--wbd`), `.banner` (modification d'un message publié, bordure `--acc`). | toutes |
| **Puce** | `.chip` (+ `.tag` pour l'état d'une étape) | Pilule 12 px gras, fond `--accs`, texte `--acci` (`en ligne`, `dans un fil`). `.tag.ok` : fond `--oks`. | `editeur`, `suivis`, `installation` |
| **Carte repliable d'embed** | `details.card` > `summary` (+ `.dot`) > `.body` ; sous-zones `details.sub` | Résumé de 48 px : point de la couleur de l'embed, titre, flèche ▾ / ▸. Corps : actions (⧉ ↑ ↓ 🗑), titre, lien, description + barre d'outils, couleur, auteur, champs, miniature et image, pied de page et date. | `editeur`, `modification` |
| **Champ d'embed** | `.fld` (+ `.t`, `.v`, `.chip`) | Ligne-résumé : nom, valeur, puce « en ligne », et quatre boutons de 44 px (↑ ↓ ⧉ ✕). | `editeur`, `ordinateur` |
| **Barre d'outils du texte** | `.tb` (+ `.btn`, `.w` pour un bouton à libellé) | Boutons de 44 px (B, I, U, S, Spoiler, H, a, ≡, ❝, `</>`, Bloc de code, Lien) ; défile à l'horizontale sur mobile, passe à la ligne sur ordinateur. | `editeur`, `modification`, `ordinateur` |
| **Barre d'action collante** | `.bar` (+ `.cnt`) | Fixe en bas, largeur 480 max, fond `--sf`, filet dessus, marge de sécurité iOS (`env(safe-area-inset-bottom)`) ; compteurs au-dessus, bouton principal en dessous. Le contenu réserve 110 à 130 px en bas. | `editeur`, `apercu`, `envoi`, `modification` |
| **Pied de page légal** | `.foot` (+ `.ver`) | Quatre liens de 44 px (Mentions légales, Confidentialité, CGU, Contact), « Service non affilié à Discord · Réservé aux 15 ans et plus », numéro de version en 12 px. | toutes sauf `installation` |
| Option à choix unique | `.opt` (+ `.rd`) | Ligne de 60 px, point radio de 24 px, détail `small` ; cochée : contour et fond d'accent. | `editeur`, `suivis` |
| Interrupteur | `.sw` | Ligne de 64 px : texte + aide, piste 52 × 32. Éteint : `--bd` ; allumé : `--acc`. | `envoi` |
| Pastilles de couleur | `.sws` + `.c` (`.sel`) | 44 px rondes, coche blanche si choisie, plus le sélecteur natif « Autre ». | `editeur`, `modification` |
| Aperçu Discord | `.dc` (+ `.msg`, `.who`, `.em`, `.ea`, `.et`, `.ed`, `.fl`, `.fi`, `.ft`) | Reproduit la mise en page, avec les variables `--d-*`. | `apercu`, `suivis`, `ordinateur` |
| Jauges de limites | `.lim` (+ `.r`, `.t`) | Compteur et jauge de 8 px par limite. | `apercu`, `ordinateur` (`.lm`) |
| Fichier joint | `.file` | Ligne avec nom, taille, bouton ✕ (ou 🔒 en lecture seule). | `editeur`, `modification` |
| Étapes d'installation | `.steps`, `.st`, `.bl`, `.ck`, `.bd` | Pastilles numérotées reliées ; contrôles listés en vert / orange. | `installation` |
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
- **Largeurs de contrôle** : 320, 360, 390 (téléphones), 768 et 820 (tablettes portrait), 1 024 (tablette paysage, petit portable), 1 280 (ordinateur). Aucun défilement horizontal de la page à 320 px (contrôlé : `scrollWidth` = largeur de fenêtre dans les neuf maquettes). La barre d'outils du texte est la seule zone qui défile à l'horizontale.
- **Écart connu** : `ordinateur.html` bascule aujourd'hui à **860 px** et non à 768 px : à corriger (§7.1, ligne « Tablette »).

---

## 7. État des lieux

*Légende : **Présent** = la maquette le montre ; **Manquant** = aucune maquette ne le montre ; **À corriger** = montré, mais incomplet, faux ou en désaccord avec le cahier des charges ou la charte. Chaque ligne cite le fichier de `docs/maquettes/` et la raison.*

### 7.1 Exigences d'interface du cahier des charges

| Exigence (cahier des charges) | État | Maquette | Raison et correction attendue |
|---|---|---|---|
| **Mobile — onglets « Éditer » et « Aperçu »** (§3) | Présent | `editeur-mobile.html`, `apercu-mobile.html` (`nav.tabs`, `aria-current`) | Dans les maquettes, ce sont deux pages reliées par des liens ; dans l'application, un vrai `role="tablist"` qui garde la saisie. |
| Onglet « Aperçu » d'un **message suivi** | **À corriger** | `modification-mobile.html` | Son onglet « 👁 Aperçu » mène à `apercu-mobile.html`, qui montre un autre message (« Soirée jeux ») et une barre « **Vérifier et envoyer ›** » : c'est un bouton d'envoi, interdit sur un message suivi (§3, critère 20). Il faut un aperçu du « Règlement » avec la barre « Enregistrer la modification ». |
| **Bouton d'action principal toujours accessible** — Envoyer (§3) | Présent | `editeur-mobile.html`, `apercu-mobile.html` (`.bar` collante « Vérifier et envoyer ›»), puis `envoi-mobile.html` (`.bar` « Envoyer sur « Annonces » ›») | Deux temps : on vérifie le récapitulatif, puis on envoie. Le contenu réserve la place de la barre (`padding-bottom` 110 à 130 px). |
| Bouton d'action principal — **Enregistrer la modification** (§3) | Présent | `modification-mobile.html` (`.bar`) | Barre collante avec les compteurs et le bouton, comme l'éditeur. |
| **Webhook : choix de la destination**, lien collé, nom et avatar (§3) | **À corriger** | `editeur-mobile.html` (« 1. Où envoyer ? »), `ordinateur.html` | Sur mobile, l'option « Coller un lien à la main » n'affiche **aucun champ** pour le lien ; le seul champ de lien est sur `ordinateur.html`. Manque aussi l'état **sans compte** (pas de liste, juste le champ). Le nom et l'avatar récupérés s'affichent bien (« Lien valide… »). |
| **Lien de webhook invalide** : format vérifié avant l'envoi, erreur claire (§3, critère 5) | **Manquant** | — | Seule l'erreur « Ce webhook n'existe plus » existe, et **après** l'envoi (`envoi-mobile.html`). Il manque l'état de l'éditeur quand le format du lien est faux (champ en erreur + bandeau `.er`, avec le bouton d'envoi indisponible). |
| **Barre d'outils du texte** (§3) | **À corriger** | `editeur-mobile.html` (`.tb` : B, I, U, S, Spoiler, H, a, ≡, ❝, `</>`, Bloc de code, Lien) | Douze boutons, mais : pas de choix du **langage** du bloc de code (« avec langage » dans le cahier) ; un seul bouton « H » et un seul « ≡ » (niveaux de titre, liste à puces ou numérotée ?) ; `modification-mobile.html` omet « Petit texte » et « Bloc de code » ; `ordinateur.html` omet « Petit texte » et « Bloc de code » ; la barre défile à l'horizontale **sans indice visuel** de débordement (dégradé ou bouton ›). |
| **Embeds repliables et toutes leurs sections** (§3) | Présent | `editeur-mobile.html` (`details.card` : Embed 1 ouvert, Embed 2 replié ; titre, lien, description + barre d'outils, couleur, auteur nom/lien/icône, champs, miniature et image, pied de page et date ; « ＋ Ajouter un embed (2 / 10) » ; compteur 301 / 6 000) | Toutes les sections du cahier y sont. Réserves : `modification-mobile.html` ne détaille que titre, description et couleur (le reste tient en une phrase sous « Auteur, champs, image, pied de page ») ; `ordinateur.html` montre un embed **non repliable** (`div.coll`, sans `summary`) et partiel. |
| **Couleur de l'embed** : prédéfinies + sélecteur natif (§3) | **À corriger** | `editeur-mobile.html` (`.sws` : 7 pastilles + `input[type=color]`) | Sept pastilles et le sélecteur natif sont là, mais la pastille cochée (`#C2561A`) ne correspond ni au point de l'embed ni à l'aperçu (`#E8833A`) ni au sélecteur « Autre » : une seule couleur à reprendre. |
| **Champs d'embed, réordonnables par ↑↓** (§3) | **À corriger** | `editeur-mobile.html`, `ordinateur.html` (`.fld` : ↑ ↓ ⧉ ✕, puce « en ligne ») ; compteur « Champs (3 / 25) » | Les boutons ↑↓ sont là, mais **aucune maquette ne montre le formulaire d'un champ** : nom, valeur et case « en ligne » ne sont pas modifiables, la ligne n'est qu'un résumé. `ordinateur.html` n'a pas le bouton Dupliquer. |
| **Ajouter, dupliquer, supprimer, déplacer** — embeds (§3) | **À corriger** | `editeur-mobile.html` (« ＋ Ajouter un embed », « ⧉ Copier », ↑, ↓, 🗑) | Les quatre actions existent, mais le libellé doit être **« Dupliquer »** (pas « Copier »). Aucune **confirmation ni « Annuler »** après une suppression ; `modification-mobile.html` ne propose que ↑↓ et « Ajouter », ni dupliquer ni supprimer un embed. |
| **Ajouter, dupliquer, supprimer, déplacer** — champs (§3) | Présent | `editeur-mobile.html` (« ＋ Ajouter un champ », ⧉, ✕, ↑, ↓) | Réserve : ✕ à 4 px de ⧉ (voir §7.2) ; ↑ du premier et ↓ du dernier non grisés. |
| **Fichiers depuis l'appareil** : jusqu'à 10, ~10 Mo, jamais stockés (§3) | Présent | `editeur-mobile.html` (« 4. Fichiers » : liste, ✕, « ＋ Ajouter une photo ou un fichier », compteur « 1 / 10 · 2,4 Mo / 10 Mo », note « directement vers Discord »), `envoi-mobile.html` | Le message d'erreur « Fichier trop lourd » n'apparaît que dans `envoi-mobile` (rubrique « Après l'envoi ») : il doit aussi s'afficher **dès l'ajout**, dans l'éditeur. |
| **Mentions** : rôle, membre, salon, avec explication (§3) | **À corriger** | `editeur-mobile.html` (« Assistants » : type, identifiant numérique, « Insérer la mention ») ; `ordinateur.html` (bouton « @ Mention ») | Le lien « Comment trouver l'identifiant ? » (`href="#"`) n'a **ni écran d'aide ni illustration** (alors que l'aide des messages suivis est illustrée), et il ne fait que 15 px de haut (§7.2). |
| **Protection des notifications cochée par défaut** (§3, critère 6) | Présent | `envoi-mobile.html` (interrupteur `.sw`, 1ʳᵉ option, coché), rappel « **activée** » dans `editeur-mobile.html` § 5 | Absente de `ordinateur.html`, qui n'a aucune option d'envoi (voir « Ordinateur » plus bas). |
| **Dates dynamiques** (§3) | **À corriger** | `editeur-mobile.html` (`datetime-local` natif + « Insérer la date »), `ordinateur.html` (bouton « 🕒 Date ») | Le cahier promet deux rendus (« dans 3 jours » et « 12 décembre 20 h ») : **aucun choix de format** n'est maquetté, seulement une phrase d'aide. |
| **Options d'envoi** : silencieux, masquer l'aperçu des liens, fil, post de forum (§3) | **À corriger** | `envoi-mobile.html` (5 interrupteurs) | Les cinq options sont là. Manquent les **champs qui s'ouvrent** avec « Publier dans un fil » (identifiant du fil) et « Créer un post de forum » (titre) : un simple texte d'aide les annonce. |
| **Compteurs de limites en direct** (§3, critère 4) | Présent | `editeur-mobile.html` (`.cnt` dans les titres, barre collante), `apercu-mobile.html` (`.lim`, jauges), `envoi-mobile.html` (`.sum`), `ordinateur.html` (état dépassé) | Texte 2 000, embeds 6 000, description 4 096, champs 25, fichiers 10. |
| **Bouton Envoyer grisé avec explication** quand une limite est dépassée (§3, critère 4) | **Manquant** (sur mobile) | État montré **seulement** sur `ordinateur.html` (compteur `.over` en rouge, bandeau `role="alert"` « Texte trop long de 143 caractères… », `button[disabled]`, « Le bouton se réactive dès que… ») | Aucune maquette mobile ne montre la **barre collante en état dépassé** (bouton grisé, compteur rouge, explication). La règle `.btn[disabled]` n'existe que dans `ordinateur.html`. |
| **Bouton d'aperçu qui bascule clair / sombre seul** (§3, critère 3) | Présent | `apercu-mobile.html`, `ordinateur.html` (`.seg` : « Comme le site / Discord clair / Discord sombre », 3 × 44 px) | Un sélecteur à trois positions plutôt qu'un bouton unique : il change `--d-*` sans toucher au site. |
| **Aperçu fidèle, clair et sombre**, sans logo ni police Discord (§3) | **À corriger** | `apercu-mobile.html`, `suivis-mobile.html`, `ordinateur.html` | Aucun logo, aucune police Discord (police du site). Mais **Discord clair échoue en contraste** (lien d'embed 4,39:1, nom de fichier 3,87:1, §3.2) : correction `--d-ln` → `#005FD0`. |
| **Mention « aperçu indicatif »** (§3) | **À corriger** | `apercu-mobile.html` (« Aperçu indicatif : le rendu réel peut légèrement varier. ») | Présente sur mobile. Sur `ordinateur.html`, seul le mot « indicatif » suit le titre « Aperçu en direct ». Sur `suivis-mobile.html`, l'aperçu de vérification (`.dc`) n'a **aucune** mention. Écrire « Aperçu indicatif » partout. |
| **Brouillon sauvegardé automatiquement** (§3, critère 7) | **Manquant** | — | Aucune maquette ne mentionne le brouillon : ni témoin « Brouillon enregistré sur cet appareil », ni reprise à la réouverture. |
| **Bouton « Nouveau message »** (§3) | **À corriger** | `ordinateur.html` (« ＋ Nouveau message »), `bibliotheque-mobile.html` (« ＋ Nouveau ») | **Manquant dans l'éditeur mobile** (`editeur-mobile.html`), alors que c'est là qu'on repart de zéro. Aucune confirmation « effacer le brouillon ? » n'est montrée, et le libellé diffère (« Nouveau » / « Nouveau message »). |
| **Thèmes** : sélecteur Automatique / Clair / Sombre toujours accessible, mémorisé dans le compte (§3, critères 8 et 9) | Présent | Les neuf maquettes (`.theme`, ◐ ☀ ☾, 44 px) ; `bibliotheque-mobile.html` (`.seg` « Thème du site » dans le compte) | Les deux thèmes existent partout. L'absence de flash est une affaire de code (`theme-init.js`). |
| **Compte — création**, identifiant + mot de passe (10 caractères) (§3) | Présent | `compte-mobile.html` | Identifiant, mot de passe avec « Afficher », confirmation, case « 15 ans ou plus », « Continuer sans compte ». |
| **Compte — avertissement « pas de récupération du mot de passe »** (§3) | Présent | `compte-mobile.html` (`.warn` : « Mot de passe oublié = compte perdu ») | Bloc orange bordé, visible avant le formulaire. |
| **Compte — connexion** (§3, critère 15) | **Manquant** | — | L'onglet « Se connecter » de `compte-mobile.html` est un lien mort (`href="#"`). Aucun écran de connexion, ni message de blocage après 5 essais. |
| **Compte — suppression** : efface tout, les messages Discord restent (§3, critère 16) | **À corriger** | `bibliotheque-mobile.html` (« Zone sensible » : « Supprimer mon compte », rappel que les messages Discord restent) | Le prévenu est là. Il manque l'**écran de confirmation** (saisie du mot de passe ou de l'identifiant) et l'écran de fin. |
| **Compte — export des données** (§3, critère 16) | Présent | `bibliotheque-mobile.html` (« Exporter mes données ⇩ ») | Aussi « Changer mon mot de passe » et « Se déconnecter » ; **l'écran de changement de mot de passe n'existe pas** (lien mort). |
| **Webhooks enregistrés, liens tronqués « …a1b2 »** (§3, critère 13) | **À corriger** | `bibliotheque-mobile.html` (« Mes webhooks », `.lnk`, compteur 2 / 50, note 🔒), `editeur-mobile.html` et `envoi-mobile.html` (« …a1b2 ») | La troncature est partout respectée. Mais « ＋ Ajouter un webhook » n'a **pas de formulaire** (nom, lien collé, vérification) et « Renommer » / « Supprimer » n'ont ni écran ni confirmation. |
| **Messages enregistrés** : liste, ouvrir, dupliquer, renommer, supprimer, quotas (§3) | **À corriger** | `bibliotheque-mobile.html` (« Mes messages » 4 / 200, tri « du plus récent au plus ancien », avertissement sur les fichiers non enregistrés) | La liste et ses quatre actions sont là. **Manque l'action « Enregistrer le message »** (et son nom) dans l'éditeur : rien ne montre comment un message entre dans la liste. « Supprimer » (🗑) sans confirmation ni nom. |
| **Messages suivis — déclaration** : nom, webhook, lien du message, identifiant extrait, fil (§3, critère 17) | **À corriger** | `suivis-mobile.html` (« Suivre un nouveau message » ; compteur 3 / 100 ; « Identifiant du message détecté : …6615. Pas de fil. ») | Le champ s'appelle « Lien du message » alors que le cahier accepte **aussi l'identifiant seul** ; « Coller un lien à la main » n'ouvre pas de champ de webhook ; le cas **avec fil** n'est montré que par la puce « dans un fil » de la liste, pas dans la déclaration. |
| **Messages suivis — aide illustrée** (téléphone et ordinateur) (§3) | Présent | `suivis-mobile.html` (`details.how` : deux schémas SVG, `role="img"` avec texte, étapes 1 et 2) | Schémas simples mais lisibles ; ils portent un texte alternatif. |
| **Messages suivis — vérification** : aperçu du message trouvé (§3, critère 17) | **À corriger** | `suivis-mobile.html` (« Vérifier le message » → « Message trouvé. C'est bien celui-ci ? » + aperçu + « Non, changer / Oui, le suivre ») | Manquent l'**état de chargement** et la mention « Aperçu indicatif » sous l'aperçu. |
| **Messages suivis — erreurs claires** (§3, critère 19) | Présent | `suivis-mobile.html` (« pas envoyé par ce webhook », « introuvable ou supprimé », « ne ressemble pas à un lien »), `item.bad` de la liste, `modification-mobile.html` (« Modification impossible… ») | Trois erreurs de déclaration et une d'enregistrement. Non maquettés : Discord injoignable, quota de 100 atteint. |
| **Messages suivis — modification** : contenu rechargé, éditeur habituel (§3, critère 18) | **À corriger** | `modification-mobile.html` (bandeau « Vous modifiez un message déjà publié », « ↻ Recharger depuis Discord », texte, embeds, barre « Enregistrer la modification ») | L'écran existe. Réserves : son onglet Aperçu est faux (voir plus haut) ; barre d'outils incomplète ; sections d'embed vides. |
| **Messages suivis — confirmation avant d'écraser, avec le nom** (§3, §7 « aperçu avant/après ») | **À corriger** | `modification-mobile.html` (`.conf` : « Vous allez remplacer le contenu du message « Règlement »… », « Annuler / Oui, modifier ») | Le nom est rappelé. Mais le bloc est **posé dans la page** et non ouvert par « Enregistrer » (boîte de dialogue), et il n'y a **aucun aperçu avant/après**, que le cahier cite comme parade au risque d'écrasement. |
| **Messages suivis — nom et avatar en lecture seule** (§3) | Présent | `modification-mobile.html` (« Nom et avatar affichés 🔒 », `.lockrow`, « Lecture seule ») | Avec l'explication de Discord. |
| **Messages suivis — pièces jointes conservées** (§3, critère 18) | Présent | `modification-mobile.html` (« Pièces jointes 🔒 », `reglement.pdf`, « conservée telle quelle ») | Ajout et retrait annoncés comme impossibles pour l'instant (V2). |
| **Messages suivis — aucun « Renvoyer », « Dupliquer vers un envoi », « Supprimer »** (§3, critère 20) | **À corriger** | `suivis-mobile.html` (Modifier / Renommer / Retirer), `bibliotheque-mobile.html` (Modifier / Voir), `modification-mobile.html` (note 🔒 « ni Renvoyer, ni Supprimer ») | Les trois écrans respectent l'interdit. **Une brèche** : l'onglet Aperçu de `modification-mobile.html` mène à un écran qui propose « Vérifier et envoyer » (voir plus haut). |
| **Messages suivis — « Retirer » avec sa mention** (§3, critère 20) | Présent | `suivis-mobile.html` (« Retirer », « Retirer de la liste », « Retirer ne supprime rien sur Discord : le message reste en place. ») | Le texte est présent. Pas d'écran de confirmation du retrait (acceptable pour une action sans effet sur Discord). |
| **Tablette : éditeur et aperçu côte à côte** (§3, critère 2) | **À corriger** | `ordinateur.html` (`.cols`) | La bascule en une colonne est à **860 px** (`@media (max-width: 860px)`). Mesuré : à **768 px et 820 px** (iPad portrait), une **seule colonne** ; deux colonnes seulement à partir de 1 024 px. Le cahier veut côte à côte sur tablette : bascule à **768 px** (§6). Aucune capture dédiée 768-1 199 px. |
| **Ordinateur : éditeur et aperçu côte à côte** (§3, critère 2) | **À corriger** | `ordinateur.html` (deux colonnes de 578 px à 1 280 px, aperçu collant, `.app` 1 180 px) | La mise en page est là, mais la maquette est **partielle** : pas de choix de webhook dans la liste, pas d'options d'envoi (donc pas de protection des notifications), couleur / auteur / miniature / image / pied de page absents, fichiers réduits à un bouton, aucun accès aux messages suivis. À compléter par les mêmes composants que sur mobile. |
| **Pages légales** : mentions légales, confidentialité, CGU (§3) | **Manquant** | — | Les liens sont dans tous les pieds de page (`href="#"`), mais **aucune page de lecture** n'est maquettée : titre, sommaire, texte long, retour à l'éditeur. |
| **Pied de page** : liens légaux, « non affilié à Discord », « réservé aux 15 ans et plus » (§3, critère 26) | Présent | `editeur-mobile`, `apercu-mobile`, `envoi-mobile`, `compte-mobile`, `bibliotheque-mobile`, `suivis-mobile`, `modification-mobile`, `ordinateur` (`.foot`) | Quatre liens de 44 px sur chaque page. Absent de `installation.html`, qui est une page autonome (sans objet). Adresse de contact : lien « Contact », l'adresse vient de l'installation. |
| **Numéro de version affiché discrètement** (§3) | **À corriger** | tous les pieds de page (`.ver`, 12 px) | Il est partout, mais affiche une valeur inventée, « Version **1.0.0** » ; le site est en **0.1.0** (fichier `VERSION`). La valeur doit venir du fichier `VERSION`. |
| **`install.php`** : six étapes, PHP 8.2 ou plus (§3, `docs/architecture.md` §8.2) | **À corriger** | `installation.html` (étape 2 sur 6 : vérification de l'hébergement, base de données, test de connexion, bandeaux succès et erreur, étapes suivantes, rappel de suppression du fichier) | La maquette écrit « PHP 8.2 — Version suffisante (**8.1 ou plus** demandée) » : le texte doit dire **8.2 ou plus** (architecture §8.2, ligne 395). Les étapes 3 à 6 (tables, clé et configuration, pages légales, verrouillage) et l'écran « Ce site est déjà installé » (403) ne sont pas maquettés. |
| **Contrastes lisibles dans les deux thèmes** (§4, critère 10) | **À corriger** | toutes | Calculés au §3 : le site passe, **Discord clair échoue** (2 paires) et l'avatar aussi. |
| **Zones tactiles de 44 px, aucun glisser-déposer** (§3, critère 29) | **À corriger** | toutes | **Aucun glisser-déposer** nulle part (aucun `draggable`, réordonnancement par ↑↓). Mais **9 cibles sous 44 px** (§7.2), et les champs font 46 px au lieu de 48. |
| **Sélecteurs natifs pour la couleur et la date** (§3) | Présent | `editeur-mobile.html` (`input[type=color]`, `datetime-local` ×2) | Aussi `<select>` pour le type de mention. |
| **Polices et ressources hébergées chez nous, aucune ressource tierce** (§3, §4, critère 26) | Présent | les neuf maquettes | Aucun `<link>`, `<script>`, `@import`, `@font-face` ni `url()` : tout est en CSS et SVG intégrés, polices du système. |

### 7.2 Cibles tactiles de moins de 44 px (critère 29)

Mesure : 293 cibles à 360 px de large, zones repliables ouvertes. **284 font 44 px ou plus** de haut et de large ; **9 sont en dessous**. Il n'y en a **aucune** dans `envoi-mobile`, `modification-mobile` et `installation`.

| Fichier | Élément | Mesure | Verdict et correction |
|---|---|---|---|
| `editeur-mobile.html`, `apercu-mobile.html`, `compte-mobile.html`, `bibliotheque-mobile.html`, `suivis-mobile.html`, `ordinateur.html` | Lien du logotype `a.brand` (« Webhook Messages ») | **37,8 px de haut** à 360 et 320 px (le texte passe sur 2 lignes de 18,9 px) ; 34 px à 1 280 px sur `ordinateur` ; 42 px à 800 px. Largeur : 100 à 467 px. | **À corriger** : `min-height: 44px` sur `.brand` (6 fichiers, une seule règle). Les 3 autres maquettes à logotype n'en ont pas (`envoi` et `modification` ont un titre, `installation` un simple `span`). |
| `editeur-mobile.html` | Lien « Comment trouver l'identifiant ? » (`.hint a`, assistant Mention) | **15 px de haut**, 204 px de large (lien dans une phrase) | **À corriger** : c'est **l'aide** du champ, pas un détail. À mettre sur sa propre ligne en bouton de 44 px (voir §4.1). |
| `compte-mobile.html` | Liens « conditions d'utilisation » et « politique de confidentialité » (`.chk a`, dans la phrase de la case à cocher) | **18 px de haut**, 195 et 228 px de large (40,5 px à 320 px, à cause du retour à la ligne) | **À corriger** : deux lignes « Lire les conditions d'utilisation ›» et « Lire la politique de confidentialité ›» de 44 px sous la case, au lieu de liens dans la phrase. |

À surveiller, sans être en échec :
- **Contrôles dessinés plus petits que 44 px, dans une cible plus grande** : interrupteur `.sw input` 52 × 32 dans une ligne de 306 × 79 px (`envoi-mobile`) ; case `.chk input` 28 × 28 dans une étiquette de 306 × 67,5 px (`compte-mobile`) ; radio `.opt .rd` 24 × 24 dans une ligne de 60 px. **Valables à condition que le `<label>` enveloppe le contrôle**, comme dans les maquettes.
- Lien « CGU » du pied de page : **45 × 44 px** (mesuré avec DejaVu, plus large qu'une police de téléphone) : ajouter `min-width: 44px` à `.foot a` pour ne jamais passer dessous.
- Boutons ↑ ↓ ⧉ ✕ des champs (`.fld`) : 44 × 44 px, mais **4 px seulement** entre eux, dont ✕ (supprimer, sans confirmation) à côté de ⧉. La règle du §4.1 demande 8 px autour d'un bouton dangereux : **à corriger** (`editeur-mobile`, `ordinateur`).
- Pastilles de couleur : 44 × 44 px, écart de 4 px entre elles : conforme.

**Champs de moins de 48 px** (règle du §4.1 ; ils respectent les 44 px) : tous les champs à une ligne de `editeur-mobile.html` (12 champs : nom affiché, avatar, identifiant de mention, type de mention, titre, liens, auteur, miniature, image, pied de page), `modification-mobile.html` (titre de l'embed) et `ordinateur.html` (lien du webhook, nom affiché, titre) mesurent **46 px**. `compte-mobile`, `suivis-mobile` et `installation` sont déjà à 48 px. **À corriger** : passer `min-height` de 44 à 48 px dans les trois fichiers (les zones de texte sont déjà plus hautes).

### 7.3 Autres écarts relevés dans les maquettes

| Fichier | Constat | Correction |
|---|---|---|
| tous | `--wbd` (contour d'avertissement) n'est déclarée que dans `compte-mobile` et `installation` ; `--d-fi` manque dans `suivis-mobile`. | Déclarer les mêmes variables partout (les valeurs sont celles du §2). |
| `modification-mobile.html` | Le focus est écrit `:focus-visible, label:has(input:checked):focus-within` : l'anneau n'apparaît que sur l'étiquette **cochée**. | Reprendre `:focus-visible, label:has(input:focus-visible)` comme les autres fichiers. |
| `editeur-mobile.html`, `apercu-mobile.html` | La pastille d'embed cochée (`#C2561A`), le point de l'embed et la barre de l'aperçu (`#E8833A`), et la valeur du sélecteur natif « Autre » (`#E8833A`) ne sont **pas la même couleur**. | Une seule couleur d'embed, reprise partout. |
| `editeur-mobile.html` | Le bouton d'embed s'appelle « ⧉ Copier », alors que le même symbole s'appelle « Dupliquer » (`aria-label`) sur les champs et que le cahier dit « dupliquer ». | « Dupliquer » partout. |
| `editeur-mobile.html` | Le sélecteur de webhook propose « Coller un lien à la main » sans afficher le champ du lien (le champ n'existe que dans `ordinateur.html`). | Montrer le champ et l'état « lien invalide » (§7.1). |
| `ordinateur.html` | `.btn[disabled]` n'est défini que dans ce fichier. | Le déplacer dans la charte du code (bouton indisponible, §4.3). |
| tous | Le numéro de version affiche « Version 1.0.0 » ; le site est en **0.1.0** (fichier `VERSION`). | Lire la valeur du fichier `VERSION` dans le code ; ne pas figer de numéro dans l'interface. |
| `installation.html` | `.next { opacity: .85 }` sur les étapes à venir. | Contraste mesuré à 4,77:1 (clair) et 5,97:1 (sombre) : accepté, voir §3.4. |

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
