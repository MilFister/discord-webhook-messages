# Documentation d'administration — Discord Webhook Messages v1.0.0

*Pour MilFister. Ce document explique comment faire tourner, mettre à jour, sauvegarder et surveiller le site. Il ne contient aucun mot de passe ni aucune clé : ceux-ci vivent dans la configuration du serveur, jamais dans le dépôt.*

Le mode d'emploi pas à pas pour installer à la main avec cPanel est `INSTALLATION.md` (à la racine). Ce document-ci est la vue d'ensemble de l'administration.

---

## 1. Ce qu'il faut pour faire tourner le site

### PHP

| Point | Valeur |
|---|---|
| Version | **PHP 8.5** (celle du compte o2switch ; l'aperçu MilForge fait foi). Le code déclare PHP 8.2 au minimum (`composer.json`), mais seul 8.5 est testé. |
| Extensions obligatoires | `pdo_mysql`, `sodium`, `json`, `mbstring` (`install.php` les vérifie à l'étape 1) |
| Réglages | `public/.user.ini` fixe `display_errors = Off`, `log_errors = On` et les options de session (`use_strict_mode`, cookie `HttpOnly`, `SameSite=Strict`). Rien à régler à la main. |
| Composer | Les dépendances PHP passent par Composer (`composer.json` et `composer.lock` sont suivis, `vendor/` est ignoré par git). Le projet n'a aucun paquet de production : `vendor/` ne contient que l'autoloader. `composer install --no-dev --optimize-autoloader` doit tout de même être lancé à chaque livraison. |

### Serveur web

Apache ou LiteSpeed (o2switch) avec `.htaccess` actif. Les règles de sécurité en dépendent : refus des dossiers internes (`config/`, `src/`, `vendor/`, `storage/`, `database/`, `docs/`, `tests/`), en-têtes (CSP, `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) et redirection HTTP vers HTTPS. **Sans `.htaccess`, ces protections disparaissent** (c'est le cas de `php -S`, utilisé seulement pour les essais de l'atelier).

La racine web est `public/`. Le site marche à la racine d'un domaine comme dans un sous-dossier (liens relatifs ; la variable `MILFORGE_BASE_PATH`, si elle existe, donne le chemin de base).

### HTTPS

Obligatoire en production (sans lui, un mot de passe passerait en clair). Les cookies de session sont marqués `Secure` dès que la page est servie en HTTPS.

### Base de données MariaDB

- Schéma : `database/schema.sql`. **Rejouable sans erreur** (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`) : on peut l'appliquer à chaque livraison.
- Tables : `settings`, `users`, `webhooks`, `messages`, `login_attempts`, `signup_attempts`, `tracked_messages`.
- Le site fait aussi évoluer la base tout seul au premier chargement après une mise à jour (`SchemaMigrator`), sans rien supprimer.

### Variables de connexion

Le site lit la base dans cet ordre :

1. **Variables d'environnement**, lues par `getenv()` : `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` (et `DB_PORT`, facultative, 3306 par défaut). Dès que `DB_NAME` est définie et non vide, **tout** le bloc base vient de l'environnement. C'est ce que fournit l'aperçu MilForge, et la configuration de production quand elle passe par là.
2. Sinon, le bloc `db` de `config/config.local.php` (fichier écrit par `install.php`, ignoré par git, jamais livré).
3. Sinon, la base est « non configurée » : le site répond 503 sur les routes de compte, sans planter.

Le modèle `config/config.example.php` ne contient que des valeurs factices. `install.php` n'accepte que `localhost` comme serveur de base (base locale o2switch). Dans l'environnement, `DB_HOST` peut valoir autre chose si l'hébergeur le fournit.

### Clé de chiffrement

Les liens de webhook enregistrés sont chiffrés (`sodium_crypto_secretbox`) avec une clé de 32 octets, générée par `install.php`. Elle n'est **jamais** dans git ni dans l'environnement. Elle est écrite à deux endroits :

- `config/config.local.php` (clé `app.key`) ;
- une copie de secours `storage/app-key.php`, lue si la première manque.

**Sans cette clé, les webhooks enregistrés sont définitivement illisibles.** Le site refuse alors de chiffrer ou déchiffrer (erreur 503 claire) et ne génère jamais de nouvelle clé en silence.

### Tâches planifiées

**Aucune.** Il n'y a pas de cron à créer. Les purges sont « paresseuses » : elles se déclenchent à l'ouverture du site (appel de la route `moi`), au plus une fois par 24 h :

| Purge | Règle | Mécanisme |
|---|---|---|
| Comptes inactifs | supprimés après **24 mois** sans connexion, avec leurs webhooks, messages et messages suivis (suppression en cascade) | créneau réservé dans `settings` |
| Journaux techniques | `storage/logs/php-AAAA-MM-JJ.log`, un fichier par jour, effacé à 89 jours | fichier témoin `storage/logs/.derniere-purge` |
| Essais de connexion et d'inscription | 24 h et 48 h | à chaque écriture dans ces tables |

Conséquence : si personne n'ouvre le site, rien n'est purgé ; la première visite rattrape le retard. Le site n'a pas d'e-mail : un compte inactif est supprimé **sans message préalable** (les textes légaux l'annoncent).

---

## 2. Installation et mise à jour

### Chaîne de livraison MilForge

Pour chaque livraison, MilForge :

1. envoie le site par **rsync** vers l'hébergeur ;
2. lance **Composer** (`composer install --no-dev --optimize-autoloader`) sur le serveur ;
3. applique **`database/schema.sql`** sur la base.

Ce que la livraison **n'envoie pas** : `docs/`, `tests/`, `frontend/` (sources de l'interface), `scripts/`. Ce qu'elle **ne touche jamais** : `storage/`, `public/uploads/`, `config/config.local.php`. Elle ajoute et remplace des fichiers ; elle n'efface pas ces emplacements.

L'interface est déjà compilée dans `public/assets/` et suivie par git : il n'y a pas de compilation à faire sur le serveur.

### Première installation

1. Créer la base MariaDB et son utilisateur (tous les privilèges sur cette base) ; sur o2switch, noms préfixés par l'identifiant cPanel.
2. Activer HTTPS (AutoSSL) et, de préférence, régler la racine du domaine sur `<dossier>/public` (montage recommandé). Montage de repli : le `.htaccess` racine renvoie tout vers `public/`.
3. Livrer les fichiers.
4. Ouvrir `https://<domaine>/install.php` et suivre les 6 étapes : vérifications, base, création des tables, clé et configuration (avec auto-test d'exposition des fichiers), **informations légales** (nom d'éditeur et adresse de contact), verrouillage.
5. Supprimer `public/install.php` (l'installeur tente de le faire seul ; il refuse de toute façon de se relancer une fois verrouillé) et **sauvegarder `config/config.local.php`** hors du site.

Si la base vient des variables `DB_*`, `config.local.php` est écrit sans bloc `db` : il ne contient alors que la clé et le chemin de base.

Le verrou d'installation est double : `storage/install.lock` **et** la ligne `installed_at` de la table `settings`. Une seule suffit à refuser une réinstallation.

### Mise à jour

1. **Sauvegarde d'abord** (voir § 3).
2. Livraison habituelle (rsync, Composer, schéma). `config.local.php`, `storage/` et `public/uploads/` restent en place.
3. Au premier chargement, le site complète la base si besoin. Si ce premier chargement affiche une erreur, recharger une fois.
4. Vérifier : le numéro de version en bas de page (« Version 1.0.0 ») et les pages Mentions légales et Contact (nom et adresse de l'éditeur).

Les archives ZIP de `INSTALLATION.md` (installation complète et « mise à jour », sans `install.php`) servent à la voie manuelle par cPanel. Les mises à jour depuis la v0.1 à la v0.6 passent toutes par la même archive : la base monte toute seule de version.

### Réinstaller un site de test (jamais en production)

Vider la table `settings` (ou supprimer la ligne `installed_at`), supprimer `storage/install.lock`, `storage/app-key.php` et `config/config.local.php`, renvoyer `install.php`. Les webhooks enregistrés avant deviennent illisibles avec la nouvelle clé. Détail dans `INSTALLATION.md`.

---

## 3. Sauvegarde et restauration

### Ce qu'il faut sauvegarder

| Élément | Pourquoi | Remarque |
|---|---|---|
| **La base de données** (export SQL complet) | comptes, webhooks chiffrés, messages enregistrés, messages suivis, informations légales (`settings`) | phpMyAdmin > Exporter, ou `mysqldump`. Les liens de webhook y sont chiffrés. |
| **`storage/`** | `app-key.php` (copie de la clé), `install.lock`, journaux, sessions | Les sessions et journaux ne sont pas critiques ; `app-key.php` et `install.lock` le sont. |
| **`public/uploads/`** | fichiers déposés par les visiteurs | **Vide en v1.0** : les fichiers joints partent directement vers Discord et ne sont jamais stockés. À sauvegarder quand même si une version future s'en sert. |
| **`config/config.local.php`** | clé de chiffrement, accès à la base | Fichier secret : le garder hors du site, avec la sauvegarde de la base, et **dans le même lieu sûr que l'export**. Sans lui, un export de base ne permet pas de relire les webhooks. |

Le code n'a pas besoin d'être sauvegardé : il se reconstruit depuis le dépôt et la livraison. Le brouillon d'un utilisateur vit dans son navigateur, pas chez nous.

Fréquence conseillée : une sauvegarde avant chaque mise à jour, puis régulièrement (hebdomadaire, ou selon l'usage). Les sauvegardes contiennent des données personnelles (identifiants, mots de passe hachés, liens de webhook chiffrés) : les conserver hors du site, avec un accès restreint, et les supprimer quand elles ne servent plus.

### Restaurer

1. Remettre le site : livraison normale (fichiers, Composer).
2. Recréer une base vide et son utilisateur si besoin, puis **importer l'export SQL**. Rejouer `database/schema.sql` ensuite est sans danger.
3. Remettre **`config/config.local.php`** (ou définir les variables `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` si la base vient de l'environnement) et **`storage/app-key.php`** et `storage/install.lock`.
4. Remettre le contenu de `public/uploads/` s'il y en a.
5. Vérifier : la page d'accueil s'ouvre, la route d'état (`api/index.php/etat`) indique `installed: true` et la base `ok`, une connexion de test fonctionne, et un webhook enregistré s'ouvre (sinon la clé ne correspond pas : le site signale `encryption_key_mismatch`).

Si la clé est définitivement perdue : les comptes, messages et messages suivis restent utilisables, mais les webhooks enregistrés sont perdus. Chaque utilisateur doit les saisir de nouveau.

---

## 4. Accès d'administration

**Le site n'a pas d'interface d'administration, pas de compte administrateur et aucun mot de passe prévu par défaut.** Les comptes du site sont ceux des utilisateurs (identifiant et mot de passe, sans e-mail) : aucun ne donne de pouvoir sur les autres. Tout se fait par l'hébergeur :

| Besoin | Où |
|---|---|
| Fichiers, droits, ZIP | cPanel > Gestionnaire de fichiers |
| Base de données (export, correction d'une ligne `settings`) | cPanel > phpMyAdmin |
| Version de PHP et extensions | cPanel > Sélectionner la version de PHP |
| Certificat et redirection HTTPS | cPanel > Statut du certificat SSL/TLS, Domaines |
| Journaux d'erreurs du site | `storage/logs/php-AAAA-MM-JJ.log` |
| Protéger un site de test | cPanel > Confidentialité des répertoires |
| Informations légales (nom, adresse de contact) | table `settings`, lignes `publisher_name` et `contact_email`, bouton **Modifier** (jamais « Insérer » : la clé `name` est primaire) |

Les identifiants cPanel, MariaDB et le mot de passe d'un éventuel accès SSH ne sont **ni dans ce dépôt ni dans cette documentation** : ils restent chez MilFister et dans la configuration de MilForge. Il n'y a pas de récupération de mot de passe (pas d'e-mail) : un utilisateur qui l'a perdu ne peut pas retrouver son compte. L'administrateur peut supprimer sa ligne dans la table `users` (ses webhooks, messages et messages suivis partent avec, par cascade) pour qu'il en recrée un.

---

## 5. Points de vigilance

1. **La clé de chiffrement** : à sauvegarder dès l'installation, et à chaque fois que la configuration change. Ne jamais la coller dans un message, un ticket ou le dépôt.
2. **`install.php`** : à supprimer après l'installation. Vérifier qu'il répond 403 (ou 404) une fois le site installé.
3. **Les `.htaccess`** : une livraison les remplace ; si la redirection HTTPS avait été décommentée à la main dans `public/.htaccess`, il faut la refaire (inutile avec l'option cPanel « Forcer la redirection HTTPS »). Après toute mise en ligne, relancer `tests/securite/verifier-exposition.sh` (sans `--avant-installation`) contre le site réel : tout doit être vert.
4. **Le site est indexable depuis la v1.0** (plus de `X-Robots-Tag`, `robots.txt` exclut seulement `api/` et `install.php`). Un site de test doit être protégé par mot de passe.
5. **Les purges dépendent des visites** (pas de cron) : sur un site peu visité, les suppressions de comptes inactifs et de journaux peuvent attendre la prochaine ouverture.
6. **Données personnelles** : le site garde des identifiants, des mots de passe hachés (Argon2id), des empreintes d'IP hachées (jamais l'IP en clair), des liens de webhook chiffrés. En cas de fuite possible (accès non autorisé à la base, à `storage/` ou à `config.local.php`) : suivre la procédure du `docs/legal/registre-des-traitements.md` (notification à la CNIL sous 72 h, changement de clé, déconnexion de tous les comptes en vidant `storage/sessions/`).
7. **Fichiers des visiteurs** : en v1.0, aucun n'est stocké. Si `public/uploads/` est un jour utilisé, il doit refuser l'exécution de PHP.
8. **Textes légaux** : rédigés par l'équipe, **ils doivent être relus par un professionnel avant le lancement public**. Les coordonnées d'o2switch des mentions légales sont à comparer avec ses mentions publiques.
9. **Discord** : le site appelle Discord depuis le navigateur de l'utilisateur ; le serveur ne relaie pas les envois. Si Discord changeait ses règles (CORS, limites), le plan B par PHP est décrit dans `docs/rapports/lot-0-tests-discord.md`. Les limites Discord sont regroupées dans `frontend/src/discord/limits.js`.
10. **Gel de version** : le code est gelé ; un défaut mineur trouvé pendant la recette est noté dans `docs/recette/apres-recette.md` et traité après. Le code ne se rouvre que pour la sécurité, une perte de données ou un critère d'acceptation.
11. **Quotas par compte** : 50 webhooks, 200 messages enregistrés (64 Ko chacun), 100 messages suivis. Limites anti-abus : 5 échecs de connexion par quart d'heure, 5 inscriptions par IP sur 24 h.
