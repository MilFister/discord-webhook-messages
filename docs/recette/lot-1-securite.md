# Audit de sécurité — Lot 1 « Lot 0 — Tests navigateur, socle et install.php (v0.1) »

**Périmètre** : `git diff main...HEAD` (66 fichiers) et le reste du dépôt quand c'était utile : `src/`, `public/`, `.htaccess`, `config/`, `database/`, `frontend/`, `scripts/`, `tests/`.
**Vérifications faites** : relecture du code, `npm audit --package-lock-only`, recherche de secrets dans l'historique de la branche, suite `php tests/run.php` sous PHP 8.5.4 (31 réussis, 0 échec, 2 ignorés).

## Verdict

**Sûr** : aucun problème grave ni moyen. Il reste deux points **faibles** dans l'installeur, à corriger une fois.

---

## 1. Injections SQL — RAS
- `Installation::getSetting` et `setSetting` utilisent des requêtes préparées, avec `ATTR_EMULATE_PREPARES => false`.
- `SchemaMigrator` n'exécute que `database/schema.sql`, un fichier du dépôt. Aucune donnée venue du visiteur n'y entre.
- **DSN PDO** : on ne peut pas injecter de paramètre de connexion.
  - Le serveur est limité à une liste fermée : `localhost`, `127.0.0.1`, `::1` ou `DB_HOST`.
  - Le nom de base est filtré par `^[A-Za-z0-9_$-]{1,64}$`, donc pas de `;`.
  - Le port est fixé à 3306.
- `schema.sql` utilise `CREATE TABLE IF NOT EXISTS` : on peut le rejouer sans erreur.

## 2. XSS — RAS
- **Installeur** (`src/Install/views/layout.php`) : toutes les valeurs variables passent par `htmlspecialchars(ENT_QUOTES|ENT_SUBSTITUTE)`. Cela couvre les notices, les champs repris du formulaire, les pages légales, les résultats des contrôles et les liens de l'auto-test. Ce qui n'est pas échappé vient de tableaux internes (icônes, classes) ou du CSS du dépôt.
- **CSP de l'installeur** : `default-src 'none'` (donc aucun script), styles autorisés par un nonce aléatoire de 16 octets.
- **Interface Vue** : interpolation `{{ }}` uniquement, ni `v-html` ni `innerHTML`. `theme-init.js` ne lit dans `localStorage` que trois valeurs autorisées.
- **CSP des fichiers statiques** : sans `unsafe-inline` ni `unsafe-eval`, `connect-src` limité à `'self'` et `https://discord.com`. Un test vérifie que le build respecte cette CSP.

## 3. CSRF, sessions et clics piégés — RAS
- Chaque POST de l'installeur porte un jeton de 32 octets propre à la session, comparé par `hash_equals`. Le cookie est en `SameSite=Strict`.
- **Session** :
  - `use_strict_mode`, cookie seulement, jamais d'identifiant dans l'URL ;
  - cookie `HttpOnly`, et `Secure` en HTTPS ;
  - chemin du cookie filtré par `Request::baseDir()` ;
  - nouvel identifiant à la création, après un test de connexion réussi et après l'écriture de la configuration ;
  - session détruite à la fin de l'installation.
- On ne peut pas sauter d'étape : l'étape demandée est plafonnée à « dernière étape franchie + 1 ».
- **Verrou** (`install.lock` OU `settings.installed_at`) : il est vérifié avant toute session et pour toutes les méthodes. Un installeur verrouillé répond 403 sans formulaire. Une autre session ne peut jamais écraser `config.local.php`.
- `X-Frame-Options: DENY` et `frame-ancestors 'none'` partout.
- L'API (`etat`) est en lecture seule (GET) : pas de CSRF possible.

## 4. Secrets — RAS
- Pas de vrai secret dans le dépôt :
  - `config/config.example.php` ne contient que des valeurs factices et un mot de passe vide ;
  - les valeurs « secrètes » des tests sont factices ;
  - la page `tests/navigateur/discord-webhook.html` fait saisir le webhook dans un champ masqué, accepte seulement les hôtes Discord et masque le jeton dans le compte rendu.
- `config.local.php`, `.env` et `storage/*` sont ignorés par git.
- **Fichier de configuration** :
  - écrit par `var_export()`, donc une valeur saisie ne peut pas devenir du code ;
  - écriture atomique, droits `0600` ;
  - garde `APP_ROOT` : appelé depuis le web, il répond 404 vide ;
  - les accès donnés par l'environnement (`DB_*`) n'y sont jamais recopiés.
- Les journaux expurgent les identifiants (`Database::redact`), et l'API ne journalise que la classe et la ligne de l'erreur.
- `display_errors` est désactivé à la fois dans `bootstrap.php` et dans `.user.ini`.

## 5. Fichiers exposés et droits — RAS
- **Montage recommandé** (racine du domaine sur `public/`) : le code est hors de la racine web.
- **Montage de repli** (racine imposée) : le `.htaccess` racine renvoie tout vers `public/` et refuse :
  - les fichiers cachés ;
  - les dossiers `src`, `config`, `database`, `storage`, `vendor`, `tests`, `docs`, etc. ;
  - les fichiers du projet.
  Les règles `FilesMatch` servent de deuxième défense, même sans `mod_rewrite`.
- `public/.htaccess` refuse tout script PHP autre que `index.php` et `install.php`, ainsi que les extensions sensibles.
- Chaque dossier interne (`src`, `config`, `database`, `storage`, et `storage/sessions` quand l'installeur le crée) a son propre `.htaccess` de refus.
- **Auto-test d'exposition** : il est fait avant d'écrire le moindre secret. Si le fichier de configuration s'avère lisible, il est supprimé aussitôt. L'auto-test ne peut pas servir de relais vers d'autres serveurs (anti-SSRF) : la connexion part toujours vers `SERVER_ADDR`, sans suivre de redirection et en lisant au plus 64 Ko.
- **Archive de livraison** : `docs/`, `tests/`, `frontend/`, `scripts/` et `config.local.php` en sont retirés, et le script vérifie leur absence. L'archive de mise à jour ne contient ni `install.php` ni `storage/`.

## 6. Dépendances — RAS
- **Composer** : aucune dépendance externe, seulement des extensions PHP. `composer.lock` est suivi et `vendor/` ignoré.
- **npm** (outils de build seulement : vue 3.5.47, vite 8.4.2, postcss 8.5.34) : `npm audit` trouve **0 vulnérabilité**. Seuls les fichiers compilés partent chez l'hébergeur.

## 7. Points faibles à corriger (low)

### 7.1 Étape 2 : testeur d'identifiants MySQL sans limite (low)
Tant que le site n'est pas installé, n'importe quel visiteur peut atteindre l'étape 2 et tester sans limite des couples utilisateur / mot de passe sur le MySQL local. Les messages différents selon le code d'erreur (1044, 1045, 1049) révèlent aussi si une base ou un utilisateur existe.

Chez un hébergeur mutualisé, ce MySQL est partagé entre les comptes : l'installeur pourrait servir à attaquer les bases d'autres clients. Le risque est limité à la fenêtre qui précède l'installation, mais il ne coûte presque rien à fermer.

### 7.2 Mots de passe en clair dans les sessions abandonnées (low)
Un parcours abandonné après l'étape 2 laisse dans `storage/sessions/sess_*` les accès à la base saisis, mot de passe compris, en clair. Ces fichiers restent après la fin de l'installation. Ils sont protégés (droits `0600`, `.htaccess`), mais rien ne justifie de les conserver.

## 8. Risques acceptés (pas de correction demandée)
- **Premier arrivé** : un tiers qui ouvre `install.php` avant le propriétaire peut installer le site avec une base locale à lui. C'est un risque connu, prévu au cahier des charges (§ risques) et réduit par plusieurs mesures : base locale seulement, mode d'emploi qui demande d'installer juste après l'envoi des fichiers, configuration jamais écrasée.
- **Installation en HTTP** : sans HTTPS, l'étape 1 affiche un avertissement orange, non bloquant. C'est un choix validé (architecture § 8.6) ; le mot de passe saisi circulerait alors en clair.
- **Route publique `api/?route=etat`** : elle indique la version, l'état d'installation et l'état de la base. Elle peut aussi lancer la mise à jour du schéma, protégée par `GET_LOCK`. C'est voulu par l'architecture § 7.3.
