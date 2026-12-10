# Étude technique : Discord Webhook Messages

## 1. Verdict en bref

**C'est faisable sur o2switch en hébergement mutualisé, sans rien d'exotique.**

- **Interface** : Vue 3, compilée en fichiers HTML/CSS/JS ordinaires qu'on dépose sur l'hébergement.
- **Serveur** : une petite API en **PHP 8**, sans framework.
- **Base de données** : **MySQL/MariaDB**, fournie par o2switch.
- **Envoi** : c'est **le navigateur de l'utilisateur qui envoie le message directement à Discord**. Notre serveur ne sert qu'à gérer les comptes et à sauvegarder.

La difficulté principale n'est pas technique : c'est **l'aperçu fidèle au rendu Discord** et **une interface tactile confortable**. C'est là que se concentre le travail.

---

## 2. Le choix clé : qui envoie le message ?

Deux possibilités :

| | A. Le navigateur envoie directement à Discord (**recommandé**) | B. Notre serveur PHP relaie le message |
|---|---|---|
| Simplicité | ✅ Aucun code serveur pour l'envoi | ➖ Un relais à écrire et à protéger |
| Abus (spam via notre site) | ✅ Impossible : on ne relaie rien | ⚠️ Notre site peut servir de relais à spam |
| Limites de Discord | ✅ Comptées pour chaque utilisateur | ⚠️ Tous les envois partent de l'adresse IP o2switch, qui est partagée et peut être bloquée |
| Fichiers depuis l'appareil | ✅ Ils vont directement à Discord, sans limite PHP | ➖ Limités par la taille d'envoi PHP d'o2switch |
| Confidentialité | ✅ Un lien collé à la main ne passe jamais par notre serveur | ➖ Tous les liens transitent par le serveur |

**Pour les webhooks enregistrés**, le serveur renvoie le lien complet au navigateur **au moment de l'envoi, et seulement à son propriétaire connecté**. Le lien n'est toujours pas affiché en entier à l'écran, ce qui respecte la décision n° 3.

> ⚠️ **À vérifier dès le premier jour**
>
> La solution A suppose que Discord accepte les envois venant d'un navigateur. C'est le cas aujourd'hui à ma connaissance : d'autres outils du même genre fonctionnent ainsi. Un test de 10 lignes le confirmera.
>
> **Si ce n'est pas le cas**, on bascule sur la solution B, uniquement pour l'envoi. Il faudra alors ajouter une limite d'envois par IP et par compte. Ce changement coûte environ une demi-journée.

**Conséquence pour la zone ouverte sur les fichiers** : avec la solution A, **on peut envoyer des fichiers depuis l'appareil dès la V1**. La limite est celle de Discord : 10 fichiers par message, environ 10 Mo au total sur un serveur sans boost. Rien n'est stocké chez nous.

---

## 3. Stack proposée

| Partie | Choix | Pourquoi |
|---|---|---|
| Interface | **Vue 3 + Vite**, en JavaScript | Un message, c'est un formulaire imbriqué avec un aperçu en direct : plusieurs embeds, chacun avec ses champs. Un outil qui met l'affichage à jour tout seul évite beaucoup de bugs. La compilation produit des fichiers statiques, compatibles avec o2switch. |
| Style | CSS maison, sans gros framework | L'aperçu doit imiter Discord de près. Une bibliothèque de style gênerait plus qu'elle n'aiderait. |
| Serveur | **PHP 8.3**, sans framework, avec PDO | Une douzaine d'adresses d'API (connexion, webhooks, messages). Un framework serait trop lourd pour si peu. |
| Base | **MySQL/MariaDB** (o2switch) | 4 tables, rien de plus. |
| Chiffrement | **libsodium**, inclus dans PHP | Sert à chiffrer les liens de webhooks enregistrés. |
| Hébergement | **o2switch mutualisé** | HTTPS gratuit (Let's Encrypt), accès SSH et Git disponibles. |
| Code source | **GitHub** (dépôt privé) | Mise en ligne automatique possible plus tard. |

**Alternatives écartées :**
- Un VPS : inutile ici, et plus de maintenance.
- Node.js sur o2switch : possible, mais moins éprouvé en mutualisé.
- Une interface sans outil de compilation (Alpine.js) : plus simple au départ, mais devient vite difficile à maintenir avec des embeds imbriqués.

---

## 4. Structure du dépôt

```
/frontend        Interface Vue (éditeur + aperçu)
  src/
    components/  Éditeur, carte d'embed, champ, aperçu…
    discord/     Limites Discord, conversion du message, rendu Markdown
    api/         Appels vers notre serveur PHP
/backend
  public/        Seul dossier exposé sur le web (index.php = point d'entrée)
  src/           Connexion, comptes, webhooks, messages
  config.php     (hors du web, non versionné : accès à la base, clé de chiffrement)
/sql/schema.sql  Création des tables
/docs
```

**Une fois en ligne sur o2switch :**
- `public_html/` contient l'interface compilée et `api/index.php`.
- Le code PHP et `config.php` restent **en dehors** de `public_html`, donc inaccessibles depuis le web.

---

## 5. Données (MySQL)

- **users** : identifiant (unique), empreinte du mot de passe, date de création.
- **webhooks** : propriétaire, nom donné par l'utilisateur, **lien chiffré**, 4 derniers caractères (pour reconnaître le webhook dans la liste), date.
- **messages** : propriétaire, nom, contenu du message (stocké en JSON, **jamais montré** à l'utilisateur), date de modification.
- **login_attempts** : IP, identifiant, date. Sert à limiter les tentatives de connexion.

**Quotas pour éviter les abus :**
- environ **50 webhooks** et **200 messages** par compte ;
- **64 Ko** maximum par message enregistré.

---

## 6. Sécurité

**Comptes**
- Mots de passe protégés avec `password_hash` (Argon2id si disponible, sinon bcrypt), 10 caractères minimum.
- **Limite de tentatives de connexion** : environ 5 essais par quart d'heure, par IP et par identifiant.
- **Limite d'inscriptions** par IP, plus un champ piège invisible contre les robots. Pas de captcha externe.
- Message clair à l'inscription : « Pas de récupération possible si vous oubliez votre mot de passe ».
- Possibilité de **supprimer son compte** et toutes ses données.

**Sessions et requêtes**
- Cookie de session avec les protections standard (HttpOnly, Secure, SameSite), renouvelé à la connexion.
- Jeton anti-falsification (CSRF) sur toutes les modifications.
- Requêtes SQL préparées partout, contre l'injection SQL.

**Webhooks enregistrés**
- Un lien de webhook vaut un mot de passe : quiconque l'a peut poster dans le salon.
- Ces liens sont donc **chiffrés dans la base**. La clé est dans `config.php`, hors du web. Si la base fuitait, les liens resteraient illisibles.
- Ils sont affichés tronqués (« …a1b2 »), et seul leur propriétaire peut les récupérer, au moment de l'envoi.

**Aperçu**
- Le texte tapé par l'utilisateur est **toujours affiché comme du texte**, jamais exécuté comme du code de page web. Cela évite qu'un message enregistré piège quelqu'un (faille de type XSS).
- Une politique de sécurité du navigateur (CSP) n'autorise les connexions que vers notre site et `discord.com`.

**Liens de webhook**
- Avant tout envoi, le format est vérifié : seuls les liens `https://discord.com/api/webhooks/…` (et ses variantes officielles) sont acceptés.

**Aspect légal**
- Un site public en France doit avoir des **mentions légales** et une courte page de confidentialité. On stocke peu de choses : identifiant, données de l'utilisateur, IP temporaire.

---

## 7. Fonctionnalités : ce que Discord permet et comment le proposer sans code

**Texte enrichi**
- Une barre d'outils (gras, italique, souligné, barré, spoiler, titres, petit texte, listes, citation, code, bloc de code avec langage, lien masqué) agit sur une zone de texte.
- **L'aperçu se met à jour en direct.**

> ⚠️ **Petit point à valider par MilFister**
>
> Avec cette barre d'outils, les symboles de mise en forme (`**gras**`) restent visibles dans la zone de saisie. Ce n'est ni du JSON ni du code à écrire, car les boutons les insèrent, mais ce n'est pas un vrai éditeur « Word ».
>
> - **Recommandé** : barre d'outils + aperçu. C'est simple, fiable et fidèle à Discord.
> - **Alternative** : un vrai éditeur visuel. Comptez 3 à 4 jours de plus, et la conversion vers le format Discord sera parfois imparfaite.

**Embeds**
- Jusqu'à **10 embeds** par message, chacun sous forme de carte repliable.
- Chaque embed contient : titre et lien, description (même barre d'outils), couleur (sélecteur natif + couleurs prédéfinies), auteur (nom, lien, icône), champs (en ligne ou non, réordonnables par boutons ↑↓, plus fiables au doigt que le glisser-déposer), miniature, image, pied de page, date.

**Identité du webhook**
- Choix du nom et de l'avatar.
- Quand l'utilisateur colle un lien, on **interroge Discord** pour afficher le nom et l'avatar par défaut du webhook. Cela confirme aussi que le lien est valide.

**Assistants sans code**
- **Mentions** : sans bot, impossible de lister les membres ou les rôles. On propose donc une aide « mentionner un rôle / un membre / un salon par son ID », avec une explication pour trouver cet ID.
- **Contrôle des notifications** : une case « empêcher @everyone et les mentions de notifier ». Elle est cochée par défaut, pour éviter les accidents.
- **Dates dynamiques** : un sélecteur de date génère l'affichage Discord (« dans 3 jours », « 12 décembre 20h »). Très utile pour les événements.
- **Options d'envoi** :
  - envoi silencieux ;
  - masquer l'aperçu des liens ;
  - publier dans un fil ou créer un post de forum (nom du post).

**Limites Discord, vérifiées en direct avec un compteur**

| Élément | Limite |
|---|---|
| Texte du message | 2 000 caractères |
| Titre d'embed | 256 |
| Description d'embed | 4 096 |
| Champs | 25 par embed (nom : 256, valeur : 1 024) |
| Pied de page | 2 048 |
| Total de tous les embeds | 6 000 |
| Nom du webhook | 80 caractères, sans le mot « discord » |

Le bouton Envoyer reste grisé tant qu'une limite est dépassée, avec un message d'explication en français.

**Sans compte**
- Le brouillon est **sauvegardé automatiquement sur l'appareil** (stockage du navigateur). Il ne se perd pas en cas de fermeture.
- C'est gratuit à faire et très utile.

> ℹ️ **Correction possible de la décision n° 4**
>
> Discord semble avoir ouvert aux webhooks **les sondages**, ainsi que certains **éléments non interactifs** : boutons-liens et nouvelles mises en page. Je ne l'affirme pas avec certitude, il faut le vérifier dans la documentation actuelle.
>
> Je propose de **garder ces éléments hors V1** et de les étudier pour une V2. Les boutons « à action » restent impossibles sans bot.

---

## 8. Mobile et tablette

- **Mobile** : deux onglets, « Éditer » et « Aperçu », et un gros bouton Envoyer fixé en bas.
- **Tablette et ordinateur** : éditeur et aperçu côte à côte.
- Zones tactiles d'au moins 44 px. Pas de glisser-déposer obligatoire. Sélecteur de couleur et de date natifs du téléphone.
- **Aperçu** : thème sombre façon Discord, recréé en CSS. On n'utilise ni la police propriétaire de Discord ni son logo, pour éviter tout problème de droits. On prend une police libre proche.

---

## 9. Risques

| Risque | Gravité | Parade |
|---|---|---|
| Discord refuse l'envoi depuis le navigateur | Moyenne | Test le premier jour ; sinon relais PHP avec limites (½ jour) |
| L'aperçu n'est pas parfaitement fidèle (cas tordus du format Discord) | Moyenne | Couvrir 95 % des cas courants, tests sur de vrais messages. Mention « aperçu indicatif ». |
| Discord change ses règles ou ses limites | Faible | Limites regroupées dans un seul fichier, facile à mettre à jour |
| Utilisation abusive (comptes en masse) | Faible | Limites par IP, quotas, champ piège |
| Fuite de la base | Faible | Mots de passe protégés, liens de webhooks chiffrés |
| Un utilisateur oublie son mot de passe | Certaine | Assumé et annoncé ; pas de récupération |

---

## 10. Estimation et découpage

| Étape | Contenu | Durée indicative |
|---|---|---|
| 0 | Test d'envoi depuis le navigateur, squelette du projet, mise en ligne o2switch | ½ jour |
| 1 | Éditeur de texte, nom et avatar, envoi par lien collé, compteurs de limites | 2 jours |
| 2 | Embeds complets (multiples, champs, images, couleur…) + aperçu fidèle | 3 à 4 jours |
| 3 | Fichiers depuis l'appareil, mentions, dates dynamiques, options d'envoi | 1,5 jour |
| 4 | Comptes (inscription, connexion, sécurité) | 1,5 jour |
| 5 | Webhooks et messages enregistrés (liste, modifier, dupliquer, supprimer) | 1,5 jour |
| 6 | Finitions mobile, mentions légales, tests sur téléphone et ordinateur | 1,5 jour |
| **Total** | | **≈ 12 jours de développement** |

**Le site est utile sans compte dès la fin de l'étape 2.** On peut donc le mettre en ligne tôt.

---

## 11. Ce dont j'ai besoin de MilFister

1. **Accès o2switch** au moment de la mise en ligne : accès SSH ou Git cPanel, création d'une base MySQL, et **nom de domaine ou sous-domaine** à utiliser.
2. **Choix de l'éditeur de texte** : barre d'outils + aperçu (recommandé), ou vrai éditeur visuel (plus long).
3. **Informations pour les mentions légales** : nom de l'éditeur du site et contact.

**Idées pour plus tard, peu coûteuses :**
- **Modifier un message déjà envoyé** : Discord le permet par webhook.
- **Modèles prêts à l'emploi** : annonce, règles, événement.
- **Sondages** et **boutons-liens**, si Discord confirme que les webhooks peuvent les envoyer.
