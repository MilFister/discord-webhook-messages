# Installer Discord Webhook Messages (v1.0)

Durée : **moins de 15 minutes**. Tu n'as rien à installer sur ton ordinateur ni sur ton téléphone : tout se fait dans cPanel (o2switch) et dans le navigateur.

**Ce qu'il te faut** : l'accès à cPanel, et le fichier `discord-webhook-messages-v1.0.0.zip` (installation complète).
Tu as déjà une version installée (v0.6 ou avant) ? Va directement à **« B. Mettre à jour »**.

---

# A. Première installation sur un hébergement vierge

## 0. Choisis où le site sera installé

- **Un sous-domaine** (ex. `webhook.ton-domaine.fr`) : le plus simple et le plus sûr. Suis la colonne « sous-domaine » des étapes 2 et 3.
- **Le domaine principal** (ex. `ton-domaine.fr`) : possible, mais son dossier `public_html` doit être **vide** (ou ne contenir que ce site). Suis la colonne « domaine principal ».

Le site marche à la racine d'un domaine comme dans un sous-dossier (`ton-domaine.fr/webhook/`) : tu n'as rien à régler pour cela, tous les liens sont relatifs.

## 1. Créer la base de données (3 minutes)

Dans cPanel, rubrique **« Bases de données MySQL »** :

1. **Créer une base** : donne-lui un nom (ex. `webhook`). cPanel ajoute ton préfixe : note le nom **complet** (ex. `moncompte_webhook`).
2. **Créer un utilisateur** : choisis un nom (ex. `webhook`) et un mot de passe **long** (utilise « Générer un mot de passe »). Note le nom **complet** de l'utilisateur et le mot de passe.
3. **Ajouter l'utilisateur à la base** : choisis l'utilisateur et la base, clique sur **Ajouter**, puis coche **« TOUS LES PRIVILÈGES »** et **Enregistrer**.

Garde ces trois informations sous la main : nom de la base, utilisateur, mot de passe. L'adresse du serveur de base est `localhost`.

## 2. Préparer le domaine et activer le HTTPS (4 minutes)

Dans cPanel, rubrique **« Domaines »** :

- **Sous-domaine** : clique sur **Créer un domaine**, saisis `webhook.ton-domaine.fr`. Dans **« Racine du document »**, deux cas :
  - **Montage recommandé** : saisis `webhook/public`. Le code et la configuration restent **hors du site public**.
  - **Montage de repli**, si cPanel impose la racine (ex. `public_html/webhook`) : laisse-la telle quelle.
- **Domaine principal** : sa racine est `public_html`. Si cPanel te laisse la modifier, mets `webhook/public` (montage recommandé). Sinon, garde `public_html` (montage de repli).

Dans le **montage de repli**, le ZIP est extrait **directement dans la racine** du domaine ; le fichier `.htaccess` du projet renvoie alors tout vers `public/` et bloque le reste. Le site marche pareil, et l'installeur te le montrera par un point orange.

**HTTPS** (obligatoire : sans lui, un mot de passe passerait en clair) :

1. Dans cPanel, **« Statut du certificat SSL/TLS »** : coche ton domaine, clique sur **« Exécuter AutoSSL »**, attends 1 à 2 minutes.
2. Vérifie que `https://ton-domaine/` s'ouvre avec le cadenas (une page d'erreur « introuvable » est normale tant que le ZIP n'est pas envoyé : seul le cadenas compte).
3. Dans **« Domaines »**, active **« Forcer la redirection HTTPS »** pour ce domaine. Vérifie ensuite que `http://…` (sans « s ») renvoie bien vers `https://`.
4. Si l'option n'existe pas dans ton cPanel : après l'étape 3, ouvre `public/.htaccess` et retire le `#` des trois lignes « Redirection HTTP → HTTPS » (sous « Redirection HTTP → HTTPS (DÉSACTIVÉE) »).

## 3. Envoyer et extraire le ZIP (3 minutes)

Dans cPanel, **« Gestionnaire de fichiers »** (active **« Afficher les fichiers cachés »** dans ses Paramètres : le `.htaccess` doit être visible) :

1. Va dans le bon dossier :
   - montage recommandé (sous-domaine ou domaine principal) : à côté de `public_html`, crée le dossier **`webhook`** et ouvre-le ;
   - montage de repli : ouvre la racine du domaine (ex. `public_html/webhook`, ou `public_html` pour le domaine principal).
2. Clique sur **Téléverser** et choisis `discord-webhook-messages-v1.0.0.zip`.
3. Reviens au gestionnaire, clique-droit sur le ZIP > **Extraire** (« Extract »), puis valide.
4. Vérifie que tu vois `public`, `src`, `config`, `database`, `storage`, `vendor`.
5. Supprime le fichier ZIP.

Si tu as choisi le montage recommandé et que le dossier `webhook/public` n'existait pas à l'étape 2, retourne dans **« Domaines »** pour vérifier que la racine du document est bien `webhook/public`.

## 4. Lancer l'installation (4 minutes)

1. Ouvre **`https://ton-domaine/install.php`** (dans un sous-dossier : `https://ton-domaine/webhook/install.php`).
2. Suis les **6 étapes**. L'écran explique chaque point :
   1. **Vérifications** de l'hébergement (PHP, extensions, droits, HTTPS). Rouge = à corriger (voir « D. En cas d'écran rouge ») ; orange = utilisable.
   2. **Base de données** : serveur `localhost`, puis nom de la base, utilisateur et mot de passe notés à l'étape 1.
   3. **Création des tables.**
   4. **Clé de chiffrement et configuration** : générées et écrites pour toi (`config/config.local.php`). Un auto-test vérifie que ce fichier n'est pas lisible depuis Internet.
   5. **Informations légales** : ton nom (ou pseudonyme) d'éditeur et une adresse de contact. Ils s'afficheront dans les mentions légales, la politique de confidentialité et la page Contact. Vérifie-les bien : ce sont tes coordonnées publiques.
   6. **Verrouillage** : l'installeur se bloque tout seul.
3. À la fin, ouvre la page d'accueil : tu dois voir l'**éditeur de message** et **« Version 1.0.0 »** en bas de page, avec les liens Mentions légales, Confidentialité, CGU et Contact.

## 5. Supprimer install.php et sauvegarder (1 minute)

1. Dans le gestionnaire de fichiers, ouvre `public/` (montage de repli : `public/` dans le dossier du domaine) et **supprime `install.php`**. Il refuse déjà de se relancer, mais il ne sert plus à rien.
2. **Télécharge une copie de `config/config.local.php`** et garde-la en lieu sûr, hors du site. Elle contient la clé qui chiffre les liens de webhook : sans elle, les webhooks enregistrés seraient perdus. Ne la partage jamais.

---

# B. Mettre à jour depuis la v0.6

Tu as déjà installé la v0.6 ? Pas besoin de tout refaire, et **rien n'est perdu**. Tout se fait dans cPanel.

**Avant de commencer (5 minutes, obligatoire à faire une fois)**
1. Dans **phpMyAdmin**, choisis ta base, onglet **« Exporter »**, puis **Exécuter** : un fichier `.sql` est téléchargé. Garde-le.
2. Dans le gestionnaire de fichiers, **télécharge une copie** de `config/config.local.php`. Garde-la avec l'export.

**La mise à jour**
1. Téléverse **seulement** `discord-webhook-messages-v1.0.0-mise-a-jour.zip` dans le dossier de ton installation (celui qui contient `public`, `src`, `config`…), puis **Extraire** en acceptant de **remplacer** les fichiers.
2. **Ne relance pas `install.php`** : cette archive ne le contient pas.
3. Supprime le ZIP.
4. Ouvre la page d'accueil (si l'ancienne page s'affiche, recharge sans le cache). Tu dois voir **Version 1.0.0** en bas de page et les liens légaux.
5. **Vérifie tes informations légales** : ouvre **Mentions légales** et **Contact** en bas de page ; ton nom et ton adresse (bouton ✉) doivent apparaître. Si l'adresse apparaît en texte (« l'adresse de contact de l'éditeur… ») parce qu'elle contient `?`, `&`, `=` ou `%`, ou si tu veux changer une valeur : dans **phpMyAdmin**, table `settings`, clique sur **Modifier** sur la ligne `contact_email` (ou `publisher_name`) et remplace la valeur par une adresse simple (lettres, chiffres, `.` `_` `+` `-` avant le `@`).

**Ce qui est conservé, et pourquoi**
- **Ta configuration et ta clé de chiffrement** : l'archive ne contient **ni `config/config.local.php`, ni `install.php`, ni le dossier `storage/`**. Ces fichiers ne sont donc ni remplacés ni effacés (les fichiers de `storage/` et de `public/uploads/` ne sont jamais touchés).
- **Ta base de données** : comptes, webhooks et messages enregistrés sont conservés. Si la base doit évoluer, le site le fait **tout seul** au premier chargement, sans rien supprimer. Si ce premier chargement affiche une erreur, recharge la page une fois.
- **Ton brouillon** : retrouvé tel quel dans ton navigateur (sauf le lien du webhook et les fichiers joints, jamais gardés).

**Attention aux `.htaccess`** : l'archive remplace les fichiers `.htaccess` (à la racine et dans `public/`). Si tu avais décommenté la redirection HTTPS dans `public/.htaccess`, refais-le. Avec l'option cPanel « Forcer la redirection HTTPS », il n'y a rien à refaire.

**Si quelque chose ne va pas** : le site affiche un message clair en français. Remets la copie de `config.local.php` gardée plus haut, ou demande de l'aide. Revenir à la v0.6 est possible mais déconseillé.

**Depuis une version plus ancienne (v0.1 à v0.5)** : même marche à suivre avec la même archive « mise à jour » ; la base passe toute seule aux versions successives. Fais l'export phpMyAdmin d'abord.

**Mises à jour suivantes** : même marche à suivre, avec l'archive `…-mise-a-jour.zip` de la nouvelle version.

---

# C. Conseil : protéger un site de test par mot de passe

Pour un site de test que personne d'autre ne doit voir : cPanel → **« Confidentialité des répertoires »**, choisis le dossier racine du domaine (`webhook/public`), coche la protection et crée un identifiant. Le navigateur demandera alors ce mot de passe avant d'afficher le site.

- L'auto-test de l'étape 4 de l'installeur affiche alors des points orange, non bloquants : c'est normal, il ne peut pas se connecter lui-même.
- Retire la protection avant de rendre le site public. Depuis la v1.0, le site **peut être indexé par les moteurs de recherche** : protège-le tant qu'il est en test.
- Ne protège pas un dossier au-dessus de `public/` en montage recommandé : cela n'aurait aucun effet sur le site.

# Réinstaller un site de test

À utiliser seulement sur un **site de test** : tu perds les réglages enregistrés. Une fois installé, `install.php` se verrouille ; pour le rouvrir volontairement :

1. Dans **phpMyAdmin**, choisis ta base, ouvre la table `settings`, puis **vide-la** (onglet « Vider ») ou supprime seulement la ligne `installed_at`. Tant que cette ligne existe, le site reste verrouillé.
2. Dans le gestionnaire de fichiers, supprime **`storage/install.lock`**, **`storage/app-key.php`** (la copie de secours de la clé) et **`config/config.local.php`**. Les webhooks enregistrés avant deviendraient illisibles avec la nouvelle clé : vide aussi les tables `webhooks` et `messages` si tu veux repartir de zéro.
3. Renvoie **`public/install.php`** depuis l'archive complète (celle de l'installation, pas l'archive « mise à jour », qui ne le contient pas). Pense à cocher l'affichage des fichiers cachés si besoin.
4. Ouvre `install.php` dans ton navigateur et refais l'installation depuis le début (étape 4). N'oublie pas de le supprimer ensuite (étape 5).

# D. En cas de problème, et écran rouge dans install.php

**Un écran rouge dans l'étape 1 de `install.php`** veut dire qu'il manque un prérequis. L'installeur te dit lequel :

- **Version de PHP trop ancienne** : dans cPanel > **« Sélectionner la version de PHP »**, choisis **PHP 8.5** (8.2 minimum), enregistre, puis recharge `install.php`.
- **Extension `pdo_mysql` ou `sodium` manquante** : dans le même écran, onglet **Extensions**, coche-les, puis recharge.
- **`config/` ou `storage/` non inscriptible** : dans le gestionnaire de fichiers, clique-droit sur le dossier > **Permissions** > mets **755** (ou 775), puis recharge.
- Rien ne se corrige ? Ne force rien : note le texte exact de l'écran (sans mot de passe) et demande de l'aide.

**Autres cas**

- **Page blanche ou erreur 500** : même vérification de la version de PHP et des extensions.
- **« Connexion à la base refusée »** (étape 2) : l'utilisateur n'a pas été ajouté à la base avec tous les privilèges (étape 1.3), ou le nom saisi n'a pas son préfixe cPanel, ou le mot de passe est faux. Rien n'est écrit tant que la connexion échoue : corrige et recommence.
- **« Fichiers lisibles depuis le web » (étape 4)** : la racine du domaine ne pointe pas sur `public/` et le `.htaccess` du projet est absent. Renvoie-le (fichiers cachés !) ou règle la racine du domaine sur `webhook/public`.
- **Recommencer une installation interrompue** : supprime `config/config.local.php` (et `storage/install.lock` s'il existe) dans le gestionnaire de fichiers, puis rouvre `install.php`. Si l'étape 6 (verrouillage) avait déjà commencé, la base peut contenir une ligne `installed_at` qui garde le site verrouillé : dans **phpMyAdmin**, ouvre la table `settings` et supprime cette ligne (ou vide la table) avant de rouvrir `install.php`.
- **« Ce site est déjà installé »** en rouvrant `install.php` : normal, c'est le verrou. Supprime le fichier.
- **Empreinte du ZIP** : le fichier `.sha256` fourni permet de vérifier que le ZIP n'a pas été altéré (facultatif).
