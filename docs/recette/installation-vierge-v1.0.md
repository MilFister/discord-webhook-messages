# Test d'installation vierge — v1.0.0

*12 décembre 2026 — atelier MilForge (PHP 8.5.4, `php -S`, sans MariaDB ni Apache)*

## Méthode

1. Archive complète `discord-webhook-messages-v1.0.0.zip` construite par `scripts/construire-archive.sh` (et non le dépôt de travail), extraite dans un dossier temporaire neuf, hors du dépôt.
2. Contrôle de départ : pas de `config/config.local.php` (seul `config.example.php` est présent), `storage/` ne contient que `.gitkeep` et `.htaccess`.
3. `composer install --no-dev` depuis `composer.lock` : « Nothing to install » (le `vendor/` de l'archive est déjà conforme au verrou).
4. `public/` servi par `php -S 127.0.0.1` (PHP 8.5.4), puis parcours d'`install.php` par requêtes HTTP (cookies de session, jeton CSRF).
5. `tests/securite/verifier-exposition.sh --avant-installation` lancé contre ce serveur.

L'archive complète contient bien `public/install.php`, `public/licences.txt`, `VERSION` à 1.0.0, et ni `config.local.php`, ni `docs/`, `tests/`, `frontend/`, `scripts/`, ni contenu de `storage/` ou `public/uploads/`. L'archive « mise à jour » n'a pas `install.php`.

## Vérifié

- **Page d'accueil et robots** : la page d'accueil répond 200 ; `robots.txt` autorise l'indexation sauf `/api/` et `/install.php` ; aucune balise `meta robots` dans la page publique ; l'installeur garde son `meta robots noindex`.
- **Route `etat`** (sans installation) : version `1.0.0`, `installed: false`, base « non configurée », réponse 200 sans erreur. **Route `legal`** : chaînes vides, 200.
- **Étape 1 d'`install.php`** (critère 23, prérequis) : PHP 8.5, `pdo_mysql`, `sodium`, JSON, `mbstring`, `storage/` et `config/` inscriptibles, dossier de configuration hors du site public : tout en vert ; HTTPS en orange non bloquant (adresse locale), avec le texte d'explication.
- **Étape 2, accès à la base erronés** (critère 23) : l'étape 1 passe (redirection 303), puis le test de connexion échoue avec un message clair en français (« Le serveur de base de données ne répond pas… »), sans planter ; l'adresse `127.0.0.1` est aussi refusée (seul « localhost » est accepté). Le mot de passe saisi n'est ni affiché, ni renvoyé dans le formulaire, ni écrit dans le journal ou dans les sessions ; aucun `config.local.php` n'est créé.
- **Exposition** (`verifier-exposition.sh --avant-installation`) : les POST d'écriture sans jeton reçoivent **503** (comptes indisponibles avant installation), les POST venus d'un autre site **403**, les méthodes interdites **405**, le type `text/plain` **415**, `OPTIONS` **405** ; aucune erreur d'API ne fuit. Les fichiers internes sont « renvoyés vers l'accueil » (non exposés) par `php -S`.
- **Archives** : contenu relu (voir plus haut) ; contrôle final automatique par `scripts/livrer.sh`.

## Pas pu être vérifié ici

L'atelier n'a pas de base MariaDB (aucune variable `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` n'était définie) ni d'Apache. Donc :

- **Installation complète** (étapes 3 à 6 : création des tables, écriture de `config.local.php`, auto-test d'exposition, saisie des informations légales, verrou) : **à vérifier sur l'aperçu MilForge**, où la base est fournie. À contrôler : pages légales avec les valeurs saisies (`api/?route=legal`), verrou (`install.php` répond 403 après installation, critère 24), purge à l'ouverture du site.
- **Les cinq points rouges de `verifier-exposition.sh`** : `.htaccess` et `.user.ini` servis tels quels, et en-têtes CSP, `nosniff`, `Referrer-Policy` et `Permissions-Policy` absents de la page d'accueil. C'est attendu : ces règles vivent dans `public/.htaccess`, que `php -S` ignore. Le script est à relancer **sans** `--avant-installation` sur l'aperçu puis sur o2switch (Apache/LiteSpeed), où tout doit être vert.
- **Redirection HTTP vers HTTPS**, AutoSSL et « Forcer la redirection HTTPS » : cPanel uniquement.
- **Montage recommandé et montage de repli** sur o2switch, **domaine principal et sous-domaine**, et **la durée de moins de 15 minutes** en suivant seulement `INSTALLATION.md` (critère 22) : à chronométrer sur un hébergement vierge, par MilFister.
- **Mise à jour v0.6 vers v1.0** sur un vrai site (critère 25), et vérification des informations légales déjà présentes, avec modification éventuelle des lignes `publisher_name` et `contact_email` de `settings` par « Modifier », jamais par insertion (étape B.5 du mode d'emploi).
- Le refus d'une base erronée a été vu avec un serveur absent (« localhost » sans service). Le cas « serveur présent, mauvais mot de passe » ne s'est pas présenté : à voir sur l'aperçu.
