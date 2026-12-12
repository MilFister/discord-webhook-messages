# Fidélité de l'aperçu — règles de rendu des embeds et messages de référence

*Version 1.0 — 12 décembre 2026. Rédigée par le designer de l'équipe pour le lot 4 (« Lot 3 — Embeds complets et aperçu fidèle », v0.3). Sources : cahier des charges v1.3 (§3 « Embeds » et « Aperçu en direct », §6 critère 3, §7 risque « Aperçu pas toujours fidèle »), charte `docs/maquettes/charte.md` (§2.2, §2.3, §3.2, §4.1, §5), maquettes validées `editeur-mobile.html`, `apercu-mobile.html` et `ordinateur.html`, limites de `frontend/src/discord/limits.js`.*

**À quoi sert ce document.** Il dit **comment Discord dessine un embed**, pour que les développeurs de l'aperçu (composants Vue) et leurs tests suivent les mêmes règles. Il donne aussi le sens des **10 messages de référence** (`frontend/tests/fixtures/messages-reference.js`) sur lesquels l'aperçu doit être « validé » (critère 3), en sombre et en clair.

**Comment lire les certitudes.** L'atelier n'a **aucun accès à Discord** : les règles ci-dessous viennent des relevés du client web de Discord faits au cadrage, de la documentation des webhooks et des maquettes validées. Une règle sûre est écrite sans marque. Une règle **non confirmée** porte la marque **⚠ à vérifier sur Discord** : elle est appliquée dans l'aperçu (choix le plus probable), mais il faut la comparer avec un vrai salon avant de la déclarer « fidèle » (liste de synthèse au §12). Le cahier des charges tolère « de petites différences de police » et impose la mention « Aperçu indicatif » : une marque ⚠ n'est donc pas bloquante, mais elle doit être contrôlée à la recette.

**Hors du périmètre de cet aperçu** : la police et les logos de Discord (la charte impose une police libre, celle du site, et aucun logo), les vidéos et les « embeds enrichis » que Discord fabrique lui-même à partir d'un lien, les emojis personnalisés `<:nom:id>`, l'icône du pied de page (`footer.icon_url`, l'éditeur ne la propose pas).

---

## 1. Les deux palettes de l'aperçu

L'aperçu a sa propre palette `--d-*` (charte §2.2), indépendante de celle du site : « Comme le site », « Discord clair » ou « Discord sombre ». Les valeurs sont dans `frontend/src/styles/variables.css` ; **aucune couleur n'est écrite ailleurs**, sauf la couleur de l'embed lui-même (§3).

| Élément de la carte | Variable | Discord sombre | Discord clair |
|---|---|---|---|
| Fond du message | `--d-bg` | `#313338` | `#FFFFFF` |
| **Fond de la carte d'embed** | `--d-em` | `#2B2D31` | `#F2F3F5` |
| Texte (description, valeur de champ) | `--d-tx` | `#DBDEE1` | `#313338` |
| Nom d'auteur, nom de champ, titre sans lien | `--d-nm` | `#FFFFFF` | `#060607` |
| Titre à lien, liens, mentions | `--d-ln` | `#4FB4F5` | `#005FD0` |
| Pied de page, petit texte, barre des citations | `--d-mu` | `#B5BAC1` | `#4E5058` |
| **Barre de gauche sans couleur choisie** | `--d-fi` | `#1E1F22` | `#E3E5E8` |
| Code en ligne, mention, fichier | `--d-fi` | `#1E1F22` | `#E3E5E8` |

Les contrastes de toutes ces paires sont calculés dans la charte (§3.2) : tous passent en sombre et en clair.

---

## 2. La carte d'embed

| Règle | Valeur | Certitude |
|---|---|---|
| Largeur maximale de la carte, barre comprise | **520 px**. La carte **épouse son contenu** : un embed à description courte est plus étroit que 520 px, un embed à texte long atteint 520 px. Sur téléphone, elle ne dépasse jamais la colonne du message. | **⚠** (les 520 px sont sûrs ; l'ajustement au contenu est relevé sur le client web) |
| Largeur avec une grande image | **432 px** = 4 (barre) + 12 (marge gauche) + 400 (image) + 16 (marge droite). C'est la largeur de la carte de la maquette `apercu-mobile.html` (elle porte une image de 400 px). | sûr |
| Barre de couleur à gauche | **4 px** de large, sur toute la hauteur, couleur de l'embed | sûr |
| Couleur de la barre **sans couleur choisie** | gris neutre : `--d-fi` (sombre `#1E1F22`, clair `#E3E5E8`), donc **plus sombre que la carte en sombre** et plus foncé qu'elle en clair | **⚠** (valeur de la couleur) |
| Fond | `--d-em` (sombre `#2B2D31`, clair `#F2F3F5`) | sûr |
| Marges intérieures | **haut 8 px, droite 16 px, bas 16 px, gauche 12 px** (après la barre de 4 px) | **⚠** (valeurs relevées sur le client web ; la maquette validée a 8 / 12 / 12 / 12 : écart de 4 px à droite et en bas, assumé pour suivre Discord) |
| Marge au-dessus de chaque bloc | **8 px** (auteur, titre, description, champs, pied) ; **16 px** au-dessus de la grande image | sûr |
| Coins | arrondis de **4 px** (`--r-xs`) | sûr |
| Marge au-dessus de la carte | **8 px** sous le texte du message | sûr |

**La couleur de l'embed.** Discord la reçoit comme un **entier** `0xRRGGBB` (`color: 12736026` pour `#C2561A`). L'aperçu la convertit en `#rrggbb` et la pose sur la carte avec `element.style.setProperty('--ec', '#c2561a')` (jamais d'attribut `style` en ligne : la CSP du site l'interdit). Les sept pastilles de l'éditeur ont chacune un `data-couleur` (voir `embeds.css`) qui pose la même variable.

- **Aucune couleur choisie** → pas de propriété `color` dans le JSON → pas de `--ec` → barre grise (`--d-fi`).
- La couleur **`0` (noir)** est traitée comme une couleur : barre noire, pas « sans couleur ». **⚠** (Discord peut l'afficher comme « sans couleur »).
- La barre est la **même** en sombre et en clair : c'est la couleur choisie, pas celle du site (charte §2.3).

---

## 3. Ordre des blocs

De haut en bas, dans la colonne de gauche de la carte (chaque bloc est facultatif ; un bloc absent **ne laisse aucun espace**) :

1. **Auteur** : icône ronde de 24 px (facultative), puis le nom ; le nom est un lien si l'auteur a une adresse. **L'auteur n'apparaît que si son nom est rempli** : une icône seule ne s'affiche pas et ne rend pas un embed affichable (Discord ne l'affiche jamais, et `construireEmbed` ne l'envoie pas). L'éditeur signale l'erreur près du champ.
2. **Titre** : un lien si l'embed a une adresse (couleur de lien), sinon texte de la couleur des noms.
3. **Description**.
4. **Champs** (grille, §6).
5. **Grande image** (sous les champs, sur toute la largeur de la carte).
6. **Pied** : texte, puis « • » et la date.

La **miniature** n'est pas dans cet ordre : elle est **à droite du haut de carte** (§5).

Dans une même carte, **auteur, titre, description et champs restent dans la colonne de gauche** quand il y a une miniature ; **l'image et le pied** reprennent toute la largeur, sous la miniature.

---

## 4. Textes : tailles et graisses

| Bloc | Taille / interligne | Graisse | Couleur |
|---|---|---|---|
| Titre | **16 px** / 22 px | gras | `--d-ln` (avec lien), `--d-nm` (sans lien) |
| Description | **14 px** / 18 px | normale | `--d-tx` |
| Nom de champ | **14 px** / 18 px | gras | `--d-nm` |
| Valeur de champ | **14 px** / 18 px | normale | `--d-tx` |
| Nom d'auteur | **14 px** / 18 px | gras | `--d-nm` |
| Pied et date | **12 px** / 16 px | moyenne (500) | `--d-mu` |

- Discord écrit « semi-gras » (600) pour les titres et les noms ; **l'aperçu écrit 700**, comme les maquettes validées : beaucoup de polices système n'ont pas de graisse 600. **⚠** (graisse exacte).
- Dans la description et la valeur d'un champ, le texte mis en forme garde ses propres tailles (titres `#`, `##`, `###` : 20, 18 et 16 px dans l'aperçu ; petit texte 13 px). **⚠** (tailles des titres Markdown **dans un embed**, qui est en 14 px).
- Le nom d'un champ et sa valeur : **2 px** entre les deux.
- **Jamais en dessous de 12 px** (charte §1) : c'est la taille du pied.
- Un mot trop long **est coupé** (`overflow-wrap: anywhere`) : il ne doit jamais faire déborder la carte ni l'écran.

---

## 5. Miniature et grande image

| | Miniature (`thumbnail`) | Grande image (`image`) |
|---|---|---|
| Où | **à droite du haut de carte**, alignée sur le haut de l'auteur ou du titre (8 px sous le bord de la carte) | **sous les champs**, à gauche, sur la largeur de la carte |
| Taille | **80 × 80 px au plus**, proportions gardées (pas de recadrage) | **400 × 300 px au plus**, proportions gardées |
| Coins | 4 px | 4 px |
| Écart avec le texte | **16 px** | 16 px au-dessus |
| Image plus petite que le maximum | affichée à sa taille | affichée à sa taille. **⚠** (Discord agrandit peut-être les petites images) |

- Avec une miniature, **tout le texte du haut de carte (auteur, titre, description, champs) reste dans la colonne de gauche**, même sous le bas de la miniature : il ne reprend pas toute la largeur. **⚠**
- Si l'image ne charge pas (adresse fausse, site hors service) : l'aperçu **cache l'image** sans casser la carte (comme l'avatar). Seules les adresses en **https** sont affichées (la CSP du site n'autorise pas `http:`) ; un lien `http://` est signalé à l'utilisateur dans l'éditeur, pas dessiné.
- Le navigateur de l'utilisateur appelle l'adresse de l'image : à ce titre, `referrerpolicy="no-referrer"` est posé et la politique de confidentialité le dit (cahier §4, « Cookies »).

---

## 6. Champs et grille

Un champ a un **nom**, une **valeur** et une case **« en ligne »** (`inline`). Discord dispose les champs sur une grille de **12 colonnes**, avec **8 px** d'écart entre les champs (en largeur comme en hauteur).

**Règle des rangées :**
1. Les champs « en ligne » **consécutifs** se rangent **côte à côte, 3 par rangée au plus**. Une rangée de 3 : chaque champ prend **4 colonnes** ; une rangée de 2 : **6 colonnes** chacun.
2. Un champ **non en ligne** prend **toute la largeur (12 colonnes)** et **coupe la rangée en cours** : les champs en ligne qui le suivent recommencent une nouvelle rangée.
3. **Avec une miniature**, les champs en ligne passent à **2 par rangée au plus**, parce que la colonne de gauche est plus étroite. **⚠** (cette règle vient du cadrage de ce lot ; le nombre exact de champs par rangée avec miniature est à confirmer sur Discord).
4. Un champ en ligne **seul dans sa rangée** (le dernier d'une suite, ou coincé entre deux champs non en ligne) prend **toute la largeur**. **⚠** (hypothèse : la même règle « 12 colonnes divisées par le nombre de champs de la rangée »).
5. 25 champs au plus par embed (`LIMITES.embedChamps`).

**Algorithme** (à mettre dans une fonction pure testable, par exemple `rangeesDeChamps(champs, avecMiniature)`) :

```
max ← 2 si avecMiniature, sinon 3
rangée ← []                                  // champs en ligne en attente
pour chaque champ, dans l'ordre :
  si champ.inline :
    rangée.ajouter(champ)
    si rangée.longueur = max : fermer()
  sinon :
    fermer()
    émettre [champ] en pleine largeur
fermer() à la fin
fermer() : si rangée non vide, émettre la rangée, puis la vider
```

Chaque rangée émise donne à ses champs la classe `.sp4` (3 champs), `.sp6` (2 champs) ou `.sp12` / `.f` (1 champ). Exemples (en ligne = `L`, non en ligne = `N`) :

| Champs | Sans miniature | Avec miniature |
|---|---|---|
| `L L` | 2 × 6 colonnes | 2 × 6 colonnes |
| `L L L` | 3 × 4 colonnes | 2 × 6, puis 1 × 12 |
| `L L N L` | 2 × 6, puis 12, puis 12 (le dernier `L` est seul) | idem |
| `L L L N L L` | 3 × 4, puis 12, puis 2 × 6 | 2 × 6, 12, 12, 2 × 6 |
| `L L L L L` | 3 × 4, puis 2 × 6 | 2 × 6, 2 × 6, puis 12 |
| `L L L L` | 3 × 4, puis 1 × 12 (**⚠** le quatrième est seul) | 2 × 6, 2 × 6 |
| `N N` | deux rangées pleines | idem |

Le nom du champ est en gras, la valeur dessous ; les retours à la ligne de la valeur sont gardés.

---

## 7. Pied et date

- **Texte du pied** : texte brut, 12 px, couleur `--d-mu`. Facultatif.
- **Date** (`timestamp`, ISO 8601) : affichée dans le **fuseau de l'utilisateur**, à droite du texte du pied. Facultative.
- **Séparateur** : un **« • »** (U+2022) entre le texte et la date, avec **4 px de chaque côté** (marge du `.sep`, pas d'espaces dans le texte). **Pas de séparateur** quand il n'y a que l'un des deux. Une date sans texte de pied s'affiche seule, sans « • » ni texte.
- **Une date seule ne fait pas un embed** : comme l'icône d'auteur seule (§ ordre des blocs), elle ne rend pas l'embed affichable. Un embed qui n'a que la date n'est pas dessiné dans l'aperçu, la validation le déclare vide (`embedEstVide`) et `construireEmbeds` le retire : `embedAffichable` et `embedEstVide` suivent la même règle. La date s'affiche dès qu'un autre contenu existe (texte du pied compris).
- **Format de la date**, par jour calendaire dans le fuseau de l'utilisateur, heures sur 24 h avec deux chiffres :

| Jour de la date | Affichage |
|---|---|
| le jour même | **Aujourd'hui à 20:00** |
| la veille | **Hier à 20:00** |
| tout autre jour passé | **18/12/2026 20:00** (jour/mois/année, puis l'heure) |
| un jour futur | **18/12/2026 20:00** (**⚠** peut-être « Demain à 20:00 » ; la date complète est le choix prudent) |

- On écrit « Aujourd’hui » avec l'apostrophe typographique **’**, comme l'en-tête du message dans les maquettes (« Aujourd’hui à 18:42 »).
- Le pied est en **bas de la carte**, sous la grande image, sur toute la largeur (sous la miniature si elle est plus longue que le texte).

---

## 8. Plusieurs embeds

- Jusqu'à **10 embeds** par message (`LIMITES.embeds`), et **6 000 caractères au total** (`LIMITES.embedsTotal`).
- Ils sont **empilés dans l'ordre du tableau `embeds`**, sous le texte du message, **8 px entre deux cartes** (la marge du haut de chaque carte). Chaque carte a **sa barre, sa couleur, sa largeur** : deux cartes d'une même pile peuvent avoir deux largeurs différentes. **⚠** (l'ajustement de chaque carte à son contenu).
- Un embed **sans couleur** au milieu de la pile garde la barre grise du §2.
- Les **fichiers joints** (v0.4) sont placés **après** les embeds, dans l'ordre où ils ont été ajoutés. **⚠ à vérifier sur Discord** : l'ordre (sur Discord, les pièces jointes s'affichent en général sous le texte, avant ou après les embeds selon le type) et la taille d'affichage.
  - **PNG, JPEG, GIF, WebP** : affichés comme une image, via une URL `blob:` locale ; largeur bornée à celle du message, hauteur à 300 px, `object-fit: contain`, jamais de défilement horizontal de 320 à 1 440 px. **⚠ à vérifier sur Discord** (taille d'affichage réelle).
  - **Tous les autres fichiers**, SVG compris (non affiché comme image, par prudence) : pastille `.fi` avec une icône, le nom (`.fn`) et la taille (`.fs`, en Ko ou en Mo). Le nom est du texte, jamais du HTML.
- Un embed qui n'a **aucun contenu visible** (aucun texte, aucune image) : l'aperçu n'invente pas de carte vide, et l'éditeur doit prévenir l'utilisateur. **⚠** (Discord refuse probablement un embed vide.)

---

## 9. Quelle mise en forme est reconnue, zone par zone

| Zone | Limite | Mise en forme reconnue | Détail |
|---|---|---|---|
| **Texte du message** (`content`) | 2 000 | **complète** | gras, italique, souligné, barré, spoiler, code, bloc de code avec langage, titres `#` `##` `###`, petit texte `-#`, listes (à puces, numérotées, imbriquées), citations `>` et `>>>`, liens masqués `[texte](https://…)`, lien brut |
| **Description** d'embed | 4 096 | **complète** | comme le texte du message |
| **Valeur de champ** | 1 024 | **complète** | comme le texte du message. **⚠** (titres `#` dans une valeur de champ) |
| **Titre** d'embed | 256 | **en ligne seulement** | gras, italique, souligné, barré, code. **Pas de titre `#`, de liste, de citation, de bloc de code.** Si l'embed a une adresse, **tout le titre est le lien** : un lien masqué écrit dans le titre n'est pas rendu (**⚠** comportement exact d'un lien masqué dans le titre) |
| **Nom de champ** | 256 | **en ligne seulement** | comme le titre, mais **sans lien masqué** : `[texte](https://…)` reste écrit tel quel |
| **Nom d'auteur** | 256 | **texte brut** | les `**` restent visibles ; le nom est un lien si l'auteur a une adresse |
| **Texte du pied** | 2 048 | **texte brut** | les `**` et les liens restent écrits tels quels |

- « **En ligne** » veut dire : au sein d'une ligne, sans bloc. Le spoiler `||…||` dans un titre ou un nom de champ est **⚠ à vérifier**.
- Le **contenu d'un bloc de code n'est jamais interprété** : `**pas de gras**` y reste écrit.
- **Sécurité** : tout est rendu par des nœuds de texte Vue (`h()`), jamais en HTML brut ; une adresse n'est cliquable que si elle commence par `http://` ou `https://` (`adresseHttp`). Cela vaut pour **chaque zone**, y compris le titre, l'auteur et le pied.
- **Mentions et dates dynamiques (v0.4).** Elles sont rendues **seulement** dans les zones à mise en forme complète : texte du message, description d'embed et valeur de champ. Titre, nom de champ, auteur et pied restent du texte brut ; le code en ligne et les blocs de code ne sont jamais interprétés ; une barre oblique inverse (`\<@…>`) empêche le rendu. Une balise mal formée (identifiant qui n'a pas 17 à 20 chiffres, style inconnu, date illisible) reste écrite telle quelle. Rendu en `<span>` (nœuds de texte Vue, jamais de HTML) :
  - `<@id>` et `<@!id>` → pastille `.mn` « @membre …1234 » ; `<@&id>` → « @rôle …1234 » ; `<#id>` → « #salon …1234 ». Le site n'a pas de bot et ne connaît donc pas les vrais noms : on montre les 4 derniers chiffres de l'identifiant.
  - `@everyone` et `@here` → pastille `.mn` avec le mot écrit. ⚠ à vérifier sur Discord : la règle exacte de détection (Discord les reconnaît aussi collés à un mot ou à une ponctuation ; l'aperçu exige un début de mot et une fin de mot).
  - `<t:N>` et `<t:N:S>` (S parmi `t T d D f F R`, `f` par défaut) → pastille `.dt`, en français et dans le fuseau de l'appareil (`Intl.DateTimeFormat('fr-FR')`) : `t` « 20:00 », `T` « 20:00:00 », `d` « 18/12/2026 », `D` « 18 décembre 2026 », `f` « 18 décembre 2026 à 20:00 », `F` « vendredi 18 décembre 2026 à 20:00 », `R` relatif (`Intl.RelativeTimeFormat('fr')`) « dans 7 jours » / « il y a 2 heures ». ⚠ à vérifier sur Discord : le texte exact de `T`, de `d` et du mot « à » (Discord suit la langue du client), et les seuils de `R` (secondes, minutes, heures, jours, puis mois et années moyens).
  - « Maintenant » est un paramètre (`maintenant`) pour pouvoir tester. L'aperçu ne se rafraîchit pas tout seul : un `R` se recalcule à chaque nouvelle saisie.
- **Aperçu des liens (v0.4).** La carte que Discord dessine sous un lien n'est **pas dessinée par le site** : elle est créée par Discord après l'envoi. L'aperçu ne montre donc jamais de carte de lien, que « Masquer l'aperçu des liens » soit coché ou non. L'option agit à l'envoi seulement (liens du texte entourés de chevrons, `<https://…>`) : l'aperçu, lui, montre le texte tel que saisi. De même, l'aperçu ne dessine ni le fil, ni le post de forum, ni l'envoi silencieux.
- Les **emojis personnalisés** restent du texte brut dans l'aperçu. Les emojis Unicode (😀, 👨‍👩‍👧‍👦, 🇫🇷) s'affichent tels quels, quelle que soit la zone.

---

## 10. Traduction en CSS : les classes des maquettes

Les noms de classe sont ceux des maquettes (`apercu-mobile.html`, `editeur-mobile.html`). Les styles sont dans `frontend/src/styles/apercu-discord.css` (aperçu) et `embeds.css` (éditeur).

```
.dc > .msg > .mb > … .tx (texte du message)
  └ .em                          carte ; --ec = couleur de la barre ; max 520 px, épouse son contenu
      ├ .top3                    haut de carte : colonne de gauche + miniature à droite
      │   ├ .th                  miniature (<img>, 80 × 80 au plus)
      │   ├ .ea                  auteur : img.ic (24 px, facultative) + nom (ou <a>)
      │   ├ .et  (+ .nl)         titre ; .nl = sans lien (couleur des noms) ; un <a> dedans si lien
      │   ├ .ed  > .tx           description (mise en forme complète)
      │   └ .fl                  champs : grille de 12 colonnes
      │       └ div (+ .sp4 | .sp6 | .sp12 ou .f) > b (nom) + valeur (.tx)
      ├ .im                      grande image (<img>, 400 × 300 au plus)
      └ .ft > [img.ic] + .ftx    pied : texte + .sep (« • ») + date
```

- `.ea`, `.et`, `.ed` et `.fl` sont **toujours dans** `.top3`, avant ou après `.th` (la miniature se place toujours en haut à droite et couvre aussi l'auteur). Sans miniature, la colonne est simplement la carte entière. `.im` et `.ft` sont des enfants directs de `.em`, après `.top3`.
- `.sp4` / `.sp6` / `.sp12` (ou `.f`) sont posées par la fonction de rangées du §6. Sans classe, un champ prend 6 colonnes (la maquette à 2 colonnes).
- Variables : seule `--ec` est posée par le composant (`style.setProperty`). Toutes les autres viennent de `variables.css`.
- **Aucune couleur écrite en dur** dans ces feuilles, sauf les sept pastilles de la charte §2.3 (`embeds.css`).

---

## 11. Les 10 messages de référence

Fichier : `frontend/tests/fixtures/messages-reference.js` (dossier non livré). Il exporte `MESSAGES_REFERENCE` (aussi export par défaut) : un tableau de **10** objets `{ id, titre, but, corps }`, où `corps` est **le JSON exact** envoyé au webhook : `content`, `embeds` et `allowed_mentions: { parse: [] }` (la protection des notifications, cochée par défaut). Il exporte aussi `CONTEXTE_REFERENCE` (fuseau et dates de « maintenant », §11.1). Un test unitaire (`tests/unit/messages-reference.test.js`) garde leur forme, les limites de Discord, l'absence de donnée sensible (aucun webhook, aucun jeton, aucune adresse e-mail ; images en https sur `placehold.co`, adresses sur `example.com` et `example.org`) et la couverture demandée par le cahier.

**Ce qu'on doit voir dans les deux thèmes.** Pour **chaque** message : le même contenu en Discord sombre et en Discord clair, seules les couleurs de la palette changent (§1) ; aucun défilement horizontal de 320 à 1 440 px ; aucun texte sous 12 px ; la mention « Aperçu indicatif » présente. Les lignes « Sombre » et « Clair » ci-dessous ne disent que ce qui est **propre** au message.

| # | `id` | Ce que le message vérifie | Sombre | Clair |
|---|---|---|---|---|
| 1 | `texte-mis-en-forme` | Texte seul : gras, italique, souligné, barré, leurs mélanges ; titres 1, 2, 3 ; petit texte `-#` ; étoile échappée `\*` ; paragraphe et ligne simple. Aucune carte d'embed. | Titres en blanc, petit texte en gris clair `#B5BAC1`. | Titres en presque noir, petit texte en gris `#4E5058`. |
| 2 | `listes-et-citation` | Liste à puces (`-` et `*`), sous-liste indentée, liste numérotée 1 à 3, citation d'une ligne, puis `>>>` jusqu'à la fin (donc en dernier). | Barre de la citation gris clair. | Barre de la citation gris foncé. |
| 3 | `code-et-spoiler` | Code en ligne (dont un avec un accent grave dedans), bloc sans langage, bloc `json`, bloc `js` (le `**` du bloc reste écrit), spoiler simple, spoiler avec gras dedans, spoiler sur toute la ligne. | Code sur fond `#1E1F22`, bloc sur `#2B2D31`. Spoiler masqué = bloc plein, texte illisible ; révélé au toucher. | Code sur `#E3E5E8`, bloc sur `#F2F3F5`. Même spoiler. |
| 4 | `lien-mentions-et-zones` | Lien masqué, lien masqué en gras, lien brut, mentions écrites (rendues en pastilles `.mn` depuis la v0.4 : « @membre …5678 », « @rôle …6789 », « #salon …7890 », `@everyone`, `@here`) ; puis **la mise en forme par zone** (§9) dans un embed violet : titre à mise en forme en ligne, description complète (lien masqué, code, titre, liste, citation, bloc de code, spoiler), valeur de champ complète, nom de champ en ligne **sans** lien masqué (écrit tel quel), nom d'auteur et pied **bruts** (les `**` visibles). | Liens en bleu clair `#4FB4F5`. | Liens en bleu `#005FD0`. |
| 5 | `embed-complet` | L'embed de la maquette : auteur avec lien et icône, titre à lien, description (gras, liste, citation, lien masqué), barre orange, 2 champs en ligne puis 1 non en ligne, miniature à droite, grande image 400 × 300 au plus, pied « Club Jeux » et date. | Carte `#2B2D31` sur `#313338`, titre bleu clair. | Carte `#F2F3F5` sur blanc, titre bleu `#005FD0`. |
| 6 | `champs-en-ligne` | Deux embeds. **A sans miniature** : `L L L` (3 × 4 colonnes), `N`, `L L` (2 × 6), `N`. **B avec miniature** : `L L L` donne 2 puis 1, `N`, `L L`. Le champ non en ligne coupe toujours la rangée. | Barres bleue et verte. | Barres bleue et verte, identiques. |
| 7 | `embeds-empiles` | Trois cartes empilées, **8 px** entre elles : orange, bleue, et **une sans couleur** dont la barre est grise (`--d-fi`). Titre à lien sur la troisième. | La barre grise (`#1E1F22`) est **plus sombre** que la carte (`#2B2D31`). | La barre grise (`#E3E5E8`) est **plus foncée** que la carte (`#F2F3F5`). |
| 8 | `embeds-minimaux` | Une carte à **description seule** (aucun espace au-dessus), une carte à **auteur seul** (icône et lien, aucun titre, barre rouge), une carte à **titre seul** sans lien (barre de la pastille « Gris », `#5A6070`). Pas de texte de message. | Titre sans lien en blanc. | Titre sans lien en presque noir. |
| 9 | `textes-longs-et-emojis` | Retour à la ligne et ligne vide ; longue ligne qui passe à la ligne ; mot de **100** caractères et adresse de **183** caractères **coupés** sans déborder (carte, colonne de 320 px, champ en ligne étroit) ; émojis simples, composés (famille, cuisinier·ère), drapeau, à variation, teint ; titre et pied longs. | Carte à barre jaune qui reste dans la colonne. | Idem. |
| 10 | `dix-embeds` | **10 cartes**, la limite de Discord : toutes affichées, dans l'ordre, sans défilement horizontal ; 7 couleurs qui se répètent ; la 8e **sans couleur** ; un auteur (1re), deux champs en ligne (4e), un pied et une date (10e). Total sous 6 000 caractères. | Pile de 10 cartes, 8 px entre elles. | Idem. |

### 11.1 Fixer la date pour que le rendu soit reproductible

Les messages 5 et 10 portent la date `2026-12-18T19:00:00.000Z` (20:00 à Paris en hiver). `CONTEXTE_REFERENCE` donne le fuseau (`Europe/Paris`) et trois valeurs de « maintenant » :

| « Maintenant » | Le pied doit afficher |
|---|---|
| `2026-12-18T12:00:00.000Z` (`aujourdhui`) | « Club Jeux • Aujourd’hui à 20:00 » |
| `2026-12-19T12:00:00.000Z` (`hier`) | « Club Jeux • Hier à 20:00 » |
| `2026-12-25T12:00:00.000Z` (`autreJour`) | « Club Jeux • 18/12/2026 20:00 » |

La fonction de mise en forme de la date doit donc recevoir **le moment présent en paramètre** (et le fuseau, ou le lire de `Intl`), pour être testée sans horloge réelle.

### 11.2 Comment s'en servir

- **Tests unitaires** : `import MESSAGES from '../fixtures/messages-reference.js'` ; pour chaque message, monter l'aperçu avec `corps.content` et `corps.embeds` et vérifier la structure (nombre de cartes, ordre des blocs, classes `.sp4`/`.sp6`/`.f`, `--ec`, absence de bloc vide). `MESSAGES.find(m => m.id === 'champs-en-ligne')` pour viser un message précis.
- **Contrôle visuel** : dans un navigateur, ouvrir `frontend/demo-styles.html` (les deux thèmes, la bascule « Discord clair / sombre »), puis comparer chaque message avec un vrai salon de test Discord. Cette comparaison est celle du **critère 3** ; les points ⚠ du §12 s'y règlent.
- **Aucun appel réseau** : les tests ne chargent pas les images. L'aperçu doit seulement mettre l'adresse dans `<img src>`.

---

## 11 bis. Comparer avec Discord

**Ce qui est validé automatiquement.** `frontend/tests/unit/apercu-reference.test.js` rend les 10 messages (état issu de `corpsVersEtat`) en thème clair puis sombre, avec le fuseau fixé à Europe/Paris et « maintenant » fixé (§11.1), et vérifie : nombre de cartes et ordre des blocs, nombre de colonnes de chaque rangée de champs (`sp4`, `sp6`, `f`), miniature à droite du haut de carte, grande image sous les champs, pied et date (« Aujourd’hui à », « Hier à », date complète), mise en forme par zone (§9), barre de couleur ou barre grise, liens et images sûrs, aucun HTML injecté ; il garde aussi un instantané du rendu de chaque message dans chaque thème (`tests/unit/__snapshots__/`). Si une règle de ce document change, mettre à jour le code **puis** les instantanés (`npx vitest run -u`) en relisant la différence.

**Ce qui ne l'est pas.** L'atelier n'a pas accès à Discord : seule une comparaison humaine, sur un vrai salon, peut déclarer l'aperçu « fidèle » (critère 3 du cahier). L'outil `tests/navigateur/apercu-reference.html` sert à cela. Il n'est **pas livré** (le dossier `tests/` ne part pas chez l'hébergeur).

**Mode d'emploi.**
1. Dans Discord, créer un salon de test et son webhook (Paramètres du salon › Intégrations › Webhooks).
2. `cd frontend && npm run navigateur`, puis ouvrir `http://localhost:5174/tests/navigateur/apercu-reference.html` (sur un téléphone du même réseau : lancer `npm run navigateur -- --host` et ouvrir l'adresse de l'ordinateur).
3. La page montre chaque message en **Discord clair** et en **Discord sombre**, avec les composants et les feuilles de style du site. Régler la largeur (320, 390, 768, 1 440 px) et le « moment présent » (§11.1) pour retrouver « Aujourd’hui » ou « Hier » comme dans les relevés.
4. Coller le lien du webhook de test dans la zone prévue, puis « Envoyer ce message vers le webhook de test » sous chaque message ; ouvrir le salon dans Discord (clair puis sombre, sur téléphone et ordinateur) et comparer avec l'aperçu, message par message, à l'aide des points ⚠ du §12.
5. Noter chaque écart, corriger ce document puis `apercu-discord.css`, et retirer la marque ⚠ réglée.

**Garde-fous de l'outil.** Le lien reste en mémoire de la page : il n'est écrit ni dans le stockage du navigateur, ni dans l'adresse, ni dans un fichier, et il n'est jamais affiché en entier (seuls les 4 derniers caractères du jeton). La page ne sait que **poster** (`POST ?wait=true`, mentions jamais notifiées) : aucune suppression, aucune modification. Sa CSP est stricte (pas de script ni de style en ligne ; images en https ; envois vers Discord seulement). N'utiliser qu'un webhook de test, jamais celui d'un vrai serveur.

**Contrôle visuel de l'aperçu de 320 à 1 440 px : non fait.** Aucun navigateur n'est installé dans l'atelier ; ni le rendu réel, ni l'absence de défilement horizontal, ni les deux thèmes n'ont donc été regardés à l'écran. Seuls ont été vérifiés : la structure (tests Vitest), la compilation des modules de l'outil par le serveur de développement et la CSP de la page. Ce contrôle reste à faire avec l'outil ci-dessus, à 320, 390, 768 et 1 440 px, dans les deux thèmes.

---

## 12. Points à vérifier sur Discord (synthèse des ⚠)

À faire **une fois**, sur un salon de test, avec le message de référence indiqué. Corriger ensuite ce document, puis `apercu-discord.css`, et retirer la marque.

| Point | Message de référence | Valeur retenue dans l'aperçu |
|---|---|---|
| La carte épouse-t-elle son contenu (plus étroite pour un texte court) ? | 7, 8 | oui, 520 px au plus |
| Couleur de la barre sans couleur choisie | 7, 8, 10 | `--d-fi` |
| Marges intérieures de la carte | 5 | 8 / 16 / 16 / 12 px |
| Graisse des titres et noms (600 ou 700) | 5 | 700 |
| Tailles des titres `#` dans une description | 4 | 20 / 18 / 16 px |
| Les petites images sont-elles agrandies ? | 5 | non, taille d'origine |
| Texte du haut de carte toujours dans la colonne de gauche avec une miniature | 6 (B) | oui |
| Nombre de champs en ligne par rangée avec miniature | 6 (B) | 2 |
| Champ en ligne seul dans sa rangée (dernier d'une suite, entre deux non en ligne) | 6 (A), 10 | pleine largeur |
| Quatre champs en ligne sans miniature | (non couvert) | 3 puis 1 pleine largeur |
| Date future : « Demain à » ou date complète | (non couvert) | date complète |
| Couleur `0` (noir) : barre noire ou « sans couleur » | (non couvert) | barre noire |
| Lien masqué dans un titre ; spoiler dans un titre ou un nom de champ | 4 | non rendus |
| Titres `#` dans une valeur de champ | 4 | rendus |
| Ordre des fichiers joints et des embeds, taille d'affichage des images jointes | v0.4 | fichiers après les embeds ; image bornée à 300 px de haut — ⚠ à vérifier sur Discord |

**Rien de ce document n'est à afficher à l'utilisateur** : seules les règles s'appliquent. Il garde la mention « Aperçu indicatif : le rendu réel sur Discord peut légèrement varier » (cahier §3).
