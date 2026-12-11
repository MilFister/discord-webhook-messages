# Cahier des charges — Discord Webhook Messages

*Version 1.3 — 11 décembre 2026. Sources : idée de MilFister, reformulation validée, rapports `docs/cadrage/marche.md`, `conformite.md` et `technique.md`, réponses et messages de MilFister.*

**Ce qui change par rapport à la version 1.2**
- **Nouvelle fonction en V1 : les « messages suivis », en modification seule.** Un utilisateur connecté déclare un webhook et l'identifiant d'un message déjà publié. Il peut ensuite **modifier ce message**, et seulement le modifier : jamais le renvoyer, jamais le supprimer depuis cette fonction. C'est la demande de MilFister.
- Cette fonction remplace, en plus restreint, l'idée V2 « modifier ou supprimer un message déjà envoyé ».
- **Un nouveau lot** est créé pour elle (lot 6, version de test v0.6). Le lot légal et final devient le **lot 7**.
- **Suivi** : au 11 décembre, le dépôt ne contient que des documents, et **aucun code**. Le premier livrable attendu de la production reste le **lot 0**.
- Estimation : environ **+1,5 jour**.

Tout le reste de la version 1.2 est conservé.

---

## 1. Résumé du projet

Un **site web gratuit** pour composer visuellement de **beaux messages Discord**, embeds compris, **sans jamais écrire de JSON ni de code**, puis les envoyer sur un salon grâce à un **lien de webhook**.

Le site est pensé **d'abord pour le téléphone et la tablette**, puis pour l'ordinateur. Il propose un **thème clair et un thème sombre**.

Un **compte facultatif** (identifiant + mot de passe, sans e-mail) permet :
- d'enregistrer ses webhooks et ses messages pour les réutiliser ;
- de **tenir à jour des messages déjà publiés** (règlement, annonce épinglée, liste d'informations) en les **modifiant sur place**, sans jamais les renvoyer ni les supprimer.

Le site est livré **prêt à déposer** sur l'hébergement o2switch de MilFister. Une page **`install.php`** fait l'installation.

**Pendant la production**, MilFister reçoit des **versions intermédiaires à tester** au fil des lots.

**Ce qui nous distingue** de Discohook et message.style, les outils existants, gratuits et solides :
1. **Confort tactile** sur mobile et tablette, avant tout.
2. **Zéro JSON** et grande simplicité d'utilisation.
3. Un compte simple, **sans passer par Discord**.
4. Une **identité visuelle propre et soignée**.
5. Des **messages publiés faciles à tenir à jour**, en toute sécurité : on modifie, on ne supprime jamais par erreur.

On ne promet ni plus de fonctions avancées que les concurrents, ni comparaison de prix : ces points n'ont pas été vérifiés.

## 2. Public

- **En premier** : MilFister.
- **Ensuite, tout le monde** : site ouvert, gratuit. Il vise les personnes qui gèrent un serveur Discord (annonces, règles, événements) et veulent des messages soignés sans coder. Beaucoup le feront depuis leur téléphone.
- **Âge minimum : 15 ans**, indiqué dans les conditions d'utilisation.
- **Éditeur** : MilFister, en tant que particulier. Service non commercial.
- **Langue** : français.

## 3. Fonctionnalités

### V1 — ce qui sera fait

**Éditeur de message (sans compte)**
- **Texte du message** avec une barre d'outils : gras, italique, souligné, barré, spoiler, titres, petit texte, listes, citation, code, bloc de code avec langage, lien masqué.
  - *Choix retenu :* les boutons insèrent les symboles Discord, et l'aperçu affiche le résultat en direct. L'utilisateur n'a rien à écrire à la main.
  - Un vrai éditeur « type Word » est écarté : il coûterait 3 à 4 jours de plus, pour une conversion parfois imparfaite.
- **Identité du webhook** : nom et avatar personnalisés. Quand on colle un lien, le site affiche automatiquement le nom et l'avatar par défaut du webhook, ce qui confirme aussi que le lien est valide.
- **Embeds** : jusqu'à 10 par message, chacun sous forme de carte repliable. Chaque embed propose :
  - titre et lien ;
  - description, avec la même barre d'outils ;
  - couleur, avec le sélecteur du téléphone et des couleurs prédéfinies ;
  - auteur : nom, lien, icône ;
  - champs, en ligne ou non, réordonnables par boutons ↑↓ ;
  - miniature, image, pied de page, date.
- **Actions sur les embeds et les champs** : ajouter, dupliquer, supprimer, déplacer.
- **Fichiers depuis l'appareil** (photos, documents) : jusqu'à 10 fichiers par message, dans la limite de Discord (environ 10 Mo au total). Ils partent **directement vers Discord** et **ne sont jamais stockés chez nous**.
- **Assistants sans code** :
  - **Mentions** : aide pour mentionner un rôle, un membre ou un salon à partir de son identifiant, avec une explication pour le trouver.
  - **Protection des notifications** : case « empêcher @everyone et les mentions de notifier », **cochée par défaut**.
  - **Dates dynamiques** : un sélecteur de date crée l'affichage Discord (« dans 3 jours », « 12 décembre 20 h »).
  - **Options d'envoi** : envoi silencieux, masquer l'aperçu des liens, publier dans un fil, créer un post de forum.
- **Aperçu en direct**, fidèle au rendu Discord :
  - disponible en **version sombre et en version claire de Discord** ;
  - police libre, sans logo ni police propriétaire de Discord ;
  - accompagné de la mention « aperçu indicatif ».
- **Compteurs de limites Discord en direct** : 2 000 caractères pour le texte, 6 000 au total pour les embeds, etc. Le bouton **Envoyer reste grisé** tant qu'une limite est dépassée, avec une explication en français.
- **Envoi** vers le lien de webhook collé à la main. Le format du lien est vérifié avant l'envoi. Un message de réussite ou d'erreur clair s'affiche en français.
- **Brouillon sauvegardé automatiquement sur l'appareil** : rien n'est perdu si on ferme la page.
- **Bouton « Nouveau message »** pour repartir de zéro.

**Thèmes clair et sombre**
- **Par défaut**, le site suit le thème du navigateur ou du système, et change automatiquement si celui-ci change.
- Un sélecteur toujours accessible propose **Automatique / Clair / Sombre**.
- Le choix est mémorisé sur l'appareil. Pour un utilisateur connecté, il est aussi enregistré dans son compte et retrouvé sur ses autres appareils.
- **Pas de flash** de l'autre thème au chargement de la page.
- L'aperçu du message suit le thème du site par défaut. Un bouton permet de basculer l'aperçu seul, pour voir le rendu côté utilisateurs Discord clairs ou sombres.

**Design de l'interface**
- **Carte blanche au designer**, à la demande de MilFister : identité visuelle, couleurs, polices, formes, mise en page et détails sont libres.
- Le designer peut utiliser les outils et compétences de design dont il dispose.
- **Seules exigences**, parce qu'elles touchent à l'usage et non au style :
  - deux thèmes ;
  - confort tactile ;
  - contrastes lisibles ;
  - aperçu fidèle à Discord ;
  - polices et ressources hébergées chez nous.
- **Validation** : les maquettes (`docs/maquettes/`) sont présentées à MilFister. Il les ouvre sur son téléphone, dans les deux thèmes, et **donne son accord avant le développement de l'interface**. Elles sont complétées par un écran « Messages suivis ».

**Mobile, tablette, ordinateur**
- **Mobile** : deux onglets, « Éditer » et « Aperçu », et un bouton d'action principal toujours accessible (Envoyer, ou Enregistrer la modification).
- **Tablette et ordinateur** : éditeur et aperçu côte à côte.
- Zones tactiles d'au moins 44 px. Aucun glisser-déposer obligatoire. Sélecteurs natifs du téléphone pour la couleur et la date.

**Compte (facultatif)**
- Inscription avec **identifiant + mot de passe** (10 caractères minimum), sans e-mail.
- Avertissement clair à l'inscription : **aucune récupération possible en cas d'oubli du mot de passe**.
- Connexion, déconnexion, changement de mot de passe.
- **Suppression du compte** : efface immédiatement toutes les données du site. Les messages publiés sur Discord **restent en place**, et l'utilisateur en est prévenu.
- **Export de ses données**, pour respecter le droit d'accès prévu par le RGPD.

**Webhooks enregistrés (avec compte)**
- Liste nommée. Chaque lien est affiché tronqué (« …a1b2 ») et **chiffré en base**.
- Ajouter, renommer, supprimer.
- À l'envoi, on peut **choisir un webhook dans la liste** ou **coller un lien à la main**.

**Messages enregistrés (avec compte)**
- Liste nommée, triée par date de modification.
- Ouvrir, modifier, dupliquer, renommer, supprimer.
- Quotas : environ 50 webhooks et 200 messages par compte, 64 Ko maximum par message.
- **Les fichiers joints ne sont pas enregistrés** avec un message : il faut les rajouter au moment de l'envoi, et l'utilisateur en est prévenu.

**Messages suivis — modification seule (avec compte)** *(nouveau en 1.3)*
- **Principe** : l'utilisateur déclare un message **déjà publié** sur Discord pour pouvoir le **modifier sur place** plus tard. Usage typique : un règlement, une annonce épinglée, une liste d'horaires.
- **Déclarer un message suivi** :
  - un **nom** (par exemple « Règlement ») ;
  - un **webhook**, choisi dans la liste ou collé ;
  - l'**identifiant du message**, ou un **lien vers le message** copié depuis Discord, dont le site extrait automatiquement l'identifiant ;
  - si le message est dans un **fil ou un post de forum**, l'identifiant du fil, extrait lui aussi du lien.
  - Une **aide illustrée** explique comment copier le lien ou l'identifiant d'un message sur téléphone et sur ordinateur.
- **Vérification à la déclaration** : le site demande le message à Discord. S'il est trouvé, il affiche son aperçu pour confirmer que c'est le bon. Sinon, il affiche une erreur claire en français, par exemple : « ce message n'a pas été envoyé par ce webhook », ou « message introuvable ou supprimé ».
- **Modifier** :
  - le site **recharge le contenu actuel** du message depuis Discord (texte, embeds, nom affiché) dans l'éditeur visuel habituel ;
  - l'utilisateur modifie, l'aperçu se met à jour, puis il appuie sur **« Enregistrer la modification »** ;
  - le message est mis à jour **à la même place** sur Discord ;
  - les **pièces jointes déjà présentes sont conservées** telles quelles ;
  - le site demande une **confirmation** avant d'écraser le message, avec un rappel du nom du message suivi.
- **Interdits, par conception** :
  - sur un message suivi, **aucun bouton Renvoyer, Dupliquer vers un envoi ou Supprimer le message Discord** ;
  - le serveur et l'interface n'utilisent **jamais** l'envoi ni la suppression pour un message suivi.
- **Gérer la liste** : renommer un message suivi, ou **retirer de la liste**. Retirer ne touche pas au message sur Discord, ce qui est indiqué clairement.
- **Limites** :
  - Discord n'autorise un webhook à modifier **que les messages qu'il a lui-même envoyés**. Un message posté par une personne, un bot ou un autre webhook ne peut pas être suivi ;
  - le **nom et l'avatar** affichés d'un message déjà publié ne peuvent pas être changés par modification. L'éditeur les présente en lecture seule ;
  - quota : environ **100 messages suivis** par compte.
- **Repli technique** : si la vérification montre que le site ne peut pas recharger le contenu d'un message depuis le navigateur, la fonction reste disponible.
  - Le rechargement passe alors par notre serveur, comme le plan B de l'envoi.
  - À défaut, l'utilisateur part du dernier contenu enregistré sur le site, ou d'un éditeur vide, avec un avertissement.

**Pages légales et pied de page**
- Mentions légales, politique de confidentialité et CGU, toutes accessibles depuis chaque page.
- Mentions « Service non affilié à Discord » et « réservé aux 15 ans et plus ».
- Une **adresse de contact dédiée** pour les demandes RGPD et les signalements.
- Le **numéro de version** est affiché discrètement en bas de page, pour savoir quelle version on teste.

**Livraison et installation (`install.php`)**
- **Livrable** : une archive ZIP prête à déposer sur o2switch. Elle contient l'interface déjà compilée, l'API PHP et `install.php`. **MilFister n'a rien à compiler** ni à installer sur son ordinateur.
- **Ce que fait `install.php`**, en quelques écrans simples en français :
  1. **Vérifier l'hébergement** : version de PHP, extensions nécessaires (PDO MySQL, sodium), droits d'écriture, HTTPS. Chaque point s'affiche en vert ou en rouge, avec une explication.
  2. **Demander les accès à la base MySQL**, créée au préalable dans cPanel, et tester la connexion.
  3. **Créer les tables.**
  4. **Générer la clé de chiffrement** des webhooks et **écrire le fichier de configuration**, en dehors du dossier public quand c'est possible. Sinon, le fichier est protégé contre tout accès depuis le web.
  5. **Demander les informations des pages légales** : nom ou pseudonyme de l'éditeur, adresse de contact.
  6. **Se verrouiller** une fois l'installation terminée : la page refuse ensuite de se relancer, et demande de supprimer le fichier.
- **Mode d'emploi pas à pas** fourni avec la livraison :
  - créer la base dans cPanel ;
  - envoyer les fichiers ;
  - ouvrir `install.php` ;
  - supprimer ce fichier une fois l'installation terminée.
- **Mises à jour** : une nouvelle archive remplace les fichiers sans toucher à la configuration ni aux données. Si la base doit évoluer, la mise à jour est appliquée automatiquement de façon sûre. Cela permet d'installer les versions intermédiaires les unes après les autres sur le même site de test.

### V2 — ensuite
- **Messages suivis enrichis** :
  - ajouter ou retirer des pièces jointes lors d'une modification ;
  - garder un **historique des versions** d'un message suivi, avec la possibilité de revenir à une version précédente (toujours par modification).
- **Suivi automatique** : proposer d'ajouter aux messages suivis un message qu'on vient d'envoyer depuis le site.
- **Modèles prêts à l'emploi** : annonce, règlement, événement, bienvenue.
- **Sondages et boutons-liens**, si la documentation de Discord confirme que les webhooks peuvent les envoyer.
- **Historique** des messages envoyés, pour les comptes.
- **Import d'un message existant** à partir d'un export d'un autre outil, transformé en formulaire visuel.
- Dossiers ou étiquettes pour ranger les messages.
- **Mise en ligne automatique** sur o2switch depuis le dépôt de code (Git cPanel), si MilFister le souhaite.

### Plus tard (à étudier, non promis)
- **Envoi ou modification programmés ou récurrents** : demande une tâche planifiée côté serveur, et donc un relais par notre serveur.
- **Partage public** de messages ou de modèles : nécessite d'abord l'avis d'un juriste (DSA, modération).
- Vrai éditeur de texte visuel « type Word ».
- Interface en anglais.
- Toute monétisation (dons, premium) : nécessite d'abord l'avis d'un expert-comptable.

### Hors périmètre
- **Supprimer un message publié sur Discord** depuis le site, et **renvoyer un message suivi** : écartés volontairement, à la demande de MilFister.
- Modifier un message qui n'a pas été envoyé par le webhook déclaré : impossible côté Discord.
- Bot Discord, connexion « avec Discord », liste automatique des membres et des rôles (impossible sans bot).
- Boutons « à action » (impossibles sans bot).
- E-mail, récupération de mot de passe, connexion par réseaux sociaux.
- Application native : le site responsive suffit.
- Publicité et traceurs tiers.

## 4. Contraintes

### Hébergement
- **o2switch, hébergement mutualisé sous cPanel**.
- Pas de VPS, pas de Node.js en production, pas de service externe payant.
- **HTTPS** obligatoire, avec un certificat Let's Encrypt géré par cPanel.
- Le code serveur et la configuration (accès à la base, clé de chiffrement) sont **inaccessibles depuis le web** : ils sont placés en dehors de `public_html`, ou bloqués par une règle d'accès si ce n'est pas possible.
- **Installation par `install.php`**, sans ligne de commande. L'accès SSH n'est pas obligatoire pour MilFister.
- **MilFister fournit lui-même** :
  - la base MySQL, créée dans cPanel ;
  - le nom de domaine ou sous-domaine ;
  - l'envoi des fichiers, par le gestionnaire de fichiers de cPanel ou par FTP.
- **Conseillé** : un **sous-domaine de test** (par exemple `test.` + ton domaine) avec sa propre base, pour installer les versions intermédiaires sans toucher au site final.

### Techniques
- **Interface** : Vue 3, compilée en fichiers statiques. **Serveur** : petite API en PHP 8, sans framework. **Base** : MySQL/MariaDB.
- **Code source** : versionné dans le dépôt du projet, avec un commit au moins à chaque fin de lot. Un dépôt GitHub privé pourra s'y ajouter si MilFister le souhaite ; il n'est pas nécessaire pour tester.
- **Envoi** : le **navigateur envoie directement à Discord**. Notre serveur ne relaie rien, et les fichiers ne transitent pas par lui.
- **Plan B validé par MilFister** : si Discord refuse les envois depuis un navigateur, l'envoi passe par notre serveur PHP. Cela coûte environ une demi-journée et demande en plus :
  - des limites d'envoi par IP et par compte ;
  - de n'accepter que les adresses Discord officielles ;
  - de vérifier que les fichiers respectent la taille d'envoi autorisée par o2switch ;
  - de compléter la politique de confidentialité.
- **Messages suivis** :
  - lecture et modification du message par les fonctions officielles de Discord prévues pour les webhooks, selon le même principe que l'envoi (directement depuis le navigateur, ou par le plan B) ;
  - le lot 0 vérifie aussi, **dès le premier jour**, que la lecture et la modification d'un message fonctionnent depuis un navigateur ;
  - l'identifiant du message (et du fil, s'il y en a un) est contrôlé : uniquement des chiffres, de longueur plausible ;
  - le code ne contient **aucune fonction** d'envoi ni de suppression appliquée à un message suivi, ce qui est vérifié par la revue de code.
- **Thèmes** : détection de la préférence du système, sélecteur manuel, choix mémorisé, aucun flash au chargement. Les deux thèmes sont testés sur tous les écrans.
- **Sécurité** :
  - mots de passe protégés par hachage (Argon2id ou bcrypt) ;
  - liens de webhooks chiffrés (libsodium) et jamais écrits en clair dans les journaux, y compris ceux des messages suivis ;
  - au plus 5 tentatives de connexion par quart d'heure ;
  - limite d'inscriptions par IP, plus un champ piège invisible contre les robots ;
  - cookies de session protégés et jeton anti-falsification ;
  - requêtes SQL préparées ;
  - texte utilisateur, **et contenu rechargé depuis Discord**, toujours affiché comme du texte, jamais exécuté (protection contre le XSS) ;
  - politique de sécurité du navigateur (CSP) limitée à notre site et à Discord ;
  - `install.php` verrouillé après usage.
- **Limites Discord** regroupées dans un seul fichier, pour les mettre à jour facilement.
- **Aucune ressource tierce** chargée par le site : polices et scripts hébergés chez nous.
- **Accessibilité** : viser les bonnes pratiques WCAG 2.1 AA, **dans les deux thèmes** (contrastes, étiquettes, navigation au clavier, tailles tactiles). Ce n'est pas une obligation légale ici.
- **Navigateurs** : Safari iOS, Chrome Android, et les dernières versions de Chrome, Firefox, Safari et Edge sur ordinateur.

### Légales (France / UE)
*Ce qui suit n'est pas un avis juridique.*
- **Mentions légales** (LCEN). Éditeur : MilFister, particulier. Un particulier peut rester anonyme en ligne s'il a donné son identité à l'hébergeur. Il faut aussi indiquer le directeur de la publication, l'hébergeur o2switch et un contact. Ces informations sont saisies à l'installation.
- **RGPD** :
  - politique de confidentialité ;
  - minimisation : on ne garde que l'identifiant, le mot de passe haché, les webhooks, les messages, la préférence de thème et, pour les messages suivis, leur nom, le webhook associé et les identifiants Discord du message et du fil ;
  - **le contenu des messages suivis n'est pas stocké chez nous** : il est rechargé depuis Discord à chaque modification ;
  - suppression et export du compte ;
  - registre des traitements, tenu en interne ;
  - durées de conservation : **comptes inactifs supprimés après 24 mois**, **journaux techniques gardés 90 jours** ;
  - procédure en cas de fuite de données : prévenir la CNIL sous 72 h.
- **Cookies** : seuls le cookie de session et le stockage local (brouillon, préférence de thème) sont utilisés. Ils sont **mentionnés** dans la politique, mais **il n'y a pas de bandeau**, puisqu'aucun traceur tiers n'est utilisé. La politique précise aussi que les images affichées par URL dans l'aperçu révèlent l'IP de l'utilisateur au site qui les héberge.
- **CGU** :
  - usages interdits (spam, harcèlement, contenus illicites, contournement des règles de Discord) ;
  - l'utilisateur est responsable de ses contenus, de ses fichiers, de ses webhooks et **des modifications qu'il apporte aux messages publiés** ;
  - pas de garantie de disponibilité ;
  - un compte abusif peut être suspendu ;
  - âge minimum de 15 ans ;
  - mention « non affilié à Discord ».
- **DSA** : un point de contact et un moyen de signalement (l'adresse dédiée suffit).
- **Envoi de fichiers en V1** : avec l'envoi direct du navigateur vers Discord, **rien n'est stocké chez nous**, et le risque reste faible. Si le plan B est activé, les fichiers transitent par notre serveur sans y être conservés : à faire valider.
- **À faire relire par un professionnel avant le lancement public** :
  - le rôle de notre serveur si le plan B est activé, pour l'envoi ou pour les messages suivis ;
  - la reproduction de l'apparence de Discord ;
  - les documents légaux rédigés par l'agence.
- **Site de test** : tant que les pages légales définitives ne sont pas prêtes, les versions intermédiaires restent réservées aux tests et ne sont pas annoncées au public.
- **Licences** des bibliothèques et des polices utilisées : en tenir la liste, en évitant les licences GPL et AGPL sauf accord.

## 5. Suivi, livraisons intermédiaires et tests

### État au 11 décembre 2026
- MilFister a donné son **« go »** pour la production.
- Le dépôt contient le cadrage, le cahier des charges, l'avis de faisabilité, les maquettes et l'estimation, mais **aucun code**. La production n'a encore produit aucun livrable.
- **Prochain livrable attendu : le lot 0**, avec son point d'avancement :
  - résultat des tests navigateur → Discord (envoi, lecture et modification d'un message) ;
  - premier code enregistré ;
  - archive v0.1.

### Ce que MilFister reçoit à chaque fin de lot
1. **Un point d'avancement**, court et lisible sur téléphone :
   - ce qui est fait ;
   - ce qui reste ;
   - les éventuels blocages ;
   - ce que l'on attend de lui.
2. **Le code**, enregistré dans le dépôt du projet. Un lot sans code enregistré n'est pas considéré comme terminé.
3. **À partir du lot 2**, une **archive ZIP de test**, numérotée (par exemple `v0.2`), à installer avec `install.php` ou par-dessus la version précédente.
4. **Un guide de test** de quelques lignes : quoi essayer, sur quel appareil, et ce qu'on doit voir.

### Ce que l'on attend de MilFister, et quand

| Moment | Ce qu'il fait | Ce qu'il lui faut |
|---|---|---|
| Fin du lot 0 | Rien d'obligatoire. Il peut préparer le sous-domaine de test. | Accès cPanel |
| Fin du lot 1 | **Valider les maquettes** sur son téléphone, dans les deux thèmes, écran « Messages suivis » compris. **Bloquant** pour la suite. *Fait le 11 décembre 2026 : validé sans remarque.* | Rien |
| Lots 2 à 6 | Installer l'archive de test, suivre le guide, faire ses retours. **Non bloquant** : l'équipe continue pendant ce temps. | Base MySQL et sous-domaine de test |
| Lot 6 | En plus : tester les messages suivis sur **un salon Discord de test**. | Un serveur Discord de test avec un webhook |
| Fin du lot 7 | **Recette** : vérifier les critères d'acceptation sur la version finale. | Site final |

### Calendrier des versions testables

| Version | Après le lot | Ce qu'on peut tester |
|---|---|---|
| v0.1 | 0 | Page d'installation et page d'accueil vide, qui prouvent que l'installation marche sur o2switch |
| v0.2 | 2 | Thèmes, texte mis en forme, envoi par lien collé |
| v0.3 | 3 | Embeds complets et aperçu fidèle. **Le site est utilisable sans compte.** |
| v0.4 | 4 | Fichiers, mentions, dates, options d'envoi |
| v0.5 | 5 | Comptes, webhooks et messages enregistrés |
| v0.6 | 6 | **Messages suivis** : déclaration, rechargement, modification seule |
| v1.0 | 7 | Version finale avec les pages légales : **candidate à la recette** |

### Passage à l'étape « Recette »
- La recette commence quand **le lot 7 est terminé** et que la **v1.0** est livrée : archive, mode d'emploi, guide de recette reprenant les critères d'acceptation.
- Avant cela, il n'y a rien de complet à recetter. Les versions intermédiaires servent à corriger le tir au fil de l'eau.

### Si rien ne bouge
- Si aucun point d'avancement n'est produit dans les délais prévus pour un lot, MilFister doit en être informé. Le blocage est alors traité comme un risque (voir section 7).

## 6. Critères d'acceptation de la V1

La V1 est acceptée quand **tous** les points suivants sont vérifiés.

**Envoi et édition**
1. Sur **un téléphone** (Safari iOS et Chrome Android), sans compte, on peut composer un message avec du texte mis en forme, **2 embeds complets** (titre, description, couleur, auteur, 3 champs, image, miniature, pied de page, date) et **une photo de l'appareil**. On l'envoie, et il arrive correctement dans le salon Discord, **sans jamais avoir vu ni tapé de JSON**.
2. Le même parcours fonctionne sur **tablette** et sur **ordinateur**, avec l'éditeur et l'aperçu côte à côte.
3. L'aperçu correspond au rendu Discord, **en sombre et en clair**, sur un jeu de **10 messages de test** de référence (texte, listes, code, spoiler, embeds en ligne, dates…). Les petites différences de police sont tolérées.
4. Quand une limite Discord est dépassée, le compteur le signale et le bouton Envoyer est grisé, avec un message en français.
5. Un lien de webhook invalide ou supprimé affiche une erreur claire. Un lien valide affiche le nom et l'avatar du webhook.
6. Avec la case de protection cochée par défaut, un message contenant @everyone **ne notifie personne**.
7. Le brouillon est retrouvé intact après fermeture et réouverture de la page.

**Thèmes et design**

8. Sur un appareil réglé en mode sombre, le site s'ouvre en sombre ; en mode clair, il s'ouvre en clair, **sans flash** de l'autre thème.
9. Le choix manuel (Automatique / Clair / Sombre) est retrouvé après fermeture. Pour un utilisateur connecté, il est aussi retrouvé sur un autre appareil.
10. Tous les écrans sont lisibles et contrastés dans les deux thèmes (contrôle WCAG 2.1 AA des textes et des boutons).
11. Les maquettes ont été **validées par MilFister** avant le développement de l'interface, et le site livré les respecte.

**Comptes et sauvegardes**

12. On peut :
    - créer un compte (identifiant + mot de passe) ;
    - enregistrer 2 webhooks et 3 messages ;
    - se déconnecter, se reconnecter sur **un autre appareil** et tout retrouver ;
    - envoyer un message enregistré vers un webhook choisi dans la liste.
13. Un lien de webhook enregistré n'apparaît **jamais en entier** à l'écran, ni en clair dans la base de données ou les journaux.
14. Un utilisateur ne peut **jamais** voir ni modifier les webhooks, messages ou messages suivis d'un autre, ce qui est vérifié par un test.
15. Après 5 mauvais mots de passe, la connexion est bloquée temporairement.
16. « Supprimer mon compte » efface bien toutes les données associées sur le site, sans toucher aux messages publiés sur Discord. « Exporter mes données » fournit un fichier lisible.

**Messages suivis (modification seule)**

17. Sur un téléphone, connecté, on déclare un message suivi en collant le **lien du message** copié depuis Discord et en choisissant le webhook. Le site affiche l'aperçu du message trouvé.
18. On ouvre ce message suivi : son contenu actuel (texte et embeds) est **rechargé dans l'éditeur visuel**. On modifie un titre d'embed et le texte, on confirme, et le message est **modifié à la même place** sur Discord. Aucun nouveau message n'apparaît, et les pièces jointes existantes sont conservées.
19. Un message posté par une personne ou par un autre webhook est **refusé à la déclaration**, avec une explication en français. Un message supprimé entre-temps donne une erreur claire à l'ouverture.
20. Sur l'écran d'un message suivi, il n'existe **aucun moyen** de renvoyer le message ni de le supprimer sur Discord. « Retirer de la liste » laisse le message intact sur Discord. Ces points sont vérifiés par un test et par la revue de code.
21. Un message dans un fil ou un post de forum peut aussi être suivi et modifié.

**Installation et mise en ligne**

22. Sur un hébergement o2switch vierge, en suivant **seulement le mode d'emploi fourni**, on obtient un site fonctionnel en moins de 15 minutes :
    - créer la base dans cPanel ;
    - envoyer le ZIP ;
    - ouvrir `install.php`.
23. `install.php` signale clairement un prérequis manquant ou des accès à la base erronés, sans planter.
24. Une fois l'installation faite, `install.php` **refuse de se relancer**. Le fichier de configuration et le code serveur **ne sont pas accessibles** depuis le web, ce qui est vérifié par un test.
25. Une mise à jour (nouvelle archive) conserve la configuration et toutes les données.
26. Le site est en **HTTPS**. Les mentions légales, la politique de confidentialité et les CGU sont en ligne et accessibles depuis chaque page. Le site ne charge **aucune ressource tierce**.

**Suivi de la production**

27. Chaque lot terminé a produit :
    - un point d'avancement ;
    - du code enregistré dans le dépôt ;
    - à partir du lot 2, une archive de test numérotée avec son guide de test.
28. Les versions v0.2 à v0.6 se sont installées les unes après les autres sur le même site de test, sans perte de données.

**Qualité**

29. Toutes les zones tactiles font au moins 44 px, et aucune action n'exige de glisser-déposer.
30. Une revue de sécurité ne relève **aucune faille grave** : XSS (y compris dans le contenu rechargé depuis Discord), injection SQL, accès aux données d'autrui, falsification de requête, installeur réutilisable.

## 7. Risques

| Risque | Gravité | Parade |
|---|---|---|
| **Production à l'arrêt ou invisible** : aucun code au 11 décembre malgré le « go » | Élevée | Point d'avancement obligatoire à chaque lot. Un lot n'est terminé que si du code est enregistré. Premier livrable attendu : lot 0. Signaler tout blocage à MilFister. |
| Discord refuse l'envoi, la lecture ou la modification depuis le navigateur | Moyenne | Test **dès le premier jour** des trois opérations. Sinon, plan B par le serveur PHP, déjà validé, avec limites (½ jour, plus environ ½ jour pour les messages suivis). |
| Message suivi écrasé par erreur ou par une mauvaise manipulation | Moyenne | Confirmation avant d'enregistrer, rappel du nom, aperçu avant/après. L'historique des versions est prévu en V2. |
| Message suivi modifié ailleurs entre-temps (dans Discord, par un autre outil) | Faible | Le contenu est toujours rechargé depuis Discord juste avant la modification, jamais depuis une copie locale. |
| Utilisateur incapable de trouver l'identifiant d'un message | Moyenne | Lien du message accepté directement, avec une aide illustrée pour téléphone et ordinateur. |
| Message non envoyé par le webhook, ou supprimé | Certaine (de temps en temps) | Vérification à la déclaration, avec des messages d'erreur clairs en français. |
| `install.php` oublié sur le serveur, puis détourné | Moyenne | Verrouillage automatique après usage, rappel à l'écran pour supprimer le fichier, test dédié. |
| Configuration exposée si elle ne peut pas être placée hors du dossier public | Moyenne | Règle de blocage d'accès, vérification automatique par l'installeur, test dédié. |
| Version de test intermédiaire découverte par le public | Faible | Sous-domaine de test séparé, non annoncé. Pages légales complètes seulement en v1.0. |
| Aperçu pas toujours fidèle (cas rares du format Discord) | Moyenne | Couvrir les cas courants avec un jeu de messages de test, plus la mention « aperçu indicatif ». |
| Interface trop chargée sur petit écran (10 embeds × 25 champs) | Moyenne | Cartes repliables, onglets Éditer/Aperçu, tests réels sur téléphone à chaque version intermédiaire. |
| Design libre peu lisible ou peu pratique au doigt | Faible | Exigences d'usage maintenues (contrastes, 44 px, deux thèmes), maquettes validées par MilFister. |
| Concurrents gratuits déjà bien installés | Moyenne | Miser sur la différence : confort tactile, zéro JSON, compte sans Discord, identité soignée, messages suivis sûrs. |
| Discord change ses règles ou ses limites | Faible | Limites regroupées dans un fichier unique ; veille avant chaque version. |
| Fichiers lourds ou refusés par Discord | Faible | Contrôle de la taille avant l'envoi, avec un message clair. Plan B : respecter la taille d'envoi PHP d'o2switch. |
| Abus (comptes en masse, spam) | Faible | Limites par IP, quotas, champ piège, CGU. Plan B : limite d'envois. |
| Fuite de la base | Faible | Mots de passe hachés, webhooks chiffrés avec une clé séparée de la base, procédure CNIL. |
| Problème de marque Discord (apparence reproduite) | Faible | Ni logo, ni police propriétaire ; mention « non affilié » ; avis d'un professionnel avant le lancement. |
| Mot de passe oublié | Certaine | Assumé et annoncé clairement à l'inscription ; export des données conseillé. |

## 8. Estimation

Environ **16,5 jours de développement**, dont une demi-journée de réserve pour le plan B. Ce total comprend :
- environ ½ jour pour `install.php` et le mode d'emploi (ajouté en version 1.1) ;
- environ 1 jour pour les deux thèmes et la validation des maquettes (ajouté en version 1.1) ;
- environ ½ jour pour les archives intermédiaires, les guides de test et les points d'avancement (ajouté en version 1.2) ;
- environ **1,5 jour pour les messages suivis** (ajouté en version 1.3), plus environ ½ jour si leur rechargement doit passer par le serveur.

**Le site est utilisable sans compte dès la v0.3** (fin du lot 3), installable sur un sous-domaine de test grâce à `install.php`.
