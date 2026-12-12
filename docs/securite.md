# Sécurité du socle — Discord Webhook Messages

*Version 1.0 — 11 décembre 2026 — lot 0 (v0.1). Rédigé par l'équipe sécurité.*
*Version 1.1 — 12 décembre 2026 — lot 5 (v0.5) : comptes, webhooks et messages enregistrés (§10), tableau §9 mis à jour.*
*Version 1.2 — 12 décembre 2026 — lot 6 (v0.6) : messages suivis, modification seule (§11), garde-fous automatiques, tableau §9 mis à jour.*
*Version 1.3 — 12 décembre 2026 — lot 7 (v1.0) : revue de sécurité finale (§12), purge des journaux à 90 jours, tableau §9 mis à jour.*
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
| Comptes, webhooks et messages enregistrés (lot 5) | Sessions durcies, anti-falsification sur toutes les écritures, limites anti-abus, webhooks chiffrés, isolation par compte | §10 |
| Messages suivis (lot 6) : renvoi, suppression ou écrasement involontaire d'un message Discord ; fuite du lien du webhook | Modification seule (`GET` et `PATCH` depuis un seul module), corps du `PATCH` en liste blanche, aucune copie du contenu chez nous, lien chiffré et jamais exposé, tests qui échouent à la moindre écriture interdite | §11 |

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
| `X-Robots-Tag` | `noindex, nofollow` pour les versions de test 0.x seulement (S4). **Retiré en v1.0.0** : plus posé par PHP (testé) ni par `public/.htaccess` (testé) ; `public/robots.txt` autorise l'indexation sauf `api/` et `install.php`. |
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
- `src/bootstrap.php` : `display_errors`, `display_startup_errors` et `html_errors` à 0, journal dans `storage/logs/php-AAAA-MM-JJ.log` (un par jour depuis la v1.0), effacé à 90 jours par `App\LogPurger` (§12).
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
| 1 | ✔ Contrôlé par un test depuis la v0.6 (`garde-fous-suivis.test.js` : ni `v-html`, ni `innerHTML`, ni `insertAdjacentHTML`, ni `document.write` dans `frontend/src`). Garder la règle « pas de `v-html` » (sauf rendu Markdown de l'aperçu, qui échappe tout avant de construire son HTML, revue obligatoire) : la CSP ne protège pas d'un HTML injecté sans script. |
| 4 | ✔ Fait (v0.4) : `blob:` ajouté à `img-src` pour l'aperçu des images de l'appareil, dans `public/.htaccess` (et ce document). `media-src` n'est pas élargi : aucune vidéo n'est lue dans l'aperçu (elle s'affiche en pastille de fichier). |
| 5 | ✔ Fait (v0.5) : cookie `dwm_session` `HttpOnly`, `SameSite=Strict`, `Secure` en HTTPS, chemin = `Config::basePath()` ; nouvel identifiant (`session_regenerate_id(true)`) et nouveau jeton à l'inscription, à la connexion et au changement de mot de passe ; origine contrôlée sur **toutes** les écritures et jeton `X-CSRF-Token` sur toutes celles d'un compte connecté ; 5 essais par quart d'heure, par identifiant **et** par IP, non contournables en rafale (correction de l'audit) ; Argon2id. Détails : §10. |
| 5 | ✔ Fait (v0.5) : webhooks chiffrés (`sodium_crypto_secretbox`, nonce aléatoire à chaque écriture) avec `app.key` de `config.local.php`. La question des livraisons est réglée par l'architecture §17.11.3 : les archives excluent `config.local.php` (vérifié par `scripts/construire-archive.sh`). |
| 5 | ✔ Fait (v0.5) : `App\Security\AppKey`. Copie de secours de la clé dans `storage/app-key.php` (0600, jamais écrasée), empreinte `settings.app_key_id`, et réponse `503 encryption_key_mismatch` (architecture §17.6, §17.14). Une clé perdue est reprise dans la copie ; une clé différente est détectée sans rien casser ni générer de clé. Le mode d'emploi demande tout de même de garder une copie de `config/config.local.php`. |
| 5 | ✔ Fait (v0.5) : `HEAD` est traité comme `GET` par l'API (sans corps). |
| 5 | **Reporté** (accepté, §10.4) : un identifiant déjà pris se reconnaît à l'inscription (`409 username_taken`). C'est inévitable avec un identifiant unique sans e-mail. La connexion, elle, ne révèle rien. |
| 5 | **À faire sur l'aperçu ou le site de test** : rejouer `php tests/run.php` avec `DB_*` (les 41 scénarios MariaDB n'ont pas pu tourner dans l'atelier), puis `tests/securite/verifier-exposition.sh` et `tests/e2e/apercu.sh` sur un site **installé**, pour voir les `401` (dans l'atelier, le site n'était pas installé : les routes ont répondu `503`). |
| 6 | ✔ Fait (v0.6) : modification seule. Lecture `GET` et modification `PATCH` depuis le seul module `frontend/src/discord/suivi.js`, sans `POST` ni `DELETE` ; corps du `PATCH` limité à `content`, `embeds` (champs d'embed en liste blanche) et `allowed_mentions: { parse: [] }` ; le serveur ne contacte jamais Discord ; contenu relu rendu comme du texte ; CSP inchangée. Garde-fous automatiques : `tests/php/GardeFousSuivisTest.php` et `frontend/tests/unit/garde-fous-suivis.test.js`. Détails : §11. |
| 6 | ✔ Fait (v0.6) : table `tracked_messages` sans aucun contenu ni lien, isolation par `user_id`, lien du webhook chiffré dans `webhooks` et rendu par `POST suivi-lien` seulement ; `GET suivis` et les 5 `POST suivi-*` ajoutés à `verifier-exposition.sh`, `apercu.sh` et contrôlés nommément par `SecuriteComptesTest`. **À faire sur l'aperçu** : voir §11.5 (vraie base, vrai salon Discord). |
| 7 | **Fait au passage de `VERSION` à 1.0.0** : retiré `X-Robots-Tag` de `public/.htaccess` et remplacé `public/robots.txt` (PHP le retire seul), en même temps que la version ; un test (`SecuriteTest`) le garde. Un site de test doit donc être protégé par mot de passe. `verifier-exposition.sh` dit « pas de X-Robots-Tag (normal à partir de la v1.0) ». |
| 7 | ✔ Fait (revue v1.0) : `INSTALLATION.md` (étape 2) dit maintenant d'activer AutoSSL **puis « Forcer la redirection HTTPS »** dans cPanel → Domaines, de vérifier que `http://` renvoie vers `https://`, et, à défaut, de décommenter la redirection de `public/.htaccess` (à refaire après chaque archive « mise à jour ») ; il propose de protéger le **site de test** par mot de passe (orange non bloquant à l'auto-test). La suppression d'`install.php` était déjà à l’étape 5. |
| 7 | ✔ Politique de confidentialité tenue : IP hachées (jamais en clair) gardées 24 h et 48 h ; export avec les liens en entier ; cookie `dwm_session` (30 jours) ; purge des comptes inactifs depuis 24 mois (lot 7, architecture §19.3) ; **purge des journaux techniques à 90 jours faite à la revue v1.0** (`src/LogPurger.php`, §12.3) : un journal par jour, effacé à 89 jours, au plus une fois par 24 h depuis `GET moi`, même sans base. |
| 7 | ✔ Fait (lot 7) : route publique `GET legal` (nom de l'éditeur et adresse de contact, lecture seule, valeurs vides avant l'installation), ajoutée à `verifier-exposition.sh` et `apercu.sh` ; pages légales rendues **sans `v-html`** (le test du §9 ligne 2 les couvre). **Corrigé à la revue v1.0** : l'adresse de contact n'est un lien `mailto:` que si elle est « simple » (ni `?`, `&`, `=`, `%`), et l'installeur refuse les autres (§12.3). |
| 7 | **Ouvert (décision de MilFister)** : HSTS `preload`/`includeSubDomains`, seulement si tout son domaine est en HTTPS. Sans risque pour le site tel quel : HSTS est déjà envoyé en HTTPS, et la redirection forcée couvre la première visite. |
| 7 | ✔ Revue de sécurité finale (critère 30) faite : §12. **Reste à faire** : `tests/securite/verifier-exposition.sh` et `tests/e2e/apercu.sh` contre le site **installé** (aperçu puis o2switch), et la liste du §12.5. |
| v0.2 | Lancer `tests/securite/verifier-exposition.sh` sur le site de test o2switch (confirmation LiteSpeed/Apache, §7). |
| — | Auto-suppression d'`install.php` (N2) toujours non faite : le verrou double la rend non indispensable ; à décider avec l'archive « mise à jour » sans `install.php` (N3). |
| — | Plan B (relais PHP) : s'il est activé, retirer `https://discord.com` de `connect-src`, n'accepter que les hôtes Discord officiels côté serveur, limiter par IP et par compte. |

---

## 10. Comptes, webhooks et messages enregistrés (lot 5)

*Audit du 12 décembre 2026 sur le code du lot 5 (`c4968b0..HEAD`). Sources : cahier des charges §4 « Sécurité » et « RGPD », critères 12 à 16 et 30 ; `docs/architecture.md` §17. En cas d'écart avec l'architecture, c'est ce chapitre qui fait foi (§10.5).*

### 10.1 Ce qui est protégé, et comment

| Sujet | Protection | Où |
|---|---|---|
| **Mots de passe** | Argon2id (64 Mio, 4 passes, 1 fil) ; repli bcrypt (coût 12) avec pré-hachage HMAC-SHA384, pour que bcrypt ne coupe pas au-delà de 72 octets ; rehachage à la connexion si les paramètres changent. De 10 à 128 caractères (points de code), sans `trim`, différent de l'identifiant. À la connexion, un mot de passe de plus de 1 024 octets est refusé sans calcul. Jamais dans une réponse, un journal ou une URL (formulaires en `method="post"`). | `src/Auth/PasswordHasher.php`, `PasswordPolicy.php` |
| **Cookie de session** | `dwm_session` : `HttpOnly`, `SameSite=Strict`, `Secure` dès que la requête arrive en HTTPS (directement ou par `X-Forwarded-Proto`), sans `Domain`, chemin = `Config::basePath()` (repli sur `/` si le site a été déplacé). 30 jours d'inactivité ou 90 jours en tout, au plus. | `src/Auth/SessionCookie.php`, `PhpSessionStore.php` |
| **Session** | `use_strict_mode`, cookies seulement, jamais d'identifiant dans l'URL ; fichiers dans `storage/sessions/` (refus web). **Aucune session pour un visiteur anonyme** : pas de cookie avant l'inscription ou la connexion. La session ne contient que `uid`, `av`, `csrf` et trois dates : **aucun lien de webhook**. | idem |
| **Fixation de session** | Un identifiant inventé n'est jamais adopté (`use_strict_mode`). L'inscription, la connexion et le changement de mot de passe donnent un **nouvel identifiant** (l'ancien fichier est effacé) et un **nouveau jeton**. | `Authenticator::openSession()` |
| **Autres appareils** | Le changement de mot de passe incrémente `users.auth_version`. Chaque requête authentifiée relit la ligne : une version différente, ou un compte supprimé, détruit la session (`401`). | `Authenticator::currentUser()` |
| **Déconnexion** | `POST`, origine contrôlée, jeton exigé si une session existe ; session vidée et détruite, cookie expiré avec les mêmes attributs. | `Guard::OPTIONAL_USER_WRITE` |
| **Anti-falsification** | Trois barrières, posées par le routeur et non par chaque contrôleur : (1) toute écriture est un `POST` en `application/json` (`415` sinon : un formulaire HTML d'un autre site ne passe pas) ; (2) `Sec-Fetch-Site` doit valoir `same-origin` et `Origin` doit désigner l'hôte de la requête, sur **les 16 routes `POST`**, connexion, inscription et déconnexion comprises (`403`) ; (3) pour un compte connecté, le jeton `X-CSRF-Token` (32 octets aléatoires, comparé par `hash_equals`) est exigé. Ces trois barrières couvrent aussi l'export et la route du lien complet. Aucun en-tête CORS ; `OPTIONS` répond `405`. Côté navigateur, le jeton reste en mémoire, jamais dans `localStorage`. | `src/Http/Api.php`, `src/Security/Csrf.php`, `frontend/src/api/client.js` |
| **Essais de connexion** | 5 échecs en 15 minutes glissantes, comptés **par identifiant et par IP**. Le compte se fait sur l'identifiant en minuscules : l'identifiant n'accepte que l'ASCII, donc changer la casse ou utiliser des sosies Unicode ne contourne rien. Alterner les identifiants bute sur la limite par IP ; alterner les IP bute sur la limite par identifiant. **L'essai est noté avant la vérification du mot de passe** (correction §10.2) : des requêtes simultanées ne dépassent pas 5 vérifications. Un mauvais « mot de passe actuel » (changement de mot de passe, suppression du compte) compte comme un échec. | `src/Security/RateLimiter.php` |
| **Inscriptions** | 5 par IP en 24 h. L'inscription est notée avant la création du compte, donc la limite tient aussi en rafale. Un champ piège rempli refuse l'inscription et compte. Un identifiant déjà pris est refusé avant tout calcul de hachage. | `Authenticator::register()` |
| **Énumération des identifiants** | À la connexion, un identifiant inconnu et un mauvais mot de passe donnent le même code (`401 invalid_credentials`), le même texte et le même compte d'essais restants. La durée est la même aussi : pour un identifiant inconnu, on vérifie un **hash factice** du même algorithme et des mêmes paramètres (correction §10.2). Les limites s'appliquent aussi aux identifiants qui n'existent pas. Exception assumée : l'inscription (§10.4). | `PasswordHasher::dummyHash()` |
| **IP** | Jamais en clair : 16 octets de `sodium_crypto_generichash` sur l'IPv4 entière ou sur le `/64` IPv6, avec une sous-clé dérivée d'`app.key`. `X-Forwarded-For` est ignoré. Durée de conservation : 24 h pour les échecs de connexion, 48 h pour les inscriptions. La purge se fait à chaque écriture **et à chaque ouverture du site** (route `moi`, correction §10.2). | `src/Security/IpHasher.php` |
| **Webhooks** | `sodium_crypto_secretbox` avec `app.key`, **nouveau nonce aléatoire de 24 octets à chaque chiffrement** (deux liens identiques donnent deux chiffrés différents). En base, on trouve le chiffré, le nonce, une empreinte à clé (pour refuser un doublon) et les 4 derniers caractères du jeton, jamais le lien. Un chiffré trop grand pour sa colonne est refusé (correction §10.2). | `src/Security/WebhookCipher.php`, `WebhookController.php` |
| **Lien complet** | Il ne sort que par deux routes. `POST webhook-lien` : propriétaire seulement, origine et jeton contrôlés, `Cache-Control: no-store, private`, `Pragma: no-cache`. `POST compte-export` : mêmes gardes, avec l'avertissement de la maquette, dans l'écran et dans le fichier (architecture §17.8.4). La liste, l'ajout et le renommage ne renvoient que `name` et `hint`. Le journal ne reçoit que la classe de l'exception et l'identifiant numérique du webhook. Côté navigateur, le lien reste en mémoire (`state/destination.js`) : jamais dans `message.webhookUrl` (donc ni dans le champ visible ni dans le brouillon), ni dans `localStorage`, l'adresse ou le DOM, où ne s'affiche que « …a1b2 ». Il est oublié à la déconnexion, à « Nouveau message » et au changement de destination. | `WebhookController::reveal()`, `ExportController.php` |
| **Isolation (critère 14)** | Chaque méthode des dépôts reçoit `int $userId` en premier paramètre, et chaque requête porte `AND user_id = ?`. Aucune méthode « par id seul ». Une ressource d'autrui répond le même `404` qu'une ressource absente. | `src/Repository/Pdo/*` |
| **SQL** | Uniquement des requêtes préparées (`ATTR_EMULATE_PREPARES = false`). Les octets bruts (chiffré, nonce, empreintes) sont liés en `PARAM_LOB`. Les seuls `exec`/`query` sans paramètre sont fixes (fuseau, `SELECT 1`, schéma). | |
| **Quotas et tailles** | 50 webhooks et 200 messages par compte, comptés dans une transaction qui verrouille la ligne de l'utilisateur (`FOR UPDATE`) : une rafale ne dépasse pas le quota. 64 Kio par message, mesurés sur le JSON **normalisé** stocké. Liste blanche des clés ; 10 embeds et 25 champs au plus ; profondeur JSON 16. Corps de requête lu au plus sur 128 Kio + 1 octet (`413` au-delà). | `src/Validation/MessageContent.php`, `src/Http/Request.php` |
| **XSS** | Aucun `v-html` ni `innerHTML` dans les composants du lot (`grep` dans `frontend/src`). Noms, indices et messages d'erreur du serveur sont rendus par interpolation Vue, donc comme du texte. Les noms sont nettoyés des caractères de contrôle. | `frontend/src/components/*` |
| **En-têtes** | **CSP inchangée** : `connect-src 'self' https://discord.com` couvre l'API et l'envoi direct, sans aucun ajout. Toutes les réponses de l'API portent `Cache-Control: no-store` (`JsonResponse::send()`), les erreurs comprises. L'export ajoute `Content-Disposition: attachment`. | `src/Http/JsonResponse.php` |
| **Suppression du compte (critère 16)** | Elle exige le mot de passe et la case cochée. Dans une transaction : `DELETE FROM users` (la cascade efface webhooks et messages, et au lot 6 les messages suivis), puis les échecs de connexion de l'identifiant. La session est détruite. Les autres appareils reçoivent `401` à leur requête suivante. Les inscriptions (IP hachée seule, sans lien avec le compte) partent au bout de 48 h. Le serveur ne contacte jamais Discord. | `Authenticator::deleteAccount()` |

### 10.2 Corrections apportées par l'audit

| Commit | Problème | Correction | Test |
|---|---|---|---|
| `5bea983` | **Limite de connexion contournable en rafale.** L'échec n'était noté qu'après la vérification du mot de passe. Des requêtes envoyées en parallèle passaient toutes le contrôle « moins de 5 échecs » : le test en compte 11 vérifications au lieu d'une. | L'essai est réservé (noté) **avant** la vérification, puis compté. Un succès efface la réservation. Même règle pour le « mot de passe actuel ». | `SecuriteComptesTest` : « des requêtes simultanées ne vérifient jamais plus de 5 mots de passe », « une réservation au-delà de 5 essais est refusée » |
| `88cc1e5` | **Limite d'inscription contournable en rafale** (15 comptes au lieu de 5 dans le test). **Déni de service** : un identifiant déjà pris faisait quand même calculer un Argon2id de 64 Mio, sans aucune limite puisque ce refus n'est pas compté. | Inscription réservée avant la création du compte. Identifiant pris refusé avant le hachage, et toujours non compté. | « des requêtes simultanées ne créent jamais plus de 5 comptes », « un identifiant déjà pris est refusé sans calcul de hachage » |
| `68f7bde` | **Énumération par le temps de réponse** sur un PHP sans Argon2id (repli bcrypt) : le hash factice, en Argon2id, échouait aussitôt. Un identifiant inconnu répondait donc plus vite qu'un mauvais mot de passe. | Hash factice bcrypt de coût 12 quand le serveur hache en bcrypt. | « le hash factice suit l'algorithme du serveur » |
| `2b15c82` | **Durée de conservation des IP non garantie** : la purge (24 h / 48 h) ne se faisait qu'à l'écriture d'un nouvel essai. Sans nouvel essai, une IP hachée restait en base indéfiniment. | Purge aussi à chaque ouverture du site (route `moi`) : deux `DELETE` sur index. | « les IP hachées sont effacées après 24 h et 48 h, même sans nouvel essai » |
| `35dcf4e` | **Lien tronqué en base** : un jeton de 470 caractères, accepté par la règle commune client/serveur, donnait un chiffré de plus de 512 octets, la taille de la colonne. Selon le mode SQL de MariaDB : erreur 500, ou lien tronqué, donc illisible ensuite. | Taille du chiffré contrôlée avant l'écriture : `422 invalid_webhook_url`. Un vrai lien fait environ 120 caractères. | « un jeton démesuré est refusé en 422 » |

Tests de vérification ajoutés sans correction (`c24218f`) : les 16 routes `POST` sont lues dans la table du routeur, si bien qu'une route ajoutée plus tard est contrôlée sans rien changer. Chacune refuse une autre origine, un sous-domaine voisin, `Origin: null` et `text/plain`. Connectée, chacune refuse aussi l'absence de jeton et un faux jeton. Chaque route protégée répond `401` sans session. Une sonde lancée dans un processus à part, avec une vraie session PHP, montre que la **fixation de session est impossible** (`tests/php/Fixtures/fixation_probe.php`).

### 10.3 Vérifié dans l'atelier (12 décembre 2026)

- Chiffres **du jour de la revue** ; ceux de la livraison v1.0.0 (157 tests PHP réussis, 1097 tests d'interface) sont dans `docs/avancement/chiffres-v1.0.0.md`.
- **PHP 8.5.4** : `php tests/run.php` donne **131 réussis, 0 échec, 41 ignorés**. Les 41 ignorés sont les scénarios MariaDB : `DB_*` n'est pas défini dans l'atelier, et aucun serveur MariaDB n'y est installé (§10.4).
- **Interface** : `npm test` donne **680 tests réussis, 0 échec, 0 ignoré** (31 fichiers).
- **Aucun lien de webhook en clair (critère 13)**, démontré par les tests suivants de `tests/php/WebhookMessageTest.php` :
  - « la ligne stockée ne contient ni le lien, ni l'identifiant, ni le jeton » : ni le lien, ni le jeton, ni l'identifiant Discord, ni `discord.com`, ni `api/webhooks`, ni le lien en base64 ; et des nonces différents pour deux liens identiques ;
  - « ajout, liste (nom et fin du lien seulement), aucun lien en clair dans les réponses » ;
  - « aucun journal ne contient le lien, même en cas d'erreur interne » : journal PHP capturé pendant un ajout, un lien invalide et un chiffré corrompu.
- **Vérification à refaire sur le site de test**, une fois deux webhooks enregistrés. Les trois résultats doivent valoir 0 :
  - dans phpMyAdmin : `SELECT COUNT(*) FROM webhooks WHERE url_ciphertext LIKE '%discord%' OR url_ciphertext LIKE '%webhooks/%';` ;
  - dans le gestionnaire de fichiers ou en SSH : `grep -rc "api/webhooks/" storage/logs/` ;
  - dans les outils du navigateur (onglet Application → Stockage local) : chercher `webhooks/` dans les clés `dwm.*`.
- **Scripts externes** lancés contre `php -S` sur `public/` (site non installé). Section 5 de `verifier-exposition.sh` et ajouts d'`apercu.sh`, tous conformes :
  - `moi` répond 200, avec `no-store`, sans cookie ni en-tête CORS ;
  - les 16 `POST` envoyés depuis un autre site répondent `403 csrf_failed` ;
  - `text/plain` répond `415`, et `OPTIONS` répond `405` sans autorisation ;
  - les routes protégées répondent `503`, avec `no-store` (comptes indisponibles sur un site non installé, voir §10.4).

  Les autres échecs des deux scripts viennent de `php -S`, qui n'applique pas les `.htaccess` et renvoie l'accueil pour toute adresse : ils existaient avant l'audit (§7).
- `grep` dans `frontend/src` : aucun `v-html`, aucun `innerHTML`, et `localStorage` n'est utilisé que pour le brouillon, le thème, l'aperçu et `dwm.ouvert` (`{ v, id, nom }`). Aucun `console.*`.
- Recherche de secrets dans les fichiers suivis : seuls des liens factices (`123456789012345678/JETON_BIDON_POUR_TEST`, `…/abcDEF_ghi-123`…). Aucune clé.

### 10.4 Écarts restants

| Écart | Gravité | Raison, et ce qui est prévu |
|---|---|---|
| Un identifiant déjà pris se reconnaît à l'inscription (`409 username_taken`) | Faible | C'est inévitable avec un identifiant unique sans e-mail : il faut bien dire à la personne de choisir un autre nom. Le refus n'est pas compté, pour ne pas gêner l'inscription, mais il ne coûte plus rien au serveur (§10.2). La connexion ne révèle rien. Si un abus apparaît, on pourra ajouter une limite dédiée, plus large que 5 par jour. |
| Un tiers peut bloquer la connexion d'un compte pendant 15 minutes (5 faux essais sur son identifiant) | Faible | C'est le prix du critère 15 (architecture §17.5). Les données ne sont pas touchées, et la maquette l'explique. |
| Limite par IP collective derrière un proxy (aperçu MilForge, Cloudflare un jour) | Faible | `X-Forwarded-For` est volontairement ignoré. Sur l'aperçu, 5 échecs, toutes personnes confondues, bloquent la connexion 15 minutes. Le guide de test v0.5 doit le dire. |
| Clé de chiffrement perdue ou remplacée (livraison qui vide `config/`, restauration partielle) | Faible (disponibilité, pas confidentialité) | Traité (`AppKey`, architecture §17.6) : copie de secours dans `storage/app-key.php`, relue par `Config::load()` ; si les deux copies sont perdues ou différentes de l'empreinte `app_key_id`, `503 encryption_key_mismatch` (ou `encryption_key_missing`), liste et compte intacts, export avec `url: null`. Aucune clé n'est générée en silence. Le mode d'emploi demande de garder une copie de `config/config.local.php`. |
| Scénarios MariaDB non exécutés dans l'atelier | — | Ils sont écrits et partagent le code des scénarios en mémoire. Les rejouer sur l'aperçu avec `DB_*` (§9). La réservation avant vérification repose sur des `INSERT` en *autocommit* : chaque requête voit les réservations déjà validées. |
| `401` des scripts externes non observés sur un vrai serveur | — | Le site de l'atelier n'était pas installé (`503`). Le `401` est démontré par les tests PHP, qui passent par le vrai routeur. À observer sur l'aperçu ou le site de test installé. |
| Noms : les caractères de mise en forme bidirectionnelle (U+202E…) sont acceptés | Très faible | Ils sont affichés comme du texte, mais peuvent inverser visuellement un nom choisi par son propre auteur, qui est le seul à le voir. Les retirer toucherait aussi les émojis composés (U+200D). Non corrigé. |
| Fichiers de session d'un compte supprimé, sur les autres appareils | Très faible | Ils ne contiennent que `uid`, la version et le jeton, et tombent en `401` à la requête suivante. Le ramasse-miettes de PHP les efface au bout de 30 jours au plus. |

### 10.5 Écarts avec `docs/architecture.md` §17

| Sujet | Architecture | Retenu par l'audit |
|---|---|---|
| Ordre à la connexion (§17.5) | Échec noté après `password_verify` | Essai noté **avant** la vérification, compté, puis effacé en cas de succès. Mêmes réponses et mêmes seuils pour l'utilisateur. |
| Inscription (§17.5, §17.13) | Inscription notée après la création | Notée avant la création ; identifiant pris refusé avant le hachage, toujours non compté |
| Purge des limites (§17.1.5) | À chaque écriture seulement | À chaque écriture **et** à chaque appel de `moi` |
| Ajout d'un webhook (§17.6.5) | Règle commune client/serveur seule | Plus un refus `422` si le chiffré dépasse la colonne (512 octets) |

---

## 11. Messages suivis, modification seule (lot 6)

*Garde-fous posés le 12 décembre 2026 sur le code du lot 6 (`main..fb21d87`, de `bfbd443` à `fb21d87`), avant l'audit final que lance MilForge. Sources : cahier des charges §3 « Messages suivis », §4 « Messages suivis », « Sécurité » et « RGPD », critères 13, 14, 17 à 21 et 30 ; `docs/architecture.md` §18.*

Principe : un message suivi est une **référence** (nom, webhook, identifiant du message et du fil), jamais une copie. Le navigateur relit le message sur Discord et le modifie **à la même place**. Notre serveur ne contacte jamais Discord, et rien, ni côté serveur ni côté navigateur, ne sait renvoyer ou supprimer un message suivi.

### 11.1 Routes de l'API

| Route | Méthode | Garde | Rôle |
|---|---|---|---|
| `suivis` | `GET` | compte (`Guard::USER`) | Liste et quota (100). Nom, webhook (nom et 4 derniers caractères du jeton), identifiants, dates : **ni lien, ni contenu**. |
| `suivi-ajout` | `POST` | compte + origine + jeton CSRF | Déclare un suivi, avec un webhook enregistré (`webhook_id`) ou un lien collé (`webhook_url`). Le lien collé est **chiffré** et rangé dans `webhooks` (quota de 50, sans doublon grâce à l'empreinte), jamais ailleurs. |
| `suivi-renommage` | `POST` | idem | Change le nom, rien d'autre. |
| `suivi-retrait` | `POST` | idem | « Retirer de la liste » : `DELETE FROM tracked_messages WHERE id = ? AND user_id = ?`, **et rien d'autre**. Aucun appel à Discord : le message reste publié. |
| `suivi-verification` | `POST` | idem | Note la date de dernière lecture réussie (horloge du serveur). |
| `suivi-lien` | `POST` | idem | **Seule** sortie du lien complet, au propriétaire, avec `Cache-Control: no-store, private` et `Pragma: no-cache`. |

Toutes les autres méthodes (`PUT`, `PATCH`, `DELETE`, `GET` sur une écriture, `POST` sur `suivis`) répondent `405`. Les 21 écritures de la table du routeur passent les trois barrières du §10.1 (JSON, origine, jeton) : `SecuriteComptesTest` le vérifie pour toutes, et **nomme** en plus les 6 routes du lot 6 (401 sans session, 403 sans jeton ou avec un faux jeton, acceptées avec les deux ; échec si une route `suivi*` est ajoutée sans être listée ici et dans les scripts externes). `tests/securite/verifier-exposition.sh` (section 5) et `tests/e2e/apercu.sh` contrôlent les mêmes routes de l'extérieur.

### 11.2 Ce qui est protégé, et comment

| Sujet | Protection | Où, et quel test |
|---|---|---|
| **Modification seule (critère 20)** | Un seul module parle à Discord pour un suivi : `frontend/src/discord/suivi.js`, qui n'exporte que deux lectures (`GET` du webhook, `GET` du message) et une modification (`PATCH` du message, `/webhooks/{id}/{jeton}/messages/{id}`, `thread_id` par `URLSearchParams`). Il n'importe pas `transport.js` (l'envoi) ; le code atteint depuis les écrans des suivis n'importe ni `state/envoi.js`, ni les fonctions d'envoi (`envoyerMessage`, `adresseEnvoi`, `construireCorps`), ni `FormData`, ni `?wait=true`. L'écran de modification n'a **aucun** bouton Renvoyer, Dupliquer vers un envoi ou Supprimer. | `garde-fous-suivis.test.js` : graphe des imports, carte des méthodes de tout `frontend/src` (aucun `DELETE` ; `PATCH` seulement dans `discord/suivi.js` ; `POST` vers Discord seulement dans l'envoi normal) ; `GardeFousSuivisTest.php` : la même carte relue par PHP ; `suivi-modification-seule.test.js`, `ecrans-suivis.test.js` |
| **Corps du `PATCH`** | Exactement `content`, `embeds` et `allowed_mentions: { parse: [] }`. Jamais `attachments`, `files`, `payload_json`, `username`, `avatar_url`, `flags`, `thread_name`, `components`, `tts`, `poll` : les pièces jointes, le nom et l'avatar restent en place, aucune mention ne notifie. **Correction (`9acc572`)** : les embeds passaient tels quels dans `corpsModification` ; ils sont maintenant réduits aux champs qu'un webhook peut écrire (`title`, `description`, `url`, `timestamp`, `color`, `author`, `footer`, `image`, `thumbnail`, `fields`), à toute profondeur. Le corps est toujours du JSON, jamais du multipart : aucun fichier ne peut partir. | `garde-fous-suivis.test.js` : état piégé (toutes les clés interdites, à la racine et dans les embeds) passé à `etatVersCorpsPatch`, `corpsModification` et `modifierMessageSuivi` ; analyse du texte de ces fonctions |
| **Serveur** | `src/` ne contient **aucun** appel réseau sortant (`curl_*`, `fsockopen`, `stream_socket_client`, `stream_context_create`, `file_get_contents('http…')`…), sauf l'auto-test d'exposition de l'installeur, qui n'appelle que le site lui-même. Aucun client HTTP en dépendance Composer. Le code serveur des suivis ne contient ni `PATCH`, ni adresse de Discord ; son seul `DELETE` est la ligne SQL du retrait. | `GardeFousSuivisTest.php` |
| **Lien du webhook (critère 13)** | En base : chiffré dans `webhooks` (§10.1) ; `tracked_messages` n'a **aucune** colonne de lien, de jeton ni de contenu. Journal : seulement l'identifiant numérique du suivi (`Webhook illisible : suivi 12`) ou la classe de l'exception, même si l'exception cite le lien. Réponses : jamais, sauf `suivi-lien` et la liste `webhooks` de l'export (voulu, §10.1). Navigateur : le lien vit dans une variable non réactive de `state/modificationSuivi.js`, effacée à la fermeture ; il n'est ni dans l'état réactif, ni dans l'adresse (`#/suivi/modification`, sans identifiant), ni dans `localStorage`/`sessionStorage`/`history.state`/les cookies, ni dans le DOM, ni dans la console. Le texte d'erreur de Discord est expurgé du jeton avant affichage. Un lien collé à la déclaration reste dans son champ jusqu'à l'ajout, puis il est effacé. | `GardeFousSuivisTest.php` (stockage et session après ajout, doublon, refus, export ; erreur interne dont l'exception cite le lien) ; `TrackedMessageTest.php` ; `garde-fous-suivis.test.js` (déclaration avec lien collé et écran de modification, Discord qui renvoie le jeton dans ses erreurs 400, 401, 429, 500, 503 et coupure réseau : hash, adresse, stockages, cookies, DOM, attributs, zones d'alerte et console) |
| **Isolation (critère 14)** | Chaque méthode du dépôt prend `int $userId` en premier ; chaque requête filtre `t.user_id`, et la jointure exige `w.user_id = t.user_id`. Un suivi ou un `webhook_id` d'autrui répond le même `404` qu'un suivi absent (lecture, renommage, retrait, vérification, lien). | `TrackedMessageTest.php` (« isolation… », « le dépôt n'a aucune méthode d'envoi… ») |
| **Contenu relu (XSS)** | Rendu comme du texte : `v-model` dans l'éditeur, interpolation Vue, Markdown de l'aperçu construit en nœuds Vue (aucun HTML). Aucun `v-html`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `DOMParser` dans **tout** `frontend/src`. Les adresses reçues de Discord ne vont dans un `href` qu'en `http(s)` (`javascript:` écarté) et dans un `src` d'image qu'en `https`. | `garde-fous-suivis.test.js` (texte, embeds, nom et pièces jointes piégés : aucun `<script>`, aucun `onerror`, aucun `javascript:`) ; `ecrans-suivis.test.js` |
| **CSP** | **Inchangée** : `connect-src 'self' https://discord.com` permet les `GET` et le `PATCH` vers `https://discord.com/api/v10/…` (la CSP ne filtre pas les méthodes) et rien d'autre (ni `discordapp.com`, ni `cdn.discordapp.com`, ni `http:`, ni un tiers). `img-src 'self' data: blob: https:` affiche les images des messages relus (CDN de Discord, adresses `https` des embeds), comme pour l'aperçu (réserve R1). | `SecuriteTest.php` (CSP exacte) ; `garde-fous-suivis.test.js` (chaque adresse appelée est permise par `connect-src` ; chaque image affichée par `img-src`) |
| **Écrasement involontaire** | Confirmation qui rappelle le nom du suivi ; relecture sur Discord juste avant le `PATCH` ; si le message a changé entre-temps, rien n'est écrit sans « Remplacer quand même ». Composants v2 refusés (`nonModifiable`) ; message d'un autre auteur refusé (`webhook_id` contrôlé). | `ecrans-suivis.test.js`, `suivi-discord.test.js` |
| **Quotas** | 100 suivis par compte, et le webhook collé compte dans les 50 webhooks ; comptés sous verrou de l'utilisateur, rien n'est écrit au-delà. | `TrackedMessageTest.php` |
| **Suppression** | Suppression du compte : la cascade efface les suivis. Suppression d'un webhook du site : `webhook_id` passe à `NULL`, le suivi reste listé mais ne peut plus être modifié (`409`). Dans les deux cas, rien ne change sur Discord. | `TrackedMessageTest.php` |

### 11.3 Vérifié dans l'atelier (12 décembre 2026)

- **PHP 8.5.4** : `php tests/run.php` donne **143 réussis, 0 échec, 56 ignorés** (scénarios MariaDB : pas de `DB_*` ni de MariaDB dans l'atelier).
- **Interface** : `npm test` donne **840 tests réussis, 0 échec** (40 fichiers), dont les 14 de `garde-fous-suivis.test.js`.
- **Les garde-fous échouent bien quand il le faut** (essais faits à la main puis annulés) : une clé `attachments` dans `corpsModification`, un `method: 'DELETE'` dans `discord/suivi.js` ou `state/suivis.js`, le lien recopié dans l'état réactif `edition`, un import d'`envoyerMessage` dans `state/suivis.js`, un `curl_init` vers Discord dans `TrackedMessageController` : chaque fois, au moins un test échoue.
- **Scripts externes** contre `php -S` sur `public/` (site non installé) : toutes les lignes des suivis sont conformes (`GET suivis` et les 5 `POST suivi-*` refusés en `503` sans session, `403` depuis un autre site, `no-store` ; `405` en `GET` sur les écritures, en `POST` sur `suivis`, en `DELETE`/`PATCH`/`PUT`). Les autres échecs viennent de `php -S`, qui n'applique pas les `.htaccess` (§7, §10.3).
- Aucun secret ajouté : liens factices seulement (`…/jeton-factice_…`, `GardeFouJETONfactice-…`).

### 11.4 Écarts et risques acceptés

| Écart | Gravité | Raison |
|---|---|---|
| Le lien complet passe par le navigateur pendant la modification | Faible | C'est le principe retenu (le navigateur parle à Discord, architecture §12) : il est demandé à `suivi-lien` à l'ouverture, gardé en mémoire seulement, oublié à la fermeture et à la déconnexion. Même règle que l'envoi (§10.1). |
| Le lien collé à la déclaration part en clair dans le corps du `POST suivi-ajout` | Faible | Sur HTTPS, en `POST`, jamais dans l'adresse ; chiffré dès réception, effacé de la mémoire PHP (`sodium_memzero`). |
| Les images d'un message relu sont chargées depuis leur hébergeur | Faible | Réserve R1 (§2.2) : l'adresse IP du visiteur est vue par cet hébergeur (souvent le CDN de Discord). À dire dans la politique de confidentialité (lot 7). |
| La CSP ne peut pas interdire un `POST` ou un `DELETE` vers `discord.com` | — | `connect-src` autorise un domaine, pas une méthode. La garantie « modification seule » repose donc sur le code et sur les tests ci-dessus, qui échouent à la moindre écriture interdite. |

### 11.5 À vérifier sur l'aperçu (vraie base, vrai salon Discord de test)

1. **Base** : `php tests/run.php` avec `DB_*` : les 56 scénarios MariaDB doivent passer, dont la migration v2 → v3, la cascade et le `SET NULL` de `tracked_messages`. Puis, dans phpMyAdmin, après deux suivis (l'un avec un webhook collé à la main) : `SHOW COLUMNS FROM tracked_messages;` (aucune colonne de lien ni de contenu) et `SELECT COUNT(*) FROM webhooks WHERE url_ciphertext LIKE '%discord%' OR url_ciphertext LIKE '%webhooks/%';` → 0.
2. **Scripts externes sur le site installé** : `tests/securite/verifier-exposition.sh` et `tests/e2e/apercu.sh` doivent montrer `401` (et non `503`) pour `GET suivis` et les 5 `POST suivi-*`.
3. **Discord depuis le navigateur, avec la vraie CSP d'Apache** : sur un salon de test, déclarer un message envoyé par le webhook (lien du message, puis identifiant seul), l'ouvrir, modifier un titre d'embed et le texte, confirmer. Dans les outils du navigateur (onglet Réseau) : seulement des `GET` et un `PATCH` (avec sa requête préalable `OPTIONS`) vers `discord.com`, **aucun `POST` ni `DELETE`** ; aucune violation de CSP dans la console ; le message est modifié **à la même place**, sans nouveau message, avec ses pièces jointes, son nom et son avatar (critère 18). Refaire dans un fil et dans un post de forum (critère 21).
4. **« Retirer de la liste »** : seul un `POST suivi-retrait` vers notre API part ; le message reste sur Discord (critère 20).
5. **Aucune trace du lien** : onglet Application (stockage local et de session) et barre d'adresse sans `webhooks/` ; `grep -rc "api/webhooks/" storage/logs/` → 0 après quelques erreurs provoquées (webhook supprimé dans Discord, message supprimé).
6. **Deux comptes** : le compte B ne voit ni ne peut ouvrir les suivis du compte A (critère 14).
7. **Images** : les images d'un message relu (pièce jointe affichée dans un embed, CDN de Discord) s'affichent dans l'aperçu.

---

## 12. Revue finale v1.0 (critère 30)

*Revue du 12 décembre 2026 sur tout le code de la v1.0 (`ee2b2e0`, plus les corrections ci-dessous), par l'équipe sécurité. Sources : cahier des charges §4 « Sécurité », critères 13, 14, 15, 20, 23, 24, 26 et 30 ; `docs/architecture.md` §8, §10, §17, §18 et §19 ; audits `docs/recette/lot-1-securite.md` à `lot-7-securite.md` ; chapitres 1 à 11 de ce document, dont chaque affirmation a été revérifiée dans le code actuel, pas seulement relue.*

### 12.1 Verdict

**Aucune faille grave ni moyenne : le critère 30 est tenu dans l'atelier.** La revue a trouvé deux écarts de gravité faible, corrigés avec un test qui échouait sans le correctif (§12.3) ; elle ajoute un test de vérification de l'installeur face à une base injoignable (critère 23) et une consigne de sécurité au mode d'emploi (redirection HTTPS forcée). Ce qui ne peut se voir que sur un vrai serveur, avec une vraie base, est listé au §12.5.

### 12.2 Point par point

| Point | Ce qui a été vérifié | Comment | Résultat | Correctif | Reste à vérifier sur l'aperçu ou o2switch |
|---|---|---|---|---|---|
| **XSS : texte saisi** (critère 30) | Noms, textes, embeds, messages d'erreur du serveur ; Markdown de l'aperçu ; couleurs (`:style`) | Lecture de `frontend/src` (tous les `:href`, `:src`, `:style`, `h('a')`) ; `grep` : aucun `v-html`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `DOMParser`, `eval`, `new Function` ; test `garde-fous-suivis.test.js` (interdiction dans tout `frontend/src`) | ✔ Tout est rendu par interpolation Vue ou par `h()` (nœuds texte) ; les liens Markdown ne sont produits qu'en `http(s)://` ; les couleurs sont ramenées à `#rrggbb` avant tout `:style` | — | Aucune violation de CSP dans la console sur le site installé |
| **XSS : contenu rechargé depuis Discord** (critère 30) | `suivi.js`, `conversionSuivi.js`, `reponsesDiscord.js`, `TexteDiscord.js`, `markdown.js`, `ApercuMessage.vue`, `ApercuEmbed.vue`, `ImageApercu.vue`, `Pastille.vue` | Lecture du chemin de chaque champ reçu jusqu'à l'écran ; tests `garde-fous-suivis.test.js` (texte, embeds, nom et pièces jointes piégés), `ecrans-suivis.test.js` | ✔ Texte et embeds : interpolation ou `TexteDiscord` ; liens d'embed par `lienSur` (`http(s)` seulement, `javascript:` et `data:` écartés, ni espace ni `<>"`) ; images par `imageSure` (`https` seulement, donc ni `data:` ni `javascript:`) ; avatar reconstruit sur `cdn.discordapp.com` à partir d'un hachage `[A-Za-z0-9_]+` et d'un identifiant numérique ; pièces jointes relues sans adresse (nom, taille, type) ; texte d'erreur de Discord affiché comme du texte, jeton expurgé, 300 caractères au plus | — | Point 3 du §11.5 (vrai message, vraie CSP d'Apache) |
| **Modification seule, aucun `POST` ni `DELETE` sur un message suivi** (critère 20) | Toutes les méthodes HTTP de `frontend/src` | `grep "method:"` : `GET` et `PATCH` dans `discord/suivi.js` seulement, `POST` dans l'envoi normal (`transport.js`) seulement ; garde-fous PHP et JS du §11 | ✔ Inchangé depuis la v0.6 | — | Onglet Réseau pendant une modification (§11.5, point 3) |
| **Injection SQL** (critère 30) | Toutes les requêtes de `src/` | `grep` de `query(`, `exec(`, `prepare($…)` et des concaténations dans `src/Repository`, `src/Installation.php`, `src/SchemaMigrator.php`, `src/Database.php` | ✔ Requêtes préparées partout (`ATTR_EMULATE_PREPARES = false`). Concaténations : constantes de colonnes ou de `SELECT` seulement. `exec`/`query` sans paramètre : fuseau horaire, `SELECT 1`, verrou du schéma et fichier `schema.sql`. Purge : `DELETE FROM users WHERE last_seen_at < :cutoff` ; `claim` : `UPDATE … WHERE name = :name AND value <= :threshold` | — | Rejouer les 61 scénarios MariaDB (`php tests/run.php` avec `DB_*`) |
| **Données d'autrui** (critères 14 et 30) | Les 5 dépôts PDO, toutes les routes `Guard::USER`, l'export, `suivi-lien` et `webhook-lien` | Lecture de chaque requête : chaque méthode prend `int $userId` et filtre `user_id = :u` ; jointures `w.user_id = t.user_id` ; tests d'isolation `AccountTest`, `WebhookMessageTest`, `TrackedMessageTest` | ✔ Une ressource d'autrui répond le même `404` qu'une ressource absente ; l'export ne lit que le compte de la session, donc les liens en entier ne sortent que pour leur propriétaire | — | Deux comptes sur l'aperçu (§11.5, point 6) |
| **Falsification de requête (CSRF)** (critère 30) | Routeur, `Csrf`, les 21 routes `POST`, installeur | Lecture d'`Api::applyGuard` et de `Csrf::originAllowed` ; `SecuriteComptesTest` lit la table du routeur (toute nouvelle route est contrôlée) | ✔ Toute écriture : `POST` en `application/json` (`415` sinon), `Sec-Fetch-Site` et `Origin` du même site (`403`), jeton `X-CSRF-Token` pour un compte connecté. Pas de CORS, `OPTIONS` → `405`. `GET legal` et `GET etat` sont publics et en lecture seule. Installeur : jeton de 32 octets par session, `hash_equals`, cookie `SameSite=Strict` | — | `verifier-exposition.sh` section 5 sur le site installé : `403` depuis un autre site, `401` sans session |
| **Installeur réutilisable** (critères 24 et 30) | `public/install.php`, `src/Install/*`, `src/Installation.php` | Lecture ; test `SecuriteTest` (`403` sans formulaire ni session, même en `POST` direct) ; essai contre `php -S` avec un `storage/install.lock` : `install.php` → `403`, `POST ?etape=4` → `403` | ✔ Verrou (`storage/install.lock` **ou** `settings.installed_at`) contrôlé avant toute session, tout paramètre et toute méthode. Configuration jamais écrasée par une autre session (étape 4). Étape 5 (éditeur, contact) inaccessible sans être passé par l'étape 4 dans la même session. Une base momentanément injoignable sans fichier de verrou ne rouvre que l'étape 1 : l'étape 2 exige une connexion réussie, et l'étape 4 refuse d'écraser la configuration | — | `install.php` → `403` sur le site installé (`verifier-exposition.sh` sans `--avant-installation`) ; le supprimer ensuite (`INSTALLATION.md`, étape 5) |
| **Installeur : session, échappement, droits, erreurs, base injoignable** (critère 23) | `views/layout.php`, `ConfigWriter`, `AppKey`, `Installer::connect` | Lecture de chaque sortie de la vue ; nouveau test « installeur, base injoignable (critère 23) » | ✔ Toute valeur affichée passe par `htmlspecialchars` (`ENT_QUOTES`, `ENT_SUBSTITUTE`), éditeur et contact compris ; CSP à nonce sans script. `config/config.local.php` et `storage/app-key.php` en `0600` (fichier temporaire créé en `0600`, par `tempnam` ou sous `umask(0077)`, avant d'y écrire, puis renommé ou lié) ; `var_export`, donc aucune saisie ne devient du code. Erreurs : phrases en français, détail technique au journal après `Database::redact` (aucun accès dans la page, vérifié par test). Base injoignable : étape 1 affichée, puis « Le serveur de base de données ne répond pas » à l'étape 2, sans plantage | **Adresse de contact** : voir §12.3 (`4c4bacd`) | Droits réels des fichiers dans le gestionnaire de fichiers de cPanel (`0600`) |
| **Pages légales et route `legal`** | `LegalController`, `EcranLegal.vue`, `TexteLegal.vue`, `legal/inline.js`, `state/legal.js` | Lecture ; tests `PagesLegalesTest` et `legal-ecran.test.js` (valeurs piégées) | ✔ Lecture seule, publique, toujours `200` sans fuite d'accès ; valeurs de la base rendues comme du texte. ✖ **Corrigé** : une adresse comme `contact?bcc=espion@exemple.org`, acceptée par `FILTER_VALIDATE_EMAIL` et par `adresseValide`, ajoutait un destinataire caché (ou un objet, un texte imposé) au lien `mailto:` | `4c4bacd` (§12.3) | — |
| **Purge des comptes inactifs** | `InactiveAccountPurger`, `PdoUserRepository::deleteInactiveBefore`, `PdoSettingsRepository::claim` | Lecture ; tests `PagesLegalesTest` (24 mois ± 1 jour, une fois par 24 h, compte actif intact, panne journalisée sans message) | ✔ Seuls les comptes dont `last_seen_at` est antérieur à « maintenant − 24 mois » partent. Un compte connecté ne peut pas être visé : la connexion et chaque jour d'usage rafraîchissent `last_seen_at`, et une session dure 90 jours au plus. Requêtes préparées, horloge en UTC, aucune donnée personnelle au journal | — | Scénarios MariaDB de la purge (cascade réelle) |
| **Journaux** (critère 13 et durée de 90 jours) | Tous les `error_log` de `src/` ; rotation et durée de conservation de `storage/logs/` | `grep error_log` ; tests existants « aucun journal ne contient le lien » (§10.3, §11.2) | ✔ Jamais de lien ni de jeton : classe d'exception, identifiant numérique, ou message expurgé des accès. ✖ **Corrigé** : la durée de 90 jours, exigée par le cahier des charges §4 et annoncée dans la politique de confidentialité, n'était pas codée | `af21664` (§12.3) | `grep -rc "api/webhooks/" storage/logs/` → 0 ; présence de `php-AAAA-MM-JJ.log` et de `.derniere-purge` après une visite |
| **Limites de connexion et d'inscription** (critère 15) | `RateLimiter`, `Authenticator` | Lecture ; tests `SecuriteComptesTest` (rafales, réservation avant vérification) | ✔ Inchangé depuis la v0.5 : 5 échecs par 15 min, par identifiant **et** par IP, non contournable en rafale ; 5 inscriptions par IP en 24 h ; champ piège | — | Sur l'aperçu, la limite par IP est collective (proxy, §10.4) |
| **Cookies et session** | `SessionCookie`, `PhpSessionStore`, `Authenticator::currentUser` | Lecture ; `AccountTest`, sonde de fixation (`Fixtures/fixation_probe.php`) | ✔ `HttpOnly`, `SameSite=Strict`, `Secure` en HTTPS, `use_strict_mode`, nouvel identifiant à chaque connexion, `auth_version` relu à chaque requête | — | Attributs du cookie dans les outils du navigateur, en HTTPS |
| **En-têtes, CSP, aucune ressource tierce** (critère 26) | `public/.htaccess`, `SecurityHeaders.php`, `public/index.html` et `public/assets/` | `SecuriteTest` (CSP exacte, aucun domaine tiers, aucun script ni style en ligne, aucun `eval` dans le build) ; aucun `.map` dans `public/assets/` | ✔ `connect-src 'self' https://discord.com` ; scripts, styles et polices servis par le site ; API et installeur avec leur propre CSP et `no-store`. HTTPS : voir la ligne suivante | — | `verifier-exposition.sh` sur le site final (en-têtes d'Apache ou de LiteSpeed) |
| **HTTPS** (critère 26) | Mode d'emploi | Lecture d'`INSTALLATION.md` | ✖ Le mode d'emploi faisait activer AutoSSL, mais pas « Forcer la redirection HTTPS » : un visiteur qui tapait `http://` pouvait se connecter en clair (le cookie n'est alors pas `Secure`, et HSTS n'est envoyé qu'en HTTPS) | Consigne ajoutée à `INSTALLATION.md` (étape 2) (§12.3) | `http://` → `https://` sur le site final |
| **Fichiers refusés depuis le web** (critère 24) | `.htaccess` racine, `public/.htaccess`, `config/`, `src/`, `storage/`, `database/` ; `vendor/` | Lecture ; `verifier-exposition.sh` contre `php -S` (§12.4) ; auto-test de l'installeur (`ExposureCheck`, tests `SecuriteTest`) | ✔ Inchangé : `src/`, `config/`, `storage/`, `vendor/`, `database/` hors de la racine web ou en `403` ; seuls `index.php` et `install.php` s'exécutent dans `public/` | — | `verifier-exposition.sh` sur le site final, dans le montage réellement utilisé |
| **Secrets** | Fichiers suivis et tout l'historique git | Recherche de liens de webhook, de mots de passe et de clés ; `git ls-files` (ni `.env`, ni `config.local.php`, ni `app-key.php`, ni `install.lock`) | ✔ Seulement des liens factices (`JETON_BIDON_POUR_TEST`, `jeton-factice_…`, `SecretTokenAbc123_-xyz`…) | — | — |
| **Dépendances** | `composer.lock`, `frontend/package-lock.json` | `composer audit` et `npm audit --omit=dev` (§12.4) | ✔ Aucune dépendance PHP ; aucune vulnérabilité connue côté interface | — | Relancer les deux audits à chaque livraison |

### 12.3 Corrections

| Commit | Problème | Gravité | Correction | Test qui échouait sans le correctif |
|---|---|---|---|---|
| `4c4bacd` | **Lien `mailto:` détournable.** `FILTER_VALIDATE_EMAIL` (installeur, étape 5) et `adresseValide` (interface) acceptaient `?`, `&`, `=` et `%` avant le `@`. L'adresse `contact?bcc=espion@exemple.org` donnait le lien `mailto:contact?bcc=espion@exemple.org` : chaque e-mail écrit depuis les pages légales partait aussi, en copie cachée, à un tiers (ou avec un objet, un texte imposés). Il faut pouvoir écrire dans `settings` (installation, base) : d'où la gravité faible. | Faible | Même règle des deux côtés (`Installer::CONTACT_PATTERN`, `adresseValide`) : lettres, chiffres, `.`, `_`, `+`, `-` avant le `@`, puis un nom de domaine. L'installeur l'explique en français ; l'interface affiche un texte de repli, jamais un lien, pour une adresse déjà enregistrée qui ne la respecte pas. | `SecuriteTest` : « installeur étape 5 : une adresse de contact qui détournerait le lien mailto: est refusée » ; `legal-ecran.test.js` : « revue v1.0 : une adresse qui ajouterait des destinataires… » |
| `af21664` | **Journaux gardés sans limite.** Le cahier des charges (§4 « RGPD ») et la politique de confidentialité annoncent 90 jours, mais rien ne purgeait `storage/logs/` (fichiers mensuels, jamais effacés). | Faible (conformité) | Un journal par jour (`php-AAAA-MM-JJ.log`). `App\LogPurger` efface ceux dont le jour a 89 jours ou plus, et les anciens fichiers mensuels dont le dernier jour a 89 jours ou plus ; aucune ligne ne dépasse donc 90 jours. Purge paresseuse depuis `GET moi`, au plus une fois par 24 h (fichier témoin `storage/logs/.derniere-purge`), **même sans base**, sans jamais faire échouer la requête. Seuls les fichiers `php-…log` sont touchés. | `PagesLegalesTest` : « journaux : purge déclenchée par la route « moi »… » (échoue sans l'appel dans `AccountController::me`), « journaux : 90 jours au plus… » |
| `71054cb` | **HTTP non redirigé** : le mode d'emploi n'indiquait pas l'option « Forcer la redirection HTTPS » de cPanel. | Faible (configuration) | `INSTALLATION.md` (étape 2) : l'activer, vérifier `http://` → `https://`, sinon décommenter la redirection de `public/.htaccess` ; protection facultative du site de test (section C). | Documentation : à vérifier sur o2switch (§12.5) |

Test de vérification ajouté sans correction (`5a96577`) : « installeur, base injoignable (critère 23) » (étape 1 affichée malgré la base injoignable ; à l'étape 2, message clair, ni nom de base, ni utilisateur, ni mot de passe, ni `SQLSTATE`).

### 12.4 Vérifié dans l'atelier (12 décembre 2026)

- **PHP 8.5.4** : `php tests/run.php` donne **156 réussis, 0 échec, 61 ignorés**. Les 61 ignorés sont les scénarios MariaDB : ni `DB_*` ni MariaDB dans l'atelier.
- **Interface** : `npm test` donne **857 tests réussis, 0 échec** (41 fichiers) ; `public/` recompilé (`npm ci && npm run build`).
- **`composer audit`** (Composer 2.9.5) : « No packages - skipping audit ». Le projet n'a **aucune dépendance PHP** : `composer.json` ne demande que PHP et des extensions (`json`, `pdo`, `pdo_mysql`, `sodium`).
- **`npm audit --omit=dev`** (npm 11.21.3, Node 26.15.0) : **found 0 vulnerabilities** (seule dépendance livrée : `vue`). `npm audit` complet, outils de construction compris : 0 aussi.
- **`tests/securite/verifier-exposition.sh`** contre `php -S 127.0.0.1:8765 -t public` (site non installé, sans base) :
  - `--avant-installation` : 39 points conformes, **6 non conformes**, tous dus à `php -S`, qui n'applique pas les `.htaccess` : `/.htaccess` et `/.user.ini` servis (`200`), et pas de CSP, `nosniff`, `Referrer-Policy` ni `Permissions-Policy` sur les fichiers statiques. Des 25 adresses internes, ces 2 fichiers mis à part, les 23 autres répondent la page d'accueil (« non exposé »). Les routes de compte répondent `503` (comptes indisponibles : site non installé), ce qui est **attendu** ici ; `GET legal` → `200`, `no-store`, sans cookie ; les `POST` d'un autre site → `403` ; `text/plain` → `415` ; `OPTIONS` → `405`.
  - Avec un `storage/install.lock` posé pour l'essai, puis retiré : `install.php` → **`403`** (installeur verrouillé), `POST install.php?etape=4` → `403`. Mêmes 6 écarts dus à `php -S`.
- Revue des `.htaccess` : `INSTALLATION.md`, `scripts/` et `dist/` ne sont pas dans la liste des `403` explicites du `.htaccess` racine, mais toute adresse qui n'y figure pas est réécrite vers `public/`, où ils n'existent pas (`404`) : rien n'est exposé.

### 12.5 Reste à vérifier sur l'aperçu ou sur o2switch (Apache ou LiteSpeed, vraie base)

1. `php tests/run.php` avec `DB_*` : les **61 scénarios MariaDB** doivent passer (isolation, quotas, cascade, `SET NULL`, purge des comptes inactifs, route `legal`).
2. Sur le site **installé** : `tests/securite/verifier-exposition.sh https://…/` (sans `--avant-installation`) et `tests/e2e/apercu.sh` → aucun point non conforme ; `401` (et non `503`) sans session ; `install.php` → `403`.
3. `http://` renvoie vers `https://` ; `Strict-Transport-Security` présent en HTTPS ; aucune violation de CSP dans la console (éditeur, bibliothèque, pages légales, modification d'un suivi).
4. Installation réelle : à l'étape 5, l'adresse `contact?bcc=x@exemple.fr` est refusée avec le message en français ; une adresse simple apparaît en bouton « ✉ » sur `#/legal/contact`.
5. Droits dans le gestionnaire de fichiers : `config/config.local.php` et `storage/app-key.php` en `0600`.
6. Journaux : après une visite, `storage/logs/` contient `php-AAAA-MM-JJ.log` et `.derniere-purge` ; `grep -rc "api/webhooks/" storage/logs/` → 0 ; un ancien `php-AAAA-MM.log` de plus de 90 jours a disparu.
7. Messages suivis : points 3 à 7 du §11.5 (seulement des `GET` et un `PATCH` vers `discord.com`, deux comptes isolés).
8. Fait au passage de `VERSION` à 1.0.0 : `X-Robots-Tag` retiré de `public/.htaccess`, `public/robots.txt` remplacé (§9).

### 12.6 Risques acceptés, rappel

Inchangés : §10.4 (identifiant pris reconnaissable à l'inscription, blocage de 15 minutes provoqué par un tiers, limite par IP collective derrière un proxy, caractères bidirectionnels dans les noms) et §11.4 (le lien complet passe par le navigateur pendant un envoi ou une modification ; images chargées depuis leur hébergeur, réserve R1 ; la CSP ne peut pas interdire une méthode). S'y ajoutent :

| Écart | Gravité | Raison |
|---|---|---|
| L'installeur est ouvert à tous **avant** la fin de l'installation | Faible | Inhérent à un installeur web ; l'installation se fait juste après l'envoi des fichiers, et le site de test peut être protégé par mot de passe (`INSTALLATION.md`, section C). Avec des accès `DB_*` fournis par l'environnement (aperçu), l'étape 2 ne demande aucun secret. |
| Les purges (comptes, journaux) n'ont lieu que si quelqu'un ouvre le site | Très faible | Pas de cron chez o2switch. Un site que personne n'ouvre n'écrit pas non plus de nouveaux journaux ; la première visite rattrape tout le retard. |
| `vendor/` n'a pas son propre `.htaccess` | Très faible | Hors de la racine web dans le montage recommandé, `403` par le `.htaccess` racine dans le montage de repli ; ses fichiers ne font que déclarer des classes. Composer l'installe sur le serveur : un `.htaccess` versionné n'y survivrait pas. |
