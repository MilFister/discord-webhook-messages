# Installer Discord Webhook Messages (v0.4)

Durée : **moins de 15 minutes**, si ton sous-domaine existe déjà et que son HTTPS est actif.
Tu n'as rien à installer sur ton ordinateur ni sur ton téléphone : tout se fait dans cPanel et dans le navigateur.

**Ce qu'il te faut** : l'accès à cPanel (o2switch), le fichier `discord-webhook-messages-v0.4.0.zip`.

---

## 1. Créer la base de données

Dans cPanel, rubrique **« Bases de données MySQL »** :

1. **Créer une base** : donne-lui un nom (ex. `test`). cPanel ajoute ton préfixe : note le nom **complet** (ex. `moncompte_test`).
2. **Créer un utilisateur** : choisis un nom (ex. `test`) et un mot de passe **long** (utilise « Générer un mot de passe »). Note le nom **complet** de l'utilisateur et le mot de passe.
3. **Ajouter l'utilisateur à la base** : choisis l'utilisateur et la base, clique sur **Ajouter**, puis coche **« TOUS LES PRIVILÈGES »** et **Enregistrer**.

Garde ces trois informations sous la main : nom de la base, utilisateur, mot de passe. L'adresse du serveur de base est `localhost`.

## 2. Préparer le sous-domaine de test

Dans cPanel, rubrique **« Domaines »** (ou « Sous-domaines ») :

1. **Créer** le sous-domaine, par exemple `test.ton-domaine.fr`.
2. Dans **« Racine du document »**, deux cas :
   - **Montage recommandé** : saisis `webhook/public` (le dossier `public` du projet, qui n'existe pas encore : cPanel le crée ou l'accepte). Le code et la configuration restent alors **hors du site public**.
   - **Montage de repli**, si cPanel impose la racine (ex. `public_html/test`) : laisse-la telle quelle. À l'étape 3, tu décompresseras le ZIP **directement dans ce dossier**. Le fichier `.htaccess` du projet renvoie alors tout vers `public/` et bloque le reste.

## 3. Envoyer et décompresser le ZIP

Dans cPanel, **« Gestionnaire de fichiers »** :

1. Va dans le dossier voulu :
   - montage recommandé : à côté de `public_html`, crée le dossier **`webhook`** et ouvre-le ;
   - montage de repli : ouvre le dossier racine du sous-domaine (ex. `public_html/test`).
2. Clique sur **Téléverser** et choisis `discord-webhook-messages-v0.4.0.zip`.
3. Reviens au gestionnaire, clique-droit sur le ZIP > **Extraire** (« Extract »), puis valide.
4. Vérifie que tu vois bien `public`, `src`, `config`, `database`, `storage`, `vendor`.
5. Supprime le fichier ZIP (il n'est plus utile).

> Si tu ne vois pas le fichier `.htaccess`, active **« Afficher les fichiers cachés »** dans les **Paramètres** du gestionnaire. Il doit être présent à la racine du projet **et** dans `public/`.

## 4. Activer le HTTPS

Dans cPanel, **« Statut du certificat SSL/TLS »** : choisis ton sous-domaine, clique sur **« Exécuter AutoSSL »** (Let's Encrypt), attends 1 à 2 minutes, puis vérifie que `https://test.ton-domaine.fr/` s'ouvre avec le cadenas.

## 5. Lancer l'installation

1. Ouvre **`https://test.ton-domaine.fr/install.php`**.
2. Suis les **6 étapes**. L'écran t'explique chaque point :
   1. **Vérifications** de l'hébergement (PHP, extensions, droits, HTTPS). Rouge = à corriger ; orange = utilisable.
   2. **Base de données** : serveur `localhost`, puis nom de la base, utilisateur et mot de passe notés à l'étape 1. La connexion est testée.
   3. **Création des tables.**
   4. **Clé de chiffrement et configuration** : générées et écrites pour toi (`config/config.local.php`). Un auto-test vérifie que ce fichier n'est pas lisible depuis Internet.
   5. **Pages légales** : ton nom ou pseudonyme d'éditeur et une adresse de contact.
   6. **Verrouillage** : l'installeur se bloque tout seul.
3. À la fin, ouvre la page d'accueil : tu dois voir l'**éditeur de message** et **« Version 0.4.0 »** en bas de page. La page d'accueil n'affiche plus l'état de la base ; pour la vérifier, ouvre `api/index.php?route=etat` à la suite de l'adresse du site.

## 6. Supprimer install.php

Dans le gestionnaire de fichiers, ouvre `public/` (montage de repli : `public/` dans le dossier du sous-domaine) et **supprime `install.php`**. Il refuse déjà de se relancer, mais il ne sert plus à rien.

---

## Mettre à jour depuis la v0.3

Tu as déjà installé la v0.3 ? Pas besoin de tout refaire.

1. Téléverse **seulement** `discord-webhook-messages-v0.4.0-mise-a-jour.zip` dans le dossier de ton installation, puis **Extraire** en acceptant de **remplacer** les fichiers.
2. **Ne relance pas `install.php`** : cette archive ne le contient pas. **La base de données ne change pas** dans cette version (son fichier est identique à celui de la v0.3).
3. Ta configuration et tes données sont conservées.
4. Recharge la page d'accueil (si l'ancienne page s'affiche, recharge sans le cache) : tu dois voir **Version 0.4.0** en bas de page.
5. **Ton brouillon est repris** : texte, nom, avatar et embeds écrits en v0.3 sont retrouvés sur l'appareil. Le lien du webhook n'est jamais gardé : il faut le recoller. Les fichiers joints ne sont jamais gardés non plus.

## Mettre à jour depuis la v0.2

Tu es resté en v0.2 ? Même chose, avec la dernière archive.

1. Téléverse **seulement** `discord-webhook-messages-v0.4.0-mise-a-jour.zip` dans le dossier de ton installation, puis **Extraire** en acceptant de **remplacer** les fichiers.
2. **Ne relance pas `install.php`** : cette archive ne le contient pas. La base de données ne change pas.
3. Ta configuration et tes données sont conservées.
4. Recharge la page d'accueil : tu dois voir **Version 0.4.0** en bas de page.
5. **Ton brouillon est repris** : le texte, le nom et l'avatar écrits en v0.2 sont retrouvés, avec une liste d'embeds vide.

## Mettre à jour depuis la v0.1

Tu es resté en v0.1 ? Même chose, avec la dernière archive.

1. Téléverse `discord-webhook-messages-v0.4.0-mise-a-jour.zip` dans le dossier de ton installation, puis **Extraire** en acceptant de **remplacer** les fichiers.
2. **Ne relance pas `install.php`** : cette archive ne le contient pas.
3. Ta configuration et tes données sont conservées.
4. Recharge la page d'accueil : tu dois voir **Version 0.4.0** en bas de page.

## Mettre à jour plus tard

1. **Conseillé** : exporte la base dans **phpMyAdmin** (onglet « Exporter »).
2. Téléverse l'archive **`…-mise-a-jour.zip`** dans le même dossier que ton installation, puis **Extraire** et accepte de **remplacer** les fichiers existants.
3. Cette archive ne contient **ni `install.php`, ni configuration, ni dossier `storage/`** : ta configuration et tes données ne sont pas touchées. Si la base doit évoluer, elle est mise à jour automatiquement.
4. Supprime le ZIP. Recharge la page d'accueil : la nouvelle version s'affiche en bas.

> **Attention aux `.htaccess`** : l'archive de mise à jour remplace les fichiers `.htaccess` (à la racine et dans `public/`). Si tu avais modifié à la main `public/.htaccess` pour forcer la redirection HTTPS, cette modification disparaît à la mise à jour. Le plus simple : utilise l'option « Forcer la redirection HTTPS » de cPanel (rubrique « Domaines »), qui n'est pas touchée par les mises à jour.

## Réinstaller un site de test

À utiliser seulement sur un **site de test** : tu perds les réglages enregistrés. Une fois installé, `install.php` se verrouille ; pour le rouvrir volontairement :

1. Dans **phpMyAdmin**, choisis ta base, ouvre la table `settings`, puis **vide-la** (onglet « Vider ») ou supprime seulement la ligne `installed_at`. Tant que cette ligne existe, le site reste verrouillé.
2. Dans le gestionnaire de fichiers, supprime **`storage/install.lock`** et **`config/config.local.php`**.
3. Renvoie **`public/install.php`** depuis l'archive complète (celle de l'installation, pas l'archive « mise à jour », qui ne le contient pas). Pense à cocher l'affichage des fichiers cachés si besoin.
4. Ouvre `install.php` dans ton navigateur et refais l'installation depuis le début (étape 5). N'oublie pas de le supprimer ensuite (étape 6).

## En cas de problème

- **Page blanche ou erreur 500** : dans cPanel > « Sélectionner la version de PHP », choisis **PHP 8.5** (8.2 minimum) et vérifie que `pdo_mysql` et `sodium` sont cochées.
- **« Fichiers lisibles depuis le web » (étape 4)** : la racine du domaine ne pointe pas sur `public/` et le `.htaccess` du projet est absent. Renvoie-le (fichiers cachés !) ou règle la racine du domaine sur `webhook/public`.
- **Connexion à la base refusée** : l'utilisateur n'a pas été ajouté à la base avec tous les privilèges (étape 1.3), ou le nom saisi n'a pas son préfixe cPanel.
- **Recommencer une installation interrompue** : supprime `config/config.local.php` (et `storage/install.lock` s'il existe) dans le gestionnaire de fichiers, puis rouvre `install.php`. Si l'étape 6 (verrouillage) avait déjà commencé, la base peut contenir une ligne `installed_at` qui garde le site verrouillé : dans **phpMyAdmin**, ouvre la table `settings` et supprime cette ligne (ou vide la table) avant de rouvrir `install.php`.
- **Empreinte du ZIP** : le fichier `.sha256` fourni permet de vérifier que le ZIP n'a pas été altéré (facultatif).
