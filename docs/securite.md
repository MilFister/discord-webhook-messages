# Sécurité du socle — Discord Webhook Messages

*Version 1.0 — 11 décembre 2026 — lot 0 (v0.1). Rédigé par l'équipe sécurité.*
*Sources : cahier des charges §4 « Sécurité » et « Hébergement », critères 24, 26 et 30 ; `docs/faisabilite.md` (R1, N1, S4) ; `docs/architecture.md` §8 à §10.*

Ce document décrit les protections mises en place dans le socle, la façon de les vérifier, et ce qui reste à faire aux lots suivants. Quand il s'écarte de `docs/architecture.md` §10, **c'est ce document qui fait foi** (voir §8).

---

## 1. Vue d'ensemble

| Menace | Protection | Où |
|---|---|---|
| Code, configuration ou données lisibles depuis le web | Racine web = `public/` ; sinon `.htaccess` racine qui refuse tout le reste ; `.htaccess` « refus total » dans `config/`, `src/`, `storage/`, `database/` ; garde `APP_ROOT` dans les fichiers de configuration | `.htaccess`, `*/.htaccess`, `config/*.php` |
| Installation mal faite sans que personne ne s'en aperçoive | Auto-test d'exposition dans `install.php` (étape 4), bloquant | `src/Install/ExposureCheck.php` |
| Vérification après coup | Script externe | `tests/securite/verifier-exposition.sh` |
| XSS, injection de ressources, détournement de cadre | CSP stricte, `nosniff`, `X-Frame-Options`, `frame-ancestors` | `public/.htaccess`, `src/Http/SecurityHeaders.php` |
| Fuite par le cache ou le référent | `Cache-Control: no-store` (API, installeur), `Referrer-Policy` | idem |
| Messages d'erreur PHP montrant des chemins ou des secrets | `display_errors` à 0 deux fois (`public/.user.ini` et `src/bootstrap.php`) | |
| Installeur rejoué ou détourné | Verrou double vérifié avant tout ; session durcie ; jeton CSRF ; configuration jamais écrasée par une autre session | `src/Install/Installer.php` |
| Secrets dans le dépôt | `config.local.php`, `.env`, `storage/*` ignorés ; contrôle `git grep` | `.gitignore` |

---

## 2. En-têtes HTTP et CSP

### 2.1 Qui envoie quoi

| Réponse | Envoyés par | Remarque |
|---|---|---|
| Fichiers statiques (`index.html`, `assets/*`, `theme-init.js`, `robots.txt`) et pages d'erreur d'Apache | `public/.htaccess` (mod_headers) | Bloc `<FilesMatch "(?<!\.php)$">` : tout **sauf** les scripts PHP |
| API (`api/index.php`) | PHP : `SecurityHeaders::sendForApi()`, appelé par `public/api/index.php` | Fonctionne aussi sans `.htaccess` (Nginx, `php -S`) |
| `install.php` | PHP : `SecurityHeaders::sendForInstaller()`, appelé par `public/install.php` ; renvoie le nonce de la page | idem |

Pourquoi `.htaccess` ne touche pas aux réponses PHP : avec PHP-FPM / LSAPI, `Header always set` **ajoute** un deuxième en-tête au lieu de remplacer celui de PHP. Deux CSP s'appliquent alors toutes les deux ; celle des fichiers statiques (`style-src 'self'`) bloquerait les styles à nonce de l'installeur.

### 2.2 CSP de l'application

```
default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob: https:;
font-src 'self'; connect-src 'self' https://discord.com; media-src 'self'; object-src 'none';
base-uri 'self'; frame-ancestors 'none'; form-action 'self'; manifest-src 'self'; worker-src 'self'
```

- **Ni `'unsafe-inline'` ni `'unsafe-eval'`.** Le build Vue n'en a pas besoin, ce que vérifient le test `SecuriteTest` et le parcours navigateur (§7) : la version « runtime » de Vue ne compile pas de gabarit à l'exécution (pas d'`eval` ni de `new Function`), Vite extrait le CSS dans `assets/`, l'anti-flash du thème est un fichier séparé (`theme-init.js`, N6) et les liaisons `:style` de Vue passent par le DOM, ce que la CSP autorise.
- **`connect-src`** : notre API et **uniquement `https://discord.com`**. Les variantes `discordapp.com`, `canary.discord.com` et `ptb.discord.com` ne sont **pas** autorisées : l'interface devra réécrire tout lien de webhook vers `https://discord.com/api/…` avant l'envoi (même API, voir §9).
- **`img-src 'self' data: blob: https:`** : images données par lien dans l'aperçu et images des messages suivis (réserve **R1** retenue). Conséquence à écrire dans la politique de confidentialité (lot 7) : ces images données par lien (`https:`) révèlent l'adresse IP du visiteur au site qui les héberge. **Lot 4 (v0.4) : `blob:` ajouté**, pour l'aperçu des photos choisies sur l'appareil (`URL.createObjectURL`). Ces URL `blob:` sont locales au navigateur : rien ne part sur le réseau, les fichiers ne sont jamais envoyés à notre serveur ni écrits dans le stockage du navigateur, et chaque URL est libérée (`revokeObjectURL`) au retrait du fichier et à « Nouveau message ». `media-src` reste `'self'` (pas de vidéo aperçue) ; aucun autre changement de CSP.
- **Aucune ressource tierce** pour les scripts, styles et polices (critère 26).

### 2.3 CSP de l'API et de l'installeur

- API : `default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`.
- `install.php` : `default-src 'none'; style-src 'nonce-<aléatoire>'; img-src 'self' data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`. Nouveau nonce de 16 octets à chaque page ; la page n'a aucun JavaScript.

### 2.4 Autres en-têtes (statique et PHP)

| En-tête | Valeur |
|---|---|
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `X-Frame-Options` | `DENY` (doublon de `frame-ancestors` pour les anciens navigateurs) |
| `Permissions-Policy` | toutes les fonctions sensibles coupées : caméra, micro, géolocalisation, paiement, USB, série, HID, MIDI, capteurs, capture d'écran, lecture automatique… |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` |
| `Strict-Transport-Security` | `max-age=31536000`, **seulement si la requête arrive en HTTPS** (`env=HTTPS` côté Apache ; `HTTPS` ou `X-Forwarded-Proto` côté PHP). Sans `includeSubDomains` : on ne décide pas pour les autres sous-domaines de MilFister. |
| `X-Robots-Tag` | `noindex, nofollow` pour les versions de test (S4). Côté PHP, il disparaît seul quand `VERSION` passe à 1.x ; côté `.htaccess`, **ligne à retirer en v1.0**, avec `public/robots.txt`. |
| `Cache-Control` | `no-store` pour l'API et `install.php` ; `no-cache` pour `index.html` et `theme-init.js` ; un an, `immutable`, pour les fichiers à empreinte de `assets/` |

`X-Powered-By` est retiré par PHP ; `ServerSignature Off` dans les `.htaccess`.

---

## 3. Fichiers refusés

### 3.1 `public/.htaccess` (les deux montages)

- `Options -Indexes -MultiViews` : pas de liste de fichiers, pas de négociation de contenu.
- Fichiers et dossiers cachés refusés (`.htaccess`, `.user.ini`, `.git`, `.env`…), sauf `.well-known` (certificat HTTPS de cPanel).
- Extensions refusées : `.sql`, `.md`, `.lock`, `.log`, `.json`, `.map`, `.ini`, `.inc`, `.dist`, `.bak`, `.old`, `.orig`, `.swp`, `.tmp`, `.sh`, `.env`, `.phar`, `.yml`, `.xml`, archives (`.zip`, `.gz`, `.tar`…), `*.example.php`, `*.local.php`, fichiers terminés par `~`. L'interface n'utilise aucun `.json` : un futur manifeste d'application devra s'appeler `.webmanifest`.
- **Liste blanche PHP** : seuls `index.php` et `install.php` peuvent être exécutés dans `public/`. Tout autre `.php`, `.phtml`, `.pht` y est refusé (fichier oublié, dépôt malveillant).
- **Redirection HTTP → HTTPS : présente mais commentée.** À activer en production **seulement** si l'option « Forcer la redirection HTTPS » de cPanel → Domaines n'est pas disponible (c'est elle que le mode d'emploi recommandera). Pour l'activer, retirer le `#` des trois lignes `RewriteCond`/`RewriteRule` signalées. Elle reste commentée sur l'aperçu MilForge, où elle bouclerait derrière le proxy.

### 3.2 `.htaccess` à la racine du projet (montage de repli)

Montage de repli : la racine du (sous-)domaine est imposée et pointe sur le dossier du projet (par exemple `public_html/`), au lieu de `public/`.

- Toutes les requêtes sont réécrites vers `public/`.
- **403** explicite pour `src/`, `config/`, `database/`, `storage/`, `vendor/`, `frontend/`, `tests/`, `docs/`, `node_modules/`, `build/`, les fichiers et dossiers cachés (`.git/`, `.env`…), `composer.json`, `composer.lock`, `package*.json`, `VERSION`, `README`, `LICENSE`, `CHANGELOG`.
- Sans mod_rewrite, il refuse tout plutôt que d'exposer le code ; `public/.htaccess` rouvre alors son seul dossier, à l'adresse `…/public/`.
- Les règles sont relatives au dossier : elles marchent aussi quand le projet est dans un sous-dossier (`public_html/projet/`). Seule exception : si le dossier est servi par un `Alias`, il faudra ajouter un `RewriteBase`.

### 3.3 Défense supplémentaire

- `config/.htaccess`, `src/.htaccess`, `storage/.htaccess`, `database/.htaccess` : refus total (`Require all denied`, avec un repli `Deny from all` pour Apache 2.2). Ils protègent ces dossiers même si le `.htaccess` racine est perdu ou ignoré. `install.php` réécrit `storage/.htaccess` s'il manque, et crée `storage/sessions/.htaccess`.
- `config/config.local.php` et `config.example.php` commencent par une garde : appelés directement, ils répondent 404 sans rien afficher.
- Les fichiers de `src/` ne font que déclarer des classes : appelés directement, ils n'exécutent rien (`bootstrap.php` excepté, sans sortie).

---

## 4. Erreurs PHP

- `public/.user.ini` (lu par PHP-FPM / LSAPI pour les scripts de `public/` et de ses sous-dossiers) : `display_errors = Off`, `display_startup_errors = Off`, `log_errors = On`, et les réglages de session sûrs. Il couvre aussi les erreurs qui surviendraient avant l'amorçage.
- `src/bootstrap.php` : `display_errors`, `display_startup_errors` et `html_errors` à 0, journal dans `storage/logs/php-AAAA-MM.log`.
- L'API ne renvoie jamais d'erreur brute (`internal_error`) et ne journalise que la classe et la position de l'exception.
- Vérifié sur le banc (§7) avec un php-cgi **sans php.ini** (affichage des erreurs activé par défaut) : avec `.user.ini`, rien ne s'affiche ; sans lui, l'avertissement apparaît (contrôle négatif).

---

## 5. Installeur

### 5.1 Auto-test d'exposition (N1, critère 24)

À l'étape 4, **avant d'écrire le moindre secret**, l'installeur demande lui-même, en HTTP :

- `config/config.example.php`, `src/bootstrap.php`, `src/Config.php`, `database/schema.sql`, `composer.json` ;
- un fichier témoin éphémère `storage/sonde-exposition-<aléatoire>.txt` (le verrou n'existe pas encore), supprimé juste après ;
- puis, une fois écrit, `config/config.local.php` lui-même.

Les adresses partent du dossier de `install.php` (montage de repli compris, sous-dossier compris). Si `install.php` a été ouvert en `…/public/install.php` (racine imposée **sans** le `.htaccess` racine), le dossier parent, où le code serait réellement exposé, est testé aussi.

| Réponse | Affichage | Effet |
|---|---|---|
| 403, 404, 410 | vert | — |
| 2xx identique à la page d'accueil (serveur qui renvoie l'accueil pour toute adresse inconnue, comme `php -S`) | vert, avec explication | — |
| 401 (site de test protégé par mot de passe) | orange, lien à ouvrir à la main | non bloquant |
| aucune réponse (requêtes vers soi-même filtrées, serveur mono-processus) | orange, lien à ouvrir à la main | non bloquant |
| toute autre réponse (2xx, 3xx, 5xx) | **rouge** (« EXPOSÉ » pour un 2xx) | **bloquant** ; si c'est `config.local.php`, il est **supprimé aussitôt** |

**Anti-SSRF** : l'installeur n'est protégé par rien avant la fin de l'installation, donc l'auto-test ne doit pas servir de relais. La connexion part **toujours** vers l'adresse de ce serveur (`SERVER_ADDR:SERVER_PORT`, par `CURLOPT_CONNECT_TO`), jamais vers l'hôte annoncé par le navigateur, qui ne sert que d'en-tête `Host` après filtrage. Aucune redirection suivie, rien d'envoyé, 64 Ko lus au plus, délai de 3 s pour la connexion et 5 s au total, vérification TLS désactivée pour ce seul test (certificat pas encore émis sur un sous-domaine neuf). Client : cURL, sinon flux PHP.

### 5.2 Verrou et session

- **Verrou** (`storage/install.lock` **ou** `settings.installed_at`) vérifié **en premier**, avant toute session, tout paramètre et toute méthode : un `GET ?etape=6`, un `POST` direct sur une étape, ou un navigateur sans cookie reçoivent tous la page « déjà installé » en **403**, sans formulaire ni accès en écriture. Testé (`SecuriteTest`, parcours navigateur).
- **Avant le verrou**, une étape n'est accessible que si la session a franchi les précédentes. Supprimer son cookie ramène à l'étape 1.
- **Configuration jamais écrasée par une autre session** : si `config/config.local.php` existe et n'a pas été écrit par la session courante, l'étape 4 refuse (installation interrompue, ou tiers qui ouvre `install.php` entre les étapes 4 et 6). Pour recommencer, le propriétaire supprime le fichier depuis cPanel. Testé sur le banc avec deux navigateurs.
- **Cookie** `dwm_install` : `HttpOnly`, `SameSite=Strict`, `Secure` sous HTTPS, chemin = dossier vu par le navigateur. Ce chemin est déduit de `REQUEST_URI` et non plus de `SCRIPT_NAME` : celui-ci contient `/public/` dans le montage de repli, et le cookie n'était alors jamais renvoyé (installation impossible). Corrigé ici ; la même règle sert désormais au `base_path` écrit dans la configuration.
- **Session** : `use_strict_mode` (un identifiant inconnu est refusé, contre la fixation de session), cookie seulement, jamais d'identifiant dans l'URL, fichiers dans `storage/sessions/` (protégé). **Nouvel identifiant** à la création de la session, après le test de connexion réussi (la session contient alors des accès valides) et après l'écriture de la configuration. Session détruite à la fin.
- Jeton CSRF de 32 octets par session, comparé par `hash_equals` sur chaque `POST`.

---

## 6. Vérifier une installation : `tests/securite/verifier-exposition.sh`

```bash
tests/securite/verifier-exposition.sh https://test.exemple.fr/
tests/securite/verifier-exposition.sh --avant-installation http://127.0.0.1:8000/projet/
tests/securite/verifier-exposition.sh --insecure https://test.exemple.fr/   # certificat pas encore valide
```

Requêtes `GET` uniquement, aucune donnée envoyée. Le script vérifie :

1. que **25 adresses internes** répondent 403 ou 404 (le script télécharge d'abord le corps de la page d'accueil : une adresse qui répond 200 avec un corps **identique** à l'accueil — serveur qui renvoie l'accueil pour toute adresse inconnue, comme `php -S` — est signalée « info : renvoyé vers la page d'accueil : non exposé » et ne compte pas comme échec, comme le fait `ExposureCheck::classify` ; tout autre 200 reste un ÉCHEC) : `config/config.local.php`, `config/config.example.php`, `config/`, `src/Config.php`, `src/bootstrap.php`, `src/`, `database/schema.sql`, `storage/install.lock`, `storage/logs/`, `storage/.gitkeep`, `vendor/autoload.php`, `vendor/composer/installed.json`, `composer.json`, `composer.lock`, `VERSION`, `.git/HEAD`, `.git/config`, `.env`, `.htaccess`, `.user.ini`, `frontend/package.json`, `tests/run.php`, `docs/architecture.md`, `public/.htaccess`, `public/.user.ini` ;
2. que la page d'accueil répond 200 avec une CSP sans `'unsafe-eval'` ni `'unsafe-inline'`, avec `frame-ancestors 'none'`, `object-src 'none'` et exactement `connect-src 'self' https://discord.com`, ainsi que `nosniff`, `Referrer-Policy`, `Permissions-Policy` et, en HTTPS, `Strict-Transport-Security` ;
3. que l'API répond avec `Cache-Control: no-store`, sa CSP et `nosniff` ;
4. que `install.php` répond avec `no-store` et, **une fois le site installé**, 403 (ou 404 s'il a été supprimé). L'option `--avant-installation` saute ce dernier point.

Code de sortie : 0 si tout est conforme, 1 sinon. À lancer contre le site de test après chaque livraison (lot 7 : contre le site final).

---

## 7. Ce qui a été vérifié dans l'atelier (11 décembre 2026)

Banc monté hors du dépôt, dans `/tmp` : **Apache 2.4.66 + PHP 8.5.4** (php-cgi en FastCGI, sans php.ini), **MariaDB 11.8**, **Chromium** sans interface (Playwright). Quatre montages :

| Montage | Résultat |
|---|---|
| (a) racine du domaine = `public/` | script conforme ; installation complète ; auto-test vert (404) |
| (b) racine imposée = dossier du projet, `.htaccess` racine | script conforme ; installation complète ; auto-test vert (403) |
| (b) dans un sous-dossier `/projet/` | script conforme ; cookie et `base_path` = `/projet/` |
| aperçu : `php -S`, sous-dossier, accès base par `DB_*` | installation complète ; auto-test vert (repli sur l'accueil) ; avec un seul processus PHP : orange, non bloquant |

- **Aucune violation de CSP** ni erreur JavaScript dans la console sur la page d'accueil et sur les 6 étapes d'`install.php`, avant et après installation. Seul message : le 403 attendu d'`install.php` une fois verrouillé.
- **Contrôles négatifs** : sans le `.htaccess` racine ni celui de `src/`, le script signale 20 points non conformes, et l'étape 4 de l'installeur passe au rouge (`src/`, `database/`, `composer.json` exposés) **sans écrire de configuration**.
- Pas de doublon d'en-tête entre Apache et PHP.
- `git grep -i -E "password|secret|token|key"`, puis recherche de liens de webhook, de clés et de longues chaînes base64 dans les fichiers suivis et dans tout l'historique : **aucun secret** (seul un jeton factice, `JETON_BIDON_POUR_TEST`, dans `tests/navigateur/verifier-cors.sh`). `config/config.local.php`, `.env*`, `storage/*` (sauf `.gitkeep` et `.htaccess`) et `vendor/` sont bien ignorés.

**Limite** : le banc utilise Apache, pas le serveur exact d'o2switch (Apache ou LiteSpeed selon les offres). Les directives employées (`FilesMatch` avec expressions PCRE, `Header always set … env=HTTPS`, `Require`, `RewriteRule [F]`) sont prises en charge par LiteSpeed, mais **le script §6 doit être lancé sur le site de test o2switch** dès la première mise en ligne (v0.2) pour le confirmer.

---

## 8. Écarts avec `docs/architecture.md` §10

Décidés pour cette tâche ; `architecture.md` §9 et §10 renvoient désormais ici.

| Sujet | Architecture v1.0 | Retenu |
|---|---|---|
| `Referrer-Policy` | `no-referrer` | `strict-origin-when-cross-origin` (demande du lot) |
| `connect-src` | 4 domaines Discord | `https://discord.com` seul (liens normalisés par l'interface) |
| `img-src` | domaines CDN Discord | `https:` (R1) |
| CSP statique | posée sur `*.html` seulement | posée sur tout sauf PHP (couvre aussi un SVG ouvert directement) |
| Redirection HTTPS | aucune dans `.htaccess` | présente mais **commentée**, à activer seulement sans l'option cPanel |
| Chemin du cookie / `base_path` | `SCRIPT_NAME` dans le code v0.1 | `REQUEST_URI` (comme l'architecture le prévoyait au §4) |
| Suppression d'`install.php` | prévue | toujours non faite en v0.1 (le verrou suffit), voir §9 |

---

## 9. Points restant à traiter aux lots suivants

| Lot | Point |
|---|---|
| 1 | **Normaliser tout lien de webhook vers `https://discord.com/api/…`** (`discordapp.com`, `canary.`, `ptb.` → `discord.com`) dans `frontend/src/discord/` : sinon la CSP bloque l'envoi. Valider le format (`/api/[v10/]webhooks/{id}/{jeton}`, identifiants numériques). |
| 1 | Garder la règle « pas de `v-html` » (sauf rendu Markdown de l'aperçu, qui échappe tout avant de construire son HTML, revue obligatoire) : la CSP ne protège pas d'un HTML injecté sans script. |
| 4 | ✔ Fait (v0.4) : `blob:` ajouté à `img-src` pour l'aperçu des images de l'appareil, dans `public/.htaccess` (et ce document). `media-src` n'est pas élargi : aucune vidéo n'est lue dans l'aperçu (elle s'affiche en pastille de fichier). |
| 5 | Comptes : cookie de session `HttpOnly`, `SameSite=Lax` ou `Strict`, `Secure`, chemin = `Config::basePath()` ; `session_regenerate_id(true)` à la connexion ; jeton CSRF (ou en-tête personnalisé + vérification d'`Origin`) sur toute route d'API qui modifie ; limite de 5 tentatives de connexion par quart d'heure ; hachage Argon2id. |
| 5 | Chiffrement des webhooks avec la clé de `config.local.php` ; confirmer avec MilForge que les livraisons ne touchent jamais à `config/config.local.php` (architecture §16, point 1). |
| 5 | L'API répond 405 à `HEAD` sur les routes `GET` : sans gravité, à harmoniser si un outil de surveillance en a besoin. |
| 6 | Messages suivis : contenu rechargé depuis Discord toujours rendu comme du texte (critère 30) ; aucune fonction d'envoi ni de suppression appliquée à un message suivi. |
| 7 | **v1.0** : retirer `X-Robots-Tag` de `public/.htaccess` et remplacer `public/robots.txt` (PHP le retire seul). |
| 7 | Mode d'emploi : activer AutoSSL puis « Forcer la redirection HTTPS » dans cPanel (sinon décommenter la redirection de `public/.htaccess`) ; protéger le **site de test** par mot de passe (cPanel → « Confidentialité des répertoires », S4) — l'auto-test affiche alors un orange non bloquant ; supprimer `install.php` après l'installation. |
| 7 | Envisager HSTS `preload`/`includeSubDomains` avec MilFister seulement si tout son domaine est en HTTPS. |
| 7 | Revue de sécurité finale (critère 30) et `tests/securite/verifier-exposition.sh` contre le site final. |
| v0.2 | Lancer `tests/securite/verifier-exposition.sh` sur le site de test o2switch (confirmation LiteSpeed/Apache, §7). |
| — | Auto-suppression d'`install.php` (N2) toujours non faite : le verrou double la rend non indispensable ; à décider avec l'archive « mise à jour » sans `install.php` (N3). |
| — | Plan B (relais PHP) : s'il est activé, retirer `https://discord.com` de `connect-src`, n'accepter que les hôtes Discord officiels côté serveur, limiter par IP et par compte. |
