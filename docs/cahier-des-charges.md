# Cahier des charges — Discord Webhook Messages

*Version 1.0 — 10 décembre 2026. Sources : idée de MilFister, reformulation validée, rapports `docs/cadrage/marche.md`, `conformite.md` et `technique.md`, réponses de MilFister.*

---

## 1. Résumé du projet

Un **site web gratuit** pour composer visuellement de **beaux messages Discord**, embeds compris, **sans jamais écrire de JSON ni de code**, puis les envoyer sur un salon grâce à un **lien de webhook**.

Le site est pensé **d'abord pour le téléphone et la tablette**, puis pour l'ordinateur.

Un **compte facultatif** (identifiant + mot de passe, sans e-mail) permet d'enregistrer ses webhooks et ses messages pour les réutiliser.

**Ce qui nous distingue** de Discohook et message.style, les outils existants, gratuits et solides :
1. **Confort tactile** sur mobile et tablette, avant tout.
2. **Zéro JSON** et grande simplicité d'utilisation.
3. Un compte simple, **sans passer par Discord**.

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
  - *Choix retenu :* les boutons insèrent les symboles Discord, et l'aperçu affiche le résultat en direct. L'utilisateur n'a rien à écrire à la main. Un vrai éditeur « type Word » coûterait 3 à 4 jours de plus, pour une conversion parfois imparfaite. Il est donc écarté.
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
- **Aperçu en direct**, fidèle au rendu Discord en thème sombre, avec une police libre, sans logo ni police de Discord. Une mention « aperçu indicatif » l'accompagne.
- **Compteurs de limites Discord en direct** : 2 000 caractères pour le texte, 6 000 au total pour les embeds, etc. Le bouton **Envoyer reste grisé** tant qu'une limite est dépassée, avec une explication en français.
- **Envoi** vers le lien de webhook collé à la main. Le format du lien est vérifié avant l'envoi. Un message de réussite ou d'erreur clair s'affiche en français.
- **Brouillon sauvegardé automatiquement sur l'appareil** : rien n'est perdu si on ferme la page.
- **Bouton « Nouveau message »** pour repartir de zéro.

**Mobile, tablette, ordinateur**
- **Mobile** : deux onglets, « Éditer » et « Aperçu », et un gros bouton Envoyer fixé en bas de l'écran.
- **Tablette et ordinateur** : éditeur et aperçu côte à côte.
- Zones tactiles d'au moins 44 px. Aucun glisser-déposer obligatoire. Sélecteurs natifs du téléphone pour la couleur et la date.

**Compte (facultatif)**
- Inscription avec **identifiant + mot de passe** (10 caractères minimum), sans e-mail.
- Avertissement clair à l'inscription : **aucune récupération possible en cas d'oubli du mot de passe**.
- Connexion, déconnexion, changement de mot de passe.
- **Suppression du compte** : efface immédiatement toutes les données.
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

**Pages légales et pied de page**
- Mentions légales, politique de confidentialité et CGU, toutes accessibles depuis chaque page.
- Mentions « Service non affilié à Discord » et « réservé aux 15 ans et plus ».
- Une **adresse de contact dédiée** pour les demandes RGPD et les signalements.

### V2 — ensuite
- **Modifier ou supprimer un message déjà envoyé** : Discord le permet par webhook.
- **Modèles prêts à l'emploi** : annonce, règlement, événement, bienvenue.
- **Sondages et boutons-liens**, si la documentation de Discord confirme que les webhooks peuvent les envoyer.
- **Historique** des messages envoyés, pour les comptes.
- **Import d'un message existant** à partir d'un lien Discord ou d'un export d'un autre outil, transformé en formulaire visuel.
- Dossiers ou étiquettes pour ranger les messages.

### Plus tard (à étudier, non promis)
- **Envoi programmé ou récurrent** : demande une tâche planifiée côté serveur, et donc un relais par notre serveur.
- **Partage public** de messages ou de modèles : nécessite d'abord l'avis d'un juriste (DSA, modération).
- Vrai éditeur de texte visuel « type Word ».
- Interface en anglais.
- Toute monétisation (dons, premium) : nécessite d'abord l'avis d'un expert-comptable.

### Hors périmètre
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
- Le code serveur et la configuration (accès à la base, clé de chiffrement) restent **en dehors du dossier public** `public_html`.
- MilFister fournit au moment de la mise en ligne : l'accès cPanel (SSH ou Git), la base MySQL, et le **nom de domaine ou sous-domaine**.

### Techniques
- **Interface** : Vue 3, compilée en fichiers statiques. **Serveur** : petite API en PHP 8, sans framework. **Base** : MySQL/MariaDB.
- **Envoi** : le **navigateur envoie directement à Discord**. Notre serveur ne relaie rien, et les fichiers ne transitent pas par lui.
- **Plan B validé par MilFister** : si Discord refuse les envois depuis un navigateur, l'envoi passe par notre serveur PHP. Cela coûte environ une demi-journée et demande en plus :
  - des limites d'envoi par IP et par compte ;
  - de n'accepter que les adresses Discord officielles ;
  - de vérifier que les fichiers respectent la taille d'envoi autorisée par o2switch ;
  - de compléter la politique de confidentialité.
- **Sécurité** :
  - mots de passe protégés par hachage (Argon2id ou bcrypt) ;
  - liens de webhooks chiffrés (libsodium) et jamais écrits en clair dans les journaux ;
  - au plus 5 tentatives de connexion par quart d'heure ;
  - limite d'inscriptions par IP, plus un champ piège invisible contre les robots ;
  - cookies de session protégés et jeton anti-falsification ;
  - requêtes SQL préparées ;
  - texte utilisateur toujours affiché comme du texte, jamais exécuté (protection contre le XSS) ;
  - politique de sécurité du navigateur (CSP) limitée à notre site et à Discord.
- **Limites Discord** regroupées dans un seul fichier, pour les mettre à jour facilement.
- **Aucune ressource tierce** chargée par le site : polices et scripts hébergés chez nous.
- **Accessibilité** : viser les bonnes pratiques WCAG 2.1 AA (contrastes, étiquettes, navigation au clavier, tailles tactiles). Ce n'est pas une obligation légale ici.
- **Navigateurs** : Safari iOS, Chrome Android, et les dernières versions de Chrome, Firefox, Safari et Edge sur ordinateur.

### Légales (France / UE)
*Ce qui suit n'est pas un avis juridique.*
- **Mentions légales** (LCEN). Éditeur : MilFister, particulier. Un particulier peut rester anonyme en ligne s'il a donné son identité à l'hébergeur. Il faut aussi indiquer le directeur de la publication, l'hébergeur o2switch et un contact.
- **RGPD** :
  - politique de confidentialité ;
  - minimisation : on ne garde que l'identifiant, le mot de passe haché, les webhooks et les messages ;
  - suppression et export du compte ;
  - registre des traitements, tenu en interne ;
  - durées de conservation : **comptes inactifs supprimés après 24 mois**, **journaux techniques gardés 90 jours** ;
  - procédure en cas de fuite de données : prévenir la CNIL sous 72 h.
- **Cookies** : seul le cookie de session et le brouillon local sont utilisés. Ils sont **mentionnés** dans la politique, mais **il n'y a pas de bandeau**, puisqu'aucun traceur tiers n'est utilisé. La politique précise aussi que les images affichées par URL dans l'aperçu révèlent l'IP de l'utilisateur au site qui les héberge.
- **CGU** :
  - usages interdits (spam, harcèlement, contenus illicites, contournement des règles de Discord) ;
  - l'utilisateur est responsable de ses contenus, de ses fichiers et de ses webhooks ;
  - pas de garantie de disponibilité ;
  - un compte abusif peut être suspendu ;
  - âge minimum de 15 ans ;
  - mention « non affilié à Discord ».
- **DSA** : un point de contact et un moyen de signalement (l'adresse dédiée suffit).
- **Envoi de fichiers en V1** : le rapport de conformité conseillait d'attendre, à cause du **stockage**. Avec l'envoi direct du navigateur vers Discord, **rien n'est stocké chez nous**, et le risque reste faible. Si le plan B est activé, les fichiers transitent par notre serveur sans y être conservés : à faire valider.
- **À faire relire par un professionnel avant le lancement public** :
  - le rôle de notre serveur si le plan B est activé ;
  - la reproduction de l'apparence de Discord ;
  - les documents légaux rédigés par l'agence.
- **Licences** des bibliothèques utilisées : en tenir la liste, en évitant les licences GPL et AGPL sauf accord.

## 5. Critères d'acceptation de la V1

La V1 est acceptée quand **tous** les points suivants sont vérifiés.

**Envoi et édition**
1. Sur **un téléphone** (Safari iOS et Chrome Android), sans compte, on peut composer un message avec du texte mis en forme, **2 embeds complets** (titre, description, couleur, auteur, 3 champs, image, miniature, pied de page, date) et **une photo de l'appareil**. On l'envoie, et il arrive correctement dans le salon Discord, **sans jamais avoir vu ni tapé de JSON**.
2. Le même parcours fonctionne sur **tablette** et sur **ordinateur**, avec l'éditeur et l'aperçu côte à côte.
3. L'aperçu correspond au rendu Discord sur un jeu de **10 messages de test** de référence (texte, listes, code, spoiler, embeds en ligne, dates…). Les petites différences de police sont tolérées.
4. Quand une limite Discord est dépassée, le compteur le signale et le bouton Envoyer est grisé, avec un message en français.
5. Un lien de webhook invalide ou supprimé affiche une erreur claire. Un lien valide affiche le nom et l'avatar du webhook.
6. Avec la case de protection cochée par défaut, un message contenant @everyone **ne notifie personne**.
7. Le brouillon est retrouvé intact après fermeture et réouverture de la page.

**Comptes et sauvegardes**

8. On peut :
   - créer un compte (identifiant + mot de passe) ;
   - enregistrer 2 webhooks et 3 messages ;
   - se déconnecter, se reconnecter sur **un autre appareil** et tout retrouver ;
   - envoyer un message enregistré vers un webhook choisi dans la liste.
9. Un lien de webhook enregistré n'apparaît **jamais en entier** à l'écran, ni en clair dans la base de données ou les journaux.
10. Un utilisateur ne peut **jamais** voir ni modifier les webhooks ou les messages d'un autre, ce qui est vérifié par un test.
11. Après 5 mauvais mots de passe, la connexion est bloquée temporairement.
12. « Supprimer mon compte » efface bien toutes les données associées. « Exporter mes données » fournit un fichier lisible.

**Qualité et mise en ligne**

13. Toutes les zones tactiles font au moins 44 px, et aucune action n'exige de glisser-déposer.
14. Le site est en ligne sur o2switch en **HTTPS**. Le code serveur et la configuration ne sont **pas accessibles** depuis le web, ce qui est vérifié par un test.
15. Les mentions légales, la politique de confidentialité et les CGU sont en ligne et accessibles depuis chaque page. Le site ne charge **aucune ressource tierce**.
16. Une revue de sécurité ne relève **aucune faille grave** : XSS, injection SQL, accès aux données d'autrui, falsification de requête.

## 6. Risques

| Risque | Gravité | Parade |
|---|---|---|
| Discord refuse l'envoi depuis le navigateur | Moyenne | Test **dès le premier jour**. Sinon, plan B par le serveur PHP, déjà validé, avec limites d'envoi (½ jour). |
| Aperçu pas toujours fidèle (cas rares du format Discord) | Moyenne | Couvrir les cas courants avec un jeu de messages de test, plus la mention « aperçu indicatif ». |
| Interface trop chargée sur petit écran (10 embeds × 25 champs) | Moyenne | Cartes repliables, onglets Éditer/Aperçu, tests réels sur téléphone à chaque lot. |
| Concurrents gratuits déjà bien installés | Moyenne | Miser sur la différence : confort tactile, zéro JSON, compte sans Discord. |
| Discord change ses règles ou ses limites | Faible | Limites regroupées dans un fichier unique ; veille avant chaque version. |
| Fichiers lourds ou refusés par Discord | Faible | Contrôle de la taille avant l'envoi, avec un message clair. Plan B : respecter la taille d'envoi PHP d'o2switch. |
| Abus (comptes en masse, spam) | Faible | Limites par IP, quotas, champ piège, CGU. Plan B : limite d'envois. |
| Fuite de la base | Faible | Mots de passe hachés, webhooks chiffrés avec une clé hors du web, procédure CNIL. |
| Problème de marque Discord (apparence reproduite) | Faible | Ni logo, ni police propriétaire ; mention « non affilié » ; avis d'un professionnel avant le lancement. |
| Mot de passe oublié | Certaine | Assumé et annoncé clairement à l'inscription ; export des données conseillé. |

## 7. Estimation

Environ **12 à 13 jours de développement**, dont une demi-journée de réserve pour le plan B.

**Le site est utile sans compte dès la fin du lot 3** : on peut le mettre en ligne tôt, en version de test.
