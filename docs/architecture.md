# Architecture — Discord Webhook Messages

*Version 1.0 — 11 décembre 2026 — lot 0 (v0.1). Rédigée par l'architecte de l'équipe.*
*Mise à jour du 12 décembre 2026 — lot 5 (v0.5) : comptes, webhooks et messages enregistrés (§17), avec retouches des §1 à §4, §6, §7, §14 et §16.*
*Mise à jour du 12 décembre 2026 — lot 6 (v0.6) : messages suivis, modification seule (§18), avec retouches des §1, §12 et §17.1.6.*
*Sources : cahier des charges v1.3 (§3 « Livraison et installation », §4, §5), `docs/cadrage/technique.md`, `docs/faisabilite.md` (P1, N1 à N7, M3), maquette `docs/maquettes/installation.html`, contraintes de l'atelier MilForge.*

Ce document **fixe les décisions techniques** du socle. Les tâches suivantes les appliquent sans les rediscuter. Si une décision doit changer, on modifie d'abord ce document, dans un commit `docs:` séparé.

Quand ce document s'écarte de `docs/cadrage/technique.md` (par exemple `backend/` → `src/` + `public/`), **c'est ce document qui fait foi**.

---

## Sommaire

1. [Résumé des décisions](#1-résumé-des-décisions)
2. [Arborescence du dépôt](#2-arborescence-du-dépôt)
3. [Configuration : ordre de résolution](#3-configuration--ordre-de-résolution)
4. [Racine de domaine ou sous-dossier : les chemins](#4-racine-de-domaine-ou-sous-dossier--les-chemins)
5. [Interface Vue : build vers `public/`, suivi dans git](#5-interface-vue--build-vers-public-suivi-dans-git)
6. [API PHP](#6-api-php)
7. [Base de données](#7-base-de-données)
8. [Installation : `install.php`](#8-installation--installphp)
9. [Hébergement o2switch : les deux montages](#9-hébergement-o2switch--les-deux-montages)
10. [En-têtes de sécurité et CSP](#10-en-têtes-de-sécurité-et-csp)
11. [Livraisons, mises à jour et fichiers des visiteurs](#11-livraisons-mises-à-jour-et-fichiers-des-visiteurs)
12. [Plan B : relais PHP vers Discord (emplacement seulement)](#12-plan-b--relais-php-vers-discord-emplacement-seulement)
13. [Tests](#13-tests)
14. [Conventions de nommage et de code](#14-conventions-de-nommage-et-de-code)
15. [Commandes](#15-commandes)
16. [Points ouverts à confirmer](#16-points-ouverts-à-confirmer)
17. [Lot 5 (v0.5) : comptes, webhooks et messages enregistrés](#17-lot-5-v05--comptes-webhooks-et-messages-enregistrés)
18. [Lot 6 (v0.6) : messages suivis, modification seule](#18-lot-6-v06--messages-suivis-modification-seule)
19. [Lot 7 (v1.0) : pages légales, pied de page et purge des comptes inactifs](#19-lot-7-v10--pages-légales-pied-de-page-et-purge-des-comptes-inactifs)

---

## 1. Résumé des décisions

| Sujet | Décision |
|---|---|
| Racine web | **`public/`**, et rien d'autre n'est exposé. |
| Code PHP | `src/`, espace de noms `App\`, autoload PSR-4 par Composer, autoloader de secours dans `src/bootstrap.php`. |
| PHP | Cible **8.5** (o2switch et aperçu). Compatibilité minimale **8.2** : on n'écrit que de la syntaxe 8.2. Extensions requises : `pdo_mysql`, `sodium`. |
| Dépendances PHP | Aucune au lot 0. `composer.json` et `composer.lock` suivis, `vendor/` ignoré. |
| Base | MariaDB, `utf8mb4`. Schéma unique et rejouable : `database/schema.sql`. Lot 0 : table `settings` seule. |
| Configuration | `getenv('DB_*')` d'abord, puis `config/config.local.php` (écrit par `install.php`, ignoré par git). Modèle : `config/config.example.php`. |
| Interface | Vue 3 + Vite, JavaScript, sources dans `frontend/`, compilée dans `public/index.html` + `public/assets/`. **Le résultat compilé est suivi dans git.** |
| Chemins | **Tout est relatif** : base Vite `./`, appels `api/index.php?route=…`, routage Vue par hash (`#/…`). `MILFORGE_BASE_PATH` seulement pour un chemin absolu indispensable. |
| API | Point d'entrée unique `public/api/index.php`, route passée en paramètre : `api/index.php?route=etat`. Aucune réécriture d'URL nécessaire. |
| Version | Fichier `VERSION` à la racine (`0.1.0`), lu par PHP, injecté dans l'interface au build. |
| Installeur | `public/install.php`, 6 étapes de la maquette. Verrou : `storage/install.lock` **et** `installed_at` dans `settings`. |
| Hébergement | Montage (a) recommandé : la racine du (sous-)domaine pointe sur `public/`. Montage (b) de repli : `.htaccess` racine qui renvoie vers `public/` et refuse le reste. |
| Sécurité | CSP stricte sans `unsafe-inline`, script anti-flash dans un fichier séparé, aucune ressource tierce. |
| Comptes (lot 5) | Identifiant + mot de passe (Argon2id), session `dwm_session` dans `storage/sessions/`, écritures en `POST` JSON avec contrôle d'origine et jeton `X-CSRF-Token`, 5 échecs de connexion par quart d'heure. Détails : §17. |
| Webhooks et messages enregistrés (lot 5) | Liens chiffrés (`sodium_crypto_secretbox`, `app.key`, copie de secours dans `storage/`), jamais affichés en entier ; lien complet remis au propriétaire par `POST webhook-lien` pour l'envoi direct. Messages au format du brouillon v3, sans lien ni fichiers. 50 webhooks, 200 messages, 64 Kio. Toute ressource d'un autre compte : `404`. Détails : §17. |
| Messages suivis (lot 6) | Table `tracked_messages` (schéma v3) : nom, `webhook_id` (`ON DELETE SET NULL`) et identifiants Discord du message et du fil, **aucun contenu**. Webhook collé à la main enregistré d'office. 100 suivis par compte. Lecture `GET` et modification `PATCH` directement depuis le navigateur par `frontend/src/discord/suivi.js`, sans aucune fonction `POST` ni `DELETE` ; corps du `PATCH` limité à `content`, `embeds`, `allowed_mentions`. Détails : §18. |

---

## 2. Arborescence du dépôt

Légende : **[suivi]** versionné dans git · **[généré]** produit par `npm run build`, mais suivi dans git · **[ignoré]** jamais dans git · **[exécution]** créé sur le serveur, jamais livré.

```
/                                   Racine du projet (= dossier décompressé sur le serveur)
├── VERSION                         [suivi] Numéro de version unique : 0.1.0
├── composer.json                   [suivi] PHP >= 8.2, ext-pdo_mysql, ext-sodium, autoload App\ → src/
├── composer.lock                   [suivi] Figé ; la livraison fait « composer install --no-dev »
├── .htaccess                       [suivi] Montage (b) seulement : renvoie tout vers public/ (§9)
├── .gitignore  .gitattributes  .editorconfig   [suivi]
│
├── public/                         ★ SEULE RACINE WEB
│   ├── index.html                  [généré] Page de l'application Vue
│   ├── assets/                     [généré] JS/CSS à empreinte, polices, favicon
│   ├── theme-init.js               [généré] Script anti-flash, copié depuis frontend/static/ (§5.4)
│   ├── api/
│   │   └── index.php               [suivi] Point d'entrée unique de l'API (≈ 10 lignes, délègue à src/)
│   ├── install.php                 [suivi] Installeur (≈ 10 lignes, délègue à src/Install/)
│   ├── .htaccess                   [suivi] En-têtes, types MIME, cache, refus des fichiers cachés (§10)
│   ├── robots.txt                  [suivi] « Disallow: / » tant que le site est en version 0.x
│   └── uploads/                    [exécution] Réservé aux fichiers des visiteurs (aucun en V1)
│
├── src/                            Code PHP, espace de noms App\ (PSR-4)
│   ├── bootstrap.php               Amorçage : APP_ROOT, erreurs, fuseau UTC, autoload (§6.1)
│   ├── Config.php                  App\Config : ordre de résolution (§3), version() lit VERSION
│   ├── Database.php                App\Database : connexion PDO
│   ├── SchemaMigrator.php          App\SchemaMigrator : rejoue schema.sql, ensureUpToDate()
│   ├── Installation.php            App\Installation : état d'installation, table settings
│   ├── Clock.php  Quotas.php  Services.php   (lot 5) Horloge, quotas, conteneur des dépôts (§17.9)
│   ├── Http/                       Api (routeur, table des routes, gardes), JsonResponse, Request,
│   │                               SecurityHeaders, StatusController (route « etat ») ; lot 5 : Context,
│   │                               ApiError, AccountController, ExportController, WebhookController, MessageController
│   ├── Auth/                       (lot 5) Authenticator, PasswordHasher, PasswordPolicy, UsernamePolicy, sessions
│   ├── Security/                   (lot 5) AppKey, WebhookCipher, WebhookUrl, Csrf, RateLimiter, IpHasher
│   ├── Repository/                 (lot 5) Interfaces des dépôts ; Pdo/ : implémentations MariaDB
│   ├── Validation/                 (lot 5) Name, MessageContent
│   ├── Install/                    Installer, Checks, ConfigWriter, ExposureCheck
│   │   └── views/                  Gabarits HTML de install.php (PHP natif, échappés)
│   └── Discord/                    (Plan B seulement, §12 — rien au lot 0)
│
├── config/
│   ├── config.example.php          [suivi] Modèle, valeurs factices uniquement
│   └── config.local.php            [ignoré] Écrit par install.php : accès base, clé, chemin de base
│
├── database/
│   └── schema.sql                  [suivi] Schéma complet, rejouable sans erreur (§7)
│
├── storage/                        [exécution] Jamais touché par une livraison
│   ├── .gitkeep                    [suivi] Seul fichier versionné du dossier
│   ├── .htaccess                   [exécution] « Require all denied », écrit par install.php
│   ├── install.lock                [exécution] Verrou d'installation (§8.4)
│   ├── logs/                       [exécution] Journaux applicatifs (90 jours max, jamais de webhook en clair)
│   ├── sessions/                   [exécution] Sessions de l'installeur (dwm_install) et des comptes (dwm_session, lot 5)
│   └── app-key.php                 [exécution] Copie de secours de la clé de chiffrement (lot 5, §17.6.1), 0600
│
├── vendor/                         [ignoré] Installé par Composer à la livraison
│
├── frontend/                       Sources de l'interface (ne part pas chez l'hébergeur)
│   ├── package.json  package-lock.json   [suivi] npm ci
│   ├── vite.config.js              [suivi] base './', outDir '../public' (§5)
│   ├── index.html                  [suivi] Gabarit HTML d'entrée de Vite
│   ├── scripts/clean-public.mjs    [suivi] Vide public/index.html et public/assets/ avant le build
│   ├── static/theme-init.js        [suivi] Script anti-flash, copié tel quel dans public/theme-init.js (§5.4)
│   ├── src/
│   │   ├── main.js  App.vue  router.js
│   │   ├── api/client.js           Appels relatifs « api/index.php?route=… », jeton CSRF (lot 5, §17.10.3)
│   │   ├── state/                  message, brouillon, webhook, envoi… ; lot 5 : compte, bibliotheque, destination
│   │   ├── components/  views/     Composants (PascalCase.vue), écrans
│   │   ├── discord/                limits.js (fichier unique des limites Discord), transport.js…
│   │   ├── styles/                 CSS maison, thèmes par variables
│   │   └── assets/fonts/           Polices libres en woff2, hébergées chez nous
│   └── tests/unit/                 Tests Vitest de l'interface
│
├── tests/                          Ne part pas chez l'hébergeur
│   ├── run.php                     Lanceur de tests PHP sans dépendance
│   ├── php/                        Tests PHP (*Test.php) ; php/Doubles/ : dépôts et session en mémoire (lot 5)
│   └── navigateur/                 Page de test navigateur → Discord du lot 0 (§13)
│
└── docs/                           Ne part pas chez l'hébergeur
```

**Règle d'or :** l'arborescence du projet reste **entière** sur le serveur. `public/api/index.php` et `public/install.php` trouvent le code par un chemin relatif fixe (`dirname(__DIR__, 2) . '/src/bootstrap.php'` et `dirname(__DIR__) . '/src/bootstrap.php'`). On ne déplace jamais `public/` seul.

---

## 3. Configuration : ordre de résolution

La configuration est lue **une seule fois par requête** par `App\Config::load()`. Aucun autre code ne lit `config.local.php` directement, et `getenv()` n'est lu ailleurs que par l'installeur, pour trois besoins limités : `Installer::dbFromEnv()` teste si `DB_NAME` est défini (les accès eux-mêmes viennent ensuite de `Config::load()->database()`), `Installer::readDbForm()` lit `DB_HOST` pour l'ajouter aux hôtes de base autorisés, et `src/Install/views/layout.php` pré-remplit le formulaire de l'étape 2 avec `DB_HOST`, `DB_NAME` et `DB_USER` (jamais `DB_PASSWORD`).

### 3.1 Les sources, dans l'ordre

| Ordre | Source | Contenu |
|---|---|---|
| 1 | **Variables d'environnement**, lues par `getenv()` | `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_PORT` (facultative), `MILFORGE_BASE_PATH` |
| 2 | **`config/config.local.php`**, s'il existe | Tableau PHP renvoyé par `return [...]` : blocs `db` et `app` |
| 3 | **Valeurs par défaut** du code | `db.host = localhost`, `db.port = 3306`, `app.base_path = /` |

### 3.2 Le bloc « base de données » : jamais de mélange

- **Si `getenv('DB_NAME')` est définie et non vide**, tout le bloc `db` vient de l'environnement :
  - `host` = `DB_HOST`, ou `localhost` si absente ;
  - `port` = `DB_PORT`, ou `3306` si absente ;
  - `name` = `DB_NAME` ;
  - `user` = `DB_USER` (obligatoire : si absente, la base est « non configurée ») ;
  - `password` = `DB_PASSWORD`, ou chaîne vide si absente.
- **Sinon**, tout le bloc `db` vient de `config/config.local.php`.
- **Sinon**, la base est **non configurée** : l'API répond `"database": "not_configured"` et `install.php` demande les accès.

On ne combine **jamais** un utilisateur venu d'une source et un mot de passe venu de l'autre : c'est la source de bugs incompréhensibles.

*Cas concrets :* l'aperçu MilForge fournit `DB_*` → l'environnement gagne, et `install.php` affiche les accès comme « fournis par l'hébergement » (sans le mot de passe) au lieu du formulaire. Chez MilFister sur o2switch, il n'y a pas de `DB_*` → `config.local.php`, écrit par `install.php`.

### 3.3 Les autres réglages

| Réglage | Source 1 | Source 2 | Défaut |
|---|---|---|---|
| `app.key` (clé de chiffrement des webhooks, 32 octets en base64) | — | `config.local.php`, puis la copie de secours `storage/app-key.php` (lot 5, §17.6.1) | aucune : les fonctions de chiffrement refusent de travailler (`503 encryption_key_missing`, §17.6.4) |
| `app.base_path` (§4) | `MILFORGE_BASE_PATH` | `config.local.php` | `/` |

La clé n'est **jamais** dans l'environnement ni dans git : elle est générée par `install.php` (`sodium_crypto_secretbox_keygen()`) et vit dans `config.local.php`. **Lot 5** : une copie de secours est écrite dans `storage/app-key.php` (hors web, jamais touché par une livraison), et `Config::load()` la lit si la clé de `config.local.php` manque ou n'est pas valide. L'API ne génère **jamais** de clé. Voir §17.6.1 et §17.11.3.

### 3.4 Format et écriture de `config.local.php`

- Même forme que `config/config.example.php` : garde `if (!defined('APP_ROOT')) { http_response_code(404); exit; }` puis `return [...]`.
- Écrit **uniquement** par `App\Install\ConfigWriter`, avec `var_export()` du tableau : une valeur saisie ne peut **jamais devenir du code** (N2).
- Écriture **atomique** : fichier temporaire dans `config/`, puis `rename()`. Droits `0600`.
- Le mot de passe de la base n'est **jamais affiché** ni journalisé.

---

## 4. Racine de domaine ou sous-dossier : les chemins

Le même build doit marcher à `https://exemple.fr/` comme à `https://apercu.exemple/<projet>/`.

**Règle : aucun chemin absolu commençant par `/` dans le HTML, le JS, le CSS ou le PHP qui produit des URL.**

| Où | Comment |
|---|---|
| Ressources de l'interface | Vite `base: './'` → `./assets/index-AbC123.js` |
| Polices et images dans le CSS | Importées depuis `src/` : Vite écrit des URL relatives à la feuille de style |
| Appels d'API | `fetch('api/index.php?route=etat')`, relatif au document |
| Navigation de l'interface | **Routage par hash** (`createWebHashHistory()`) : l'URL du document reste toujours `…/` ou `…/index.html`, donc les chemins relatifs ne cassent jamais |
| Liens vers l'installeur | `install.php` (relatif) |
| Formulaires d'`install.php` | `action=""` ou `action="install.php?etape=3"` (relatif) |

**`MILFORGE_BASE_PATH` n'est lu que lorsqu'un chemin absolu est indispensable**, c'est-à-dire :
- le **chemin des cookies** (session des comptes `dwm_session`, lot 5, voir §17.2 ; session de l'installeur) ;
- rien d'autre au lot 0.

Le chemin de base est obtenu par `Config::basePath()` : `MILFORGE_BASE_PATH` si définie, sinon `app.base_path` de `config.local.php`, sinon `/`. Il est toujours normalisé avec une barre au début et à la fin (`/projet/`).

`install.php` remplit `app.base_path` à l'étape 4, en le déduisant de **`REQUEST_URI`** (l'URL vue par le navigateur, avant toute réécriture) : `dirname` du chemin de `install.php`. On n'utilise **pas** `SCRIPT_NAME`, qui contient `/public/` dans le montage (b).

---

## 5. Interface Vue : build vers `public/`, suivi dans git

### 5.1 Principe

- Sources dans `frontend/`. Node n'est **jamais** nécessaire sur l'hébergeur.
- `npm run build` écrit **directement** dans `public/` : `public/index.html` et `public/assets/`.
- Le build **ne vide pas** `public/` : `api/`, `install.php`, `.htaccess`, `robots.txt` et `uploads/` sont intouchables.
- Le résultat compilé **est commité** avec les sources qui l'ont produit, dans le même commit. Un commit qui modifie `frontend/src/` sans rebuild est une erreur.

### 5.2 `frontend/vite.config.js` (forme imposée)

```js
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { readFileSync } from 'node:fs'

const version = readFileSync(new URL('../VERSION', import.meta.url), 'utf8').trim()

export default defineConfig({
  base: './',                         // chemins relatifs : racine ou sous-dossier
  publicDir: 'static',                // copié tel quel dans public/ (theme-init.js…)
  plugins: [vue()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: {
    outDir: '../public',
    emptyOutDir: false,               // NE PAS vider public/ (api/, install.php, .htaccess)
    assetsDir: 'assets',
    sourcemap: false,
  },
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },   // dev : php -S sur le port 8000
  test: { include: ['tests/unit/**/*.test.js'], environment: 'happy-dom' },
})
```

### 5.3 Nettoyage avant build

Comme `emptyOutDir` est à `false`, les anciens fichiers à empreinte s'accumuleraient. `frontend/package.json` déclare donc :

```json
"scripts": {
  "dev": "vite",
  "prebuild": "node scripts/clean-public.mjs",
  "build": "vite build",
  "test": "vitest run"
}
```

`scripts/clean-public.mjs` supprime **exactement** `../public/index.html` et `../public/assets/`, et rien d'autre. Les fichiers de `frontend/static/` (aujourd'hui `theme-init.js` seul) ne sont pas supprimés par ce nettoyage : Vite les recopie, en écrasant l'ancienne version, à chaque build (`frontend/static/theme-init.js` → `public/theme-init.js`).

Versions : dernière version stable de Vue 3, Vite, `@vitejs/plugin-vue`, Vitest et happy-dom au moment de l'installation, figées par `package-lock.json`. Node 20 ou plus sur le poste de build. Licences permissives uniquement : MIT pour les dépendances livrées (vue) ; pour les outils de développement et de test, qui ne partent pas chez l'hébergeur, MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, MPL-2.0 (lightningcss, outil de build de Vite, sans modification) et BlueOak-1.0.0 (glob, minimatch, forcés par overrides pour corriger des vulnérabilités).

### 5.4 Thème sans flash, compatible CSP

- `frontend/static/theme-init.js`, copié dans `public/theme-init.js` : petit script **classique** (pas un module), chargé **bloquant** dans le `<head>` de `frontend/index.html` **avant** la feuille de style :
  `<script src="./theme-init.js"></script>`
- Il lit `localStorage['dwm.theme']` (`auto` | `light` | `dark`, `auto` par défaut), résout `auto` avec `matchMedia('(prefers-color-scheme: dark)')`, puis pose `data-theme="light|dark"` et `data-theme-choice="…"` sur `<html>`. Il est entouré d'un `try/catch` (navigation privée).
- `<meta name="color-scheme" content="light dark">` dans le gabarit.
- **Aucun script en ligne, aucun attribut `style=""` dans le HTML** : la CSP les refuse (§10).

### 5.5 Version affichée

`__APP_VERSION__` est remplacé au build par le contenu de `VERSION`. Le pied de page l'affiche discrètement (« Version 0.3.0 » en v0.3). L'API renvoie la même valeur, lue par PHP : si les deux diffèrent, c'est que le build n'a pas été refait.

### 5.6 Contenu de la v0.1

Une page d'accueil quasi vide, aux couleurs de la maquette : nom du site, sélecteur de thème Automatique / Clair / Sombre, pied de page avec la version, et un encadré d'état alimenté par `api/index.php?route=etat` (« Installé », « Base de données joignable »), avec un lien vers `install.php` si le site n'est pas installé.

### 5.7 Modèle du message, des embeds et brouillon (v0.3, complété en v0.4)

**Modèle.** L'état du message est un seul objet réactif, `frontend/src/state/message.js` : `{ content, username, avatar_url, embeds, proteger, silencieux, masquerLiens, fil, filId, forum, forumTitre, webhookUrl }`. Chaque embed est `{ id, title, url, description, color, author: { name, url, icon_url }, fields: [{ id, name, value, inline }], thumbnail_url, image_url, footer_text, timestamp }` (voir l'en-tête de `discord/embeds.js`). Les `id` ne servent qu'aux clés Vue et à l'annulation : ils ne sont jamais envoyés. Les fonctions pures (limites, validation, compteurs, conversion vers le format Discord) vivent dans `frontend/src/discord/` (`embeds.js`, `limits.js`, `webhook.js`, `transport.js`, `assistants.js` : mentions, dates et leur validation, `fichiers.js` : contrôles de taille, formats et attachments, `options.js` : validation du fil et du titre de forum, `liens.js` : chevrons à l'envoi) ; l'état dans `frontend/src/state/` (`message.js`, `brouillon.js`, `compteurs.js`, `envoi.js`, `webhook.js`, `route.js`, `fichiers.js` : fichiers gardés en mémoire seulement) ; les composants dans `frontend/src/components/` (`EditeurMessage`, `AssistantsEditeur`, `FichiersEditeur`, `OptionsEnvoi`, `EmbedsEditeur`, `EmbedCarte`, `ChampEmbed`, `ApercuDiscord`, `ApercuMessage`, `ApercuEmbed`, `ImageApercu`, `Compteurs`, `EnvoiMessage`, `ConfirmeNouveau`).

**Envoi.** `transport.js` construit le corps (`construireCorps`) : `content`, `username` et `avatar_url` seulement s'ils sont personnalisés, `embeds` au format Discord (embeds vides ignorés, couleur en entier, date en ISO UTC, `inline` omis quand il est faux) et `allowed_mentions` selon l'option `proteger` du message (vrai par défaut, gardée dans le brouillon v3) : cochée, `{ parse: [] }` (aucune notification, quoi que le texte contienne) ; décochée, `{ parse: ['users', 'roles', 'everyone'] }` (les mentions notifient, et un avertissement s'affiche si le texte contient @everyone ou @here). L'écran d'envoi dit si la protection est activée ou désactivée. **Options d'envoi** (section « 7. Options d'envoi » de l'éditeur et bloc « Options d'envoi » de l'écran d'envoi, composant partagé `OptionsEnvoi.vue`, même état, toutes gardées dans le brouillon v3 ; les anciens brouillons sont relus avec les valeurs par défaut) : *silencieux* ajoute `flags: 4096` (SUPPRESS_NOTIFICATIONS) ; *masquer l'aperçu des liens* n'utilise **pas** le bit 4 (SUPPRESS_EMBEDS, qui cacherait aussi les embeds) mais, à l'envoi seulement, `masquerApercusLiens` (`discord/liens.js`, fonction pure) entoure de chevrons les liens du texte du message, hors code : `https://…` → `<https://…>`, `[texte](https://…)` → `[texte](<https://…>)`, liens déjà entre chevrons inchangés ; le texte de l'éditeur, le brouillon et les embeds ne changent pas ; *fil* ajoute `thread_id=<id>` à l'adresse (17 à 20 chiffres, règle des identifiants) ; *post de forum* ajoute `thread_name` au corps (1 à 100 caractères, `LIMITES.filTitre`). Fil et post de forum s'excluent (l'interface décoche l'autre ; `raisonIndisponible` bloque si les deux sont cochés, si l'identifiant est invalide ou si le titre est vide ou trop long). Avec des fichiers, `flags`, `thread_name` et le texte transformé sont dans `payload_json` (multipart) et `thread_id` reste dans l'adresse. Les codes d'erreur Discord sont traduits : 10003 ou 404 avec fil (fil introuvable, et non « webhook supprimé », sauf code 10015), 220001 (forum sans titre ni fil), 220003 (titre sans forum), 50083 (fil archivé). Le bandeau de réussite dit « Message envoyé », « Message envoyé dans le fil » ou « Post de forum créé ». Le navigateur envoie `POST <lien>?wait=true[&thread_id=…]` (adresse construite avec `URLSearchParams`) directement à discord.com. Une erreur 400 est affichée en français, avec l'embed et le champ en cause (`lieuErreurDiscord`) et le détail donné par Discord ; le jeton du lien en est toujours retiré.

**Compteurs.** `state/compteurs.js` fournit Texte, Nom, Embeds (n / 10), Total des embeds (n / 6 000), Fichiers (n / 10) et Taille des fichiers (X Mo / 10 Mo, `LIMITES.fichiersOctets`) à la barre collante, au bloc d'envoi et à l'écran d'envoi (les deux compteurs de fichiers portent `cacherSiVide` : la barre mobile ne les montre que si un fichier est joint, pour garder la place d'écrire ; les jauges « box » gardent les six) ; un dépassement passe en rouge, grise le bouton et affiche la raison (`raisonIndisponible`). `reserveBarre.js` mesure la barre collante et pose sa hauteur réelle dans `--h-bar`.

**Brouillon v3 et migration.** Clé `localStorage` `dwm.brouillon`, JSON `{ v: 3, content, username, avatar_url, embeds, proteger, silencieux, masquerLiens, fil, filId, forum, forumTitre }`. Un brouillon v1 (v0.2, sans `embeds`) ou v2 (sans options) est relu et converti : liste d'embeds vide pour la v1, `proteger` à vrai et les autres options à leur valeur par défaut ; il est réécrit en v3 à la prochaine sauvegarde. Une version inconnue ou un JSON illisible est ignoré. Les embeds lus sont nettoyés (types, longueurs, nombre) par `nettoyerEmbeds`. Seuls les champs de `CHAMPS_BROUILLON` sont enregistrés : **le lien du webhook ne l'est jamais**, et **les fichiers joints ne sont jamais enregistrés**. « Nouveau message » efface le texte, le nom, l'avatar, les embeds, le lien et le brouillon, remet les options à leur valeur par défaut, vide les fichiers et libère les URL `blob:`, après confirmation.

**CSP et base de données.** Aucun changement dans ce lot : `img-src 'self' data: https:` (réserve R1, déjà en place) couvre les images d'embed ; `database/schema.sql` est inchangé.

---

## 6. API PHP

### 6.1 Amorçage : `src/bootstrap.php`

Seul fichier de `src/` qui a des effets ; tous les autres ne font que **déclarer** une classe (PSR-1), si bien qu'un appel direct depuis le web n'exécute rien. Dans l'ordre :

1. `define('APP_ROOT', dirname(__DIR__));`
2. `error_reporting(E_ALL)`, `display_errors = 0`, `log_errors = 1`, `error_log` dans `storage/logs/php-AAAA-MM-JJ.log` (un fichier par jour depuis la v1.0, purgé à 90 jours par `App\LogPurger`) si le dossier est inscriptible.
3. `date_default_timezone_set('UTC')` : tout est stocké et calculé en UTC ; l'interface convertit à l'affichage.
4. Autoload : `require APP_ROOT . '/vendor/autoload.php'` s'il existe ; **sinon** autoloader de secours (`spl_autoload_register`) qui transforme `App\Foo\Bar` en `src/Foo/Bar.php`, et ne charge rien d'autre.

### 6.2 Point d'entrée : `public/api/index.php`

```php
<?php
declare(strict_types=1);
require dirname(__DIR__, 2) . '/src/bootstrap.php';

// En-têtes de sécurité et « Cache-Control: no-store » posés par PHP lui-même (serveur sans .htaccess compris).
App\Http\SecurityHeaders::sendForApi();
App\Http\Api::run();          // routage, gestion d'erreurs, réponse JSON
```

- **Routage par paramètre** : `api/index.php?route=<nom>` (`api/?route=<nom>` marche aussi ; à défaut de `route`, `Api::run()` lit `PATH_INFO`). Fonctionne partout sans réécriture d'URL (le serveur sert `api/index.php` comme index du dossier, y compris `php -S`).
- Table des routes déclarée **en un seul endroit**, `App\Http\Api::routes()` (route → méthode → gestionnaire) : `'etat' => ['GET' => static fn (Config $c): JsonResponse => (new StatusController($c))->show()]`.
- Nom de route : `^[a-z0-9-]{1,40}$`, en français (c'est ce que MilFister voit dans une URL de test). Exemples à venir : `compte-connexion`, `webhooks`, `messages`, `suivis`.
- Route inconnue → `404` ; méthode non prévue → `405` avec en-tête `Allow`.
- **Lot 5** : lecture en `GET`, toute modification en `POST` (ni `PUT`, ni `PATCH`, ni `DELETE`), `HEAD` traité comme `GET` ; chaque route déclare un garde (§17.3, §17.9.2).
- Corps des requêtes `POST` : **JSON uniquement**, `Content-Type: application/json` exigé, 128 Ko au plus. Jamais de secret (lien de webhook) dans l'URL : il finirait dans les journaux du serveur.

### 6.3 Format des réponses

Toujours `Content-Type: application/json; charset=utf-8` et `Cache-Control: no-store`.

```json
{ "ok": true,  "data": { … } }
{ "ok": false, "error": { "code": "unknown_route", "message": "Cette adresse d'API n'existe pas." } }
```

- `code` : identifiant stable en anglais `snake_case`, pour le code. `message` : phrase en français, montrable telle quelle.
- **Jamais d'erreur brute** : toute exception non prévue est journalisée dans `storage/logs/`, et le client reçoit `500` avec `internal_error` / « Une erreur interne est survenue. Réessayez dans un instant. »
- Clés JSON en `snake_case`, comme la base et l'API Discord.

### 6.4 Route du lot 0 : `GET api/index.php?route=etat`

```json
{
  "ok": true,
  "data": {
    "version": "0.1.0",
    "installed": false,
    "database": "ok"
  }
}
```

- `version` : contenu de `VERSION`.
- `installed` : même règle qu'`install.php` (§8.4) : `true` si `storage/install.lock` existe **ou** si `settings.installed_at` existe.
- `database` : `"ok"` (connexion + `SELECT 1` réussis en moins de 5 s), `"unreachable"` (configurée mais injoignable : le détail part au journal, jamais au client) ou `"not_configured"`.
- Toujours `200` : la route décrit un état, elle n'échoue pas.

### 6.5 Connexion à la base

`App\Database` (`src/Database.php`) :
- DSN `mysql:host=…;port=…;dbname=…;charset=utf8mb4` ;
- `PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION`, `PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC`, `PDO::ATTR_EMULATE_PREPARES => false`, `PDO::ATTR_TIMEOUT => 5` ;
- puis `SET time_zone = '+00:00'`.
- **Interdit : les constantes `PDO::MYSQL_ATTR_*`**. Elles sont dépréciées en PHP 8.5 (vérifié dans l'atelier), et leur remplaçant `Pdo\Mysql::ATTR_*` n'existe pas en 8.2. Le jeu de caractères passe par le DSN, le reste par des requêtes `SET`.
- Requêtes **toujours préparées** dès qu'une valeur vient de l'extérieur.

---

## 7. Base de données

### 7.1 Règles

- **MariaDB** (celle d'o2switch), moteur InnoDB, `utf8mb4` / `utf8mb4_unicode_ci`.
- **Un seul fichier** : `database/schema.sql`, qui décrit le schéma complet. MilForge l'applique à l'aperçu et à chaque livraison ; `install.php` et la mise à jour automatique rejouent **le même fichier**.
- **Rejouable sans erreur** : uniquement `CREATE TABLE IF NOT EXISTS`, `ALTER TABLE … ADD COLUMN IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`. **Jamais** de `DROP`, de `TRUNCATE`, ni de données de démonstration.
- `ADD COLUMN IF NOT EXISTS` est propre à MariaDB : un poste de développement doit utiliser MariaDB, pas MySQL.
- Pour pouvoir être rejoué par PHP, le fichier respecte un format simple : une instruction se termine par `;` **en fin de ligne** ; commentaires sur des lignes entières commençant par `--` ; ni `DELIMITER`, ni procédure, ni déclencheur.
- Première ligne : `-- schema_version: N`. On incrémente `N` à chaque modification du schéma.
- Noms : tables au pluriel, en anglais, `snake_case` (`users`, `webhooks`, `messages`, `login_attempts`, `signup_attempts` au lot 5, schéma v2 au §17.1 ; `tracked_messages` au lot 6) ; dates en `DATETIME` UTC, colonnes suffixées `_at`.

### 7.2 Contenu au lot 0

```sql
-- schema_version: 1
-- Discord Webhook Messages — schéma complet, rejouable sans erreur (MariaDB, utf8mb4).

CREATE TABLE IF NOT EXISTS settings (
    name       VARCHAR(64)  NOT NULL,
    value      TEXT         NOT NULL,
    updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

(La colonne s'appelle `name` et non `key`, mot réservé en SQL.)

| Clé (`name`) | Valeur | Écrite par |
|---|---|---|
| `schema_version` | entier, ex. `1` | PHP, après avoir rejoué le schéma |
| `installed_at` | date ISO 8601 UTC, ex. `2026-12-12T09:30:00Z` | `install.php`, étape 6 |
| `publisher_name` | nom ou pseudonyme de l'éditeur | `install.php`, étape 5 |
| `contact_email` | adresse de contact (RGPD, signalements) | `install.php`, étape 5 |

### 7.3 Mise à jour automatique du schéma (N3)

`App\SchemaMigrator::ensureUpToDate()` est appelé par `StatusController` (route « etat ») quand le site est installé et la base joignable :
1. lit la version attendue sur la première ligne de `schema.sql`, et `settings.schema_version` ;
2. si elles sont égales, ne fait rien (une seule requête) ;
3. sinon, prend un verrou MariaDB `GET_LOCK('dwm_schema', 10)`, relit la version, rejoue tout le fichier instruction par instruction, écrit `schema_version`, libère le verrou.

Si MilForge a déjà appliqué le fichier, le rejeu ne change rien : c'est le but du format rejouable.

---

## 8. Installation : `install.php`

### 8.1 Organisation

- `public/install.php` ne contient que l'amorçage et `App\Install\Installer::run()`. Toute la logique est dans `src/Install/`, les gabarits dans `src/Install/views/`.
- Page **sans JavaScript** : le sélecteur de thème fonctionne en CSS (`:has()`), comme dans la maquette. Le style est en ligne dans un `<style nonce="…">` (§10).
- Les étapes sont des formulaires `POST` vers `install.php?etape=N`, protégés par un **jeton CSRF** de session.
- Session dédiée : cookie `dwm_install`, `HttpOnly`, `SameSite=Strict`, `Secure` si HTTPS, chemin = chemin de base ; fichiers de session dans `storage/sessions/` (dossier protégé), pas dans le `/tmp` partagé.
- Textes : ceux de la maquette `docs/maquettes/installation.html`, à une correction près : **« PHP 8.2 ou plus demandé »** (la maquette indique 8.1).

### 8.2 Les 6 étapes

**Avant toute étape** : si le site est déjà installé (§8.4), la page affiche uniquement « Ce site est déjà installé. Supprimez le fichier install.php depuis le gestionnaire de fichiers de cPanel. », répond `403` et **s'arrête**. Aucun formulaire, aucun accès à la base.

| Étape | Ce qui se passe | Bloquant si… |
|---|---|---|
| **1. Vérifier l'hébergement** | PHP ≥ 8.2 (8.5 conseillé) ; extensions `pdo_mysql` et `sodium` ; `config/` et `storage/` inscriptibles ; HTTPS ; dossier de configuration hors du site public (on compare `realpath(config/)` à `DOCUMENT_ROOT`). | PHP, extension ou droit d'écriture manquant (rouge). HTTPS absent et configuration dans le site public : **avertissement orange**, non bloquant, avec explication (maquette). |
| **2. Base de données** | Si `DB_*` est fourni par l'environnement : accès affichés en lecture seule, connexion testée. Sinon, formulaire serveur / base / utilisateur / mot de passe. **Serveur accepté : `localhost`, `127.0.0.1` ou `::1` uniquement** (N2). Bouton « Tester la connexion ». Erreurs traduites en français (mot de passe refusé, base inconnue, serveur injoignable). | Connexion impossible. |
| **3. Créer les tables** | Rejoue `database/schema.sql` (§7.3) et écrit `schema_version`. Rejouable : relancer l'étape ne casse rien. | Erreur SQL (message générique, détail au journal). |
| **4. Clé et configuration** | Génère la clé (`sodium_crypto_secretbox_keygen()`, base64), déduit `base_path` de `REQUEST_URI`, écrit `config/config.local.php` (§3.4) — sans bloc `db` si la base vient de l'environnement. Écrit `storage/.htaccess` (`Require all denied`). Puis **auto-test d'exposition** (N1, §8.3). | Écriture impossible, ou fichier sensible lisible depuis le web. |
| **5. Pages légales** | Nom ou pseudonyme de l'éditeur (1 à 120 caractères), adresse de contact (format e-mail valide). Enregistrés dans `settings` par requêtes préparées. | Champ invalide. |
| **6. Fin et verrou** | Écrit `settings.installed_at`, puis `storage/install.lock`. Efface les identifiants de la session. **Tente de supprimer `public/install.php`** (`unlink`) ; affiche le résultat et, en cas d'échec, le rappel « supprimez install.php ». | — |

Les identifiants saisis à l'étape 2 sont gardés **en session** (donc dans `storage/sessions/`) jusqu'à l'étape 4, puis effacés. Ils ne sont jamais renvoyés dans une page HTML, pas même dans un champ caché.

### 8.3 Auto-test d'exposition (N1)

À l'étape 4, l'installeur demande lui-même, en HTTP, les adresses suivantes, construites à partir de l'URL de la page (`<base>config/config.local.php`, `<base>src/bootstrap.php`, `<base>database/schema.sql`, `<base>storage/install.lock`, `<base>composer.json`) :
- **attendu** : un code `403` ou `404` ;
- **échec** : un `200` → l'installation s'arrête avec une explication (le `.htaccess` racine n'a pas été envoyé, ou la racine du domaine est mal réglée) ;
- **test impossible** (requêtes vers soi-même bloquées) → avertissement orange avec les liens à ouvrir à la main.

Client HTTP : cURL s'il est présent, sinon `file_get_contents` avec un contexte de flux ; délai de 5 s ; vérification TLS désactivée **pour ce seul test** (certificat parfois pas encore émis sur un sous-domaine neuf), puisqu'on ne transmet rien.

### 8.4 Le verrou

- Le site est **installé** si `storage/install.lock` existe **OU** si `settings.installed_at` existe. Une seule des deux preuves suffit pour refuser : si quelqu'un efface la base, le fichier protège ; si une livraison perdait `storage/`, la base protège.
- `storage/install.lock` contient du JSON lisible : `{"installed_at": "…", "version": "0.1.0"}`.
- **Réinstaller volontairement** (site de test) : supprimer `storage/install.lock` **et** vider la table `settings` dans phpMyAdmin, puis renvoyer `install.php`. Ces deux gestes exigent l'accès à cPanel : c'est la preuve qu'on est le propriétaire. Le mode d'emploi l'explique.
- `App\Installation::isInstalled(?PDO $pdo = null): bool` est la **seule** fonction qui décide ; l'API (`etat`) et l'installeur l'utilisent tous les deux.

### 8.5 Protections contre un installeur détourné (N2)

Base locale uniquement ; valeurs écrites par `var_export()` ; jeton CSRF ; auto-suppression ; verrou double ; mode d'emploi qui demande d'ouvrir `install.php` **juste après** l'envoi des fichiers.

### 8.6 Première version (v0.1) : écarts avec ce chapitre

- Code : `public/install.php` (amorçage) → `App\Install\Installer` ; contrôles dans `Checks`, écriture de la configuration dans `ConfigWriter`, gabarit et CSS dans `src/Install/views/`. Le verrou et les réglages réutilisent `App\Installation`.
- Étape 1 : vérifie aussi `json` et `mbstring`. HTTPS absent : toujours orange (adresse locale 127.0.0.1 ou non), jamais bloquant.
- Étape 2 : base **locale uniquement** (N1) : `localhost`, `127.0.0.1`, `::1`, ou l'hôte donné par `DB_HOST`. Si `DB_NAME` est défini, les accès de l'environnement sont utilisés et **jamais recopiés** dans `config.local.php`. Le mot de passe saisi n'est jamais réaffiché (champ vide = « inchangé »). Le bouton « Continuer » reste désactivé tant qu'un test de connexion n'a pas réussi.
- Étape 4 : `config.local.php` en `0600`. L'auto-test d'exposition (§8.3) et les `.htaccess` sont en place : détails dans `docs/securite.md` §3 et §5 (sondes, anti-SSRF, configuration jamais écrasée par une autre session).
- Chemin du cookie et `base_path` : déduits de `REQUEST_URI` par `App\Http\Request::baseDir()` (et non de `SCRIPT_NAME`, faux dans le montage b).
- Étape 6 : l'installeur **ne supprime pas** `install.php` (aucune suppression automatique en v0.1) : il affiche le rappel de le supprimer depuis cPanel ; il refuse de toute façon de se relancer (403).
- Classes réelles : `App\Config`, `App\Database`, `App\Installation`, `App\SchemaMigrator` (pas de sous-dossiers `Config/` ni `Database/`, pas de `SchemaRunner`) ; `StatusController` est dans `src/Http/`. La mise à jour automatique du schéma (§7.3) est en place : `SchemaMigrator::ensureUpToDate()`, appelée par la route « etat » ; une erreur est journalisée sans empêcher la réponse.
- Les réglages s'appellent `publisher_name`, `contact_email`, `installed_at`, `schema_version`.
- Le thème choisi (CSS seul, sans JavaScript) n'est pas mémorisé d'une étape à l'autre : la page suit le thème du système par défaut.

---

## 9. Hébergement o2switch : les deux montages

Dans les deux cas, **l'archive est décompressée en entier**, sans rien déplacer.

### 9.1 Montage (a), recommandé : la racine du domaine pointe sur `public/`

```
/home/<compte>/
├── public_html/                 (site principal, non concerné)
└── webhook/                     ← l'archive est décompressée ici
    ├── public/                  ← racine du (sous-)domaine, réglée dans cPanel
    ├── src/  config/  database/  storage/  vendor/
    └── VERSION  composer.json  composer.lock  .htaccess
```

- Dans cPanel → **Domaines** → créer le (sous-)domaine, champ « Racine du document » : `webhook/public`.
- Le code, la configuration et les données sont **physiquement hors du site public** : rien ne peut être servi par erreur.
- L'étape 1 d'`install.php` affiche « Dossier de configuration hors du site public » en **vert**.
- Le `.htaccess` racine du projet est sans effet : `public/.htaccess` contient `RewriteEngine On`, ce qui remplace les règles de réécriture du dossier parent.

### 9.2 Montage (b), repli : la racine est imposée (`public_html`)

Quand le (sous-)domaine pointe obligatoirement sur `public_html/` (ou un sous-dossier), on décompresse l'archive **dans** ce dossier. Le `.htaccess` à la racine du projet prend alors le relais :

```apache
# Montage (b) : la racine web est le dossier du projet. Tout est servi depuis public/.
Options -Indexes

<IfModule mod_rewrite.c>
    RewriteEngine On

    # Fichiers et dossiers cachés (.git, .env…) : refusés, sauf .well-known (certificat HTTPS de cPanel)
    RewriteRule (^|/)\.(?!well-known(/|$)) - [F,L]

    # Code, configuration, données, dépendances, sources : refusés
    RewriteRule ^(src|config|database|storage|vendor|frontend|tests|docs|node_modules)(/|$) - [F,L]
    RewriteRule ^(composer\.(json|lock)|VERSION|README\.md)$ - [F,L]

    # Validation du certificat HTTPS par cPanel : servie depuis la racine
    RewriteRule ^\.well-known/ - [L]

    # Déjà dans public/ : public/.htaccess prend le relais
    RewriteRule ^public/ - [L]

    # Tout le reste est servi depuis public/
    RewriteRule ^(.*)$ public/$1 [L]
</IfModule>

# Sans mod_rewrite, on ne sert rien plutôt que d'exposer le code
<IfModule !mod_rewrite.c>
    Require all denied
</IfModule>
```

- Les règles sont **relatives au dossier** : elles marchent aussi quand le projet est dans `public_html/sous-dossier/`.
- L'étape 1 affiche l'avertissement **orange** de la maquette, et l'auto-test de l'étape 4 (§8.3) vérifie réellement que `config/`, `src/`, `database/` et `storage/` répondent 403.
- Défense en profondeur : `config.local.php` refuse de s'exécuter hors de l'application (garde `APP_ROOT`), les classes de `src/` n'ont aucun effet si on les appelle, et `storage/.htaccess` refuse tout accès.

### 9.3 `public/.htaccess` (les deux montages)

```apache
Options -Indexes -MultiViews
DirectoryIndex index.html index.php
AddDefaultCharset utf-8

<IfModule mod_mime.c>
    AddType text/javascript .js .mjs
    AddType font/woff2 .woff2
    AddType image/svg+xml .svg
</IfModule>

<IfModule mod_rewrite.c>
    # Obligatoire : remplace les règles du .htaccess racine (montage b) et du dossier parent (montage a)
    RewriteEngine On
    RewriteRule (^|/)\.(?!well-known(/|$)) - [F,L]
</IfModule>

# + bloc d'en-têtes de sécurité et de cache du § 10.2
```

La redirection HTTP → HTTPS est présente dans `public/.htaccess` mais **commentée** (elle bouclerait derrière le proxy de l'aperçu) : le mode d'emploi fait activer « Forcer la redirection HTTPS » dans cPanel → Domaines, et on ne la décommente qu'à défaut (`docs/securite.md` §3.1).

**Les versions en vigueur de ces fichiers sont dans le dépôt ; leur description fait foi dans `docs/securite.md`.**

---

## 10. En-têtes de sécurité et CSP

> **Mise à jour du 11 décembre 2026 :** ce chapitre est remplacé par `docs/securite.md` §2, qui fait foi. Écarts principaux : `Referrer-Policy: strict-origin-when-cross-origin`, `connect-src 'self' https://discord.com` seul, `img-src 'self' data: https:` (R1 retenue), CSP statique posée sur tout sauf les réponses PHP, en-têtes PHP dans `App\Http\SecurityHeaders` (`sendForApi()`, `sendForInstaller()`).

### 10.1 Qui envoie quoi

| Réponse | Envoyés par |
|---|---|
| `index.html`, `assets/*` (fichiers statiques) | `public/.htaccess` (mod_headers) |
| API (`api/index.php`) | PHP : `App\Http\SecurityHeaders::forApi()` |
| `install.php` | PHP : `App\Http\SecurityHeaders::forInstaller(string $nonce)` |

La CSP des fichiers statiques n'est posée que sur `*.html` (`<FilesMatch>`), pour ne jamais entrer en conflit avec celle que PHP envoie.

### 10.2 En-têtes communs

| En-tête | Valeur |
|---|---|
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `no-referrer` |
| `X-Frame-Options` | `DENY` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=(), usb=()` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Strict-Transport-Security` | `max-age=31536000` (sans `includeSubDomains`), **seulement en HTTPS** |
| `X-Robots-Tag` | `noindex, nofollow` tant que la version est 0.x (retiré au lot 7, avec `robots.txt`) |

Cache : `index.html` et `theme-init.js` → `Cache-Control: no-cache` ; fichiers à empreinte de `assets/` → `public, max-age=31536000, immutable` ; API → `no-store`.

Bloc à placer dans `public/.htaccess` (PHP envoie les mêmes en-têtes communs ; `set` remplace, il n'y a pas de doublon) :

```apache
<IfModule mod_headers.c>
    Header always set X-Content-Type-Options "nosniff"
    Header always set Referrer-Policy "no-referrer"
    Header always set X-Frame-Options "DENY"
    Header always set Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()"
    Header always set Cross-Origin-Opener-Policy "same-origin"
    Header always set X-Robots-Tag "noindex, nofollow"
    Header always set Strict-Transport-Security "max-age=31536000" env=HTTPS

    <FilesMatch "\.html$">
        Header always set Content-Security-Policy "<CSP du § 10.3, sur une seule ligne>"
        Header set Cache-Control "no-cache"
    </FilesMatch>
    <FilesMatch "^theme-init\.js$">
        Header set Cache-Control "no-cache"
    </FilesMatch>
    <FilesMatch "-[A-Za-z0-9_-]{8,}\.(js|css|woff2|svg|png|webp)$">
        Header set Cache-Control "public, max-age=31536000, immutable"
    </FilesMatch>
</IfModule>
```

### 10.3 CSP de l'application (`index.html`)

```
default-src 'self';
script-src 'self';
style-src 'self';
font-src 'self';
img-src 'self' data: blob: https://cdn.discordapp.com https://media.discordapp.net;
connect-src 'self' https://discord.com https://discordapp.com https://canary.discord.com https://ptb.discord.com;
object-src 'none';
base-uri 'self';
form-action 'self';
frame-ancestors 'none';
manifest-src 'self';
worker-src 'self'
```

- **Jamais `'unsafe-inline'` ni `'unsafe-eval'`.** D'où le script anti-flash en fichier séparé (N6) et le CSS extrait par Vite. Les liaisons `:style` de Vue passent par le DOM et restent autorisées.
- `connect-src` : notre API et Discord (envoi direct depuis le navigateur). Si le plan B est activé, les domaines Discord en sont retirés.
- `img-src` : **à élargir à `https:`** si MilFister retient la réserve R1 (images par lien dans l'aperçu). **Lot 4 (v0.4) : `blob:` est ajouté** (`img-src 'self' data: blob: https:`) pour l'aperçu des photos de l'appareil ; rien d'autre ne change. Ces changements se font **uniquement** dans `public/.htaccess` et dans ce paragraphe.

### 10.4 CSP de l'API et de l'installeur

- API : `default-src 'none'; frame-ancestors 'none'; base-uri 'none'`.
- `install.php` : `default-src 'none'; style-src 'nonce-<aléatoire>'; img-src 'self' data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`. Le nonce change à chaque page (`base64_encode(random_bytes(16))`).

---

## 11. Livraisons, mises à jour et fichiers des visiteurs

- **Liste unique des fichiers livrés : `scripts/fichiers-livres.txt`.** Elle est lue par `scripts/construire-archive.sh` (contenu des ZIP), par `scripts/controle-livraison.sh` (comparaison fichier par fichier) et par `.githooks/pre-commit` (gel). Toute modification de cette liste est un changement de livraison : elle se relit en revue. Résumé de son contenu : `public/`, `src/`, `config/config.example.php`, `database/`, `vendor/` (installé par `composer install --no-dev --optimize-autoloader`), `storage/.gitkeep`, `VERSION`, `composer.json`, `composer.lock`, `.htaccess`, `INSTALLATION.md`.
- **Ce qui ne part jamais** : `docs/`, `tests/`, `frontend/`, `node_modules/`, fichiers cachés du dépôt (`.git`, `.editorconfig`…). `.gitattributes` les marque `export-ignore` pour `git archive`.
- **Jamais touchés par une livraison** : `storage/` (verrou, journaux), `public/uploads/`, `config/config.local.php`. Une livraison ajoute et remplace des fichiers ; elle n'efface pas ces emplacements.
- **Archives pour MilFister** (à partir de v0.2) : `discord-webhook-messages-vX.Y.Z.zip` pour une première installation ; `…-vX.Y.Z-mise-a-jour.zip` pour une mise à jour, **sans `public/install.php`** (N3). Le schéma se met à jour tout seul (§7.3). Le mode d'emploi conseille un export phpMyAdmin avant chaque mise à jour.
- **Règle de livraison : les archives sont construites une seule fois, en toute dernière étape, après la revue.** Les empreintes changent à chaque construction : toute archive construite avant la fin de la revue est périmée dès qu'un correctif arrive. **Tout correctif de revue (code, test ou `public/`) relance `scripts/livrer.sh` en entier** ; on ne reconstruit jamais « à la main » une partie des étapes, et on ne touche pas au code après le lancement.
- **Commande unique** : `bash scripts/livrer.sh docs/avancement/lot-N.md`. Elle exige un dépôt propre (code et `public/` déjà enregistrés), puis enchaîne **dans cet ordre figé**, en s'arrêtant à la première erreur :
  1. **Compilation de l'interface** (`cd frontend && npm ci && npm run build`) ; `public/` doit rester identique à ce qui est enregistré dans git.
  2. **Tous les tests** : `php tests/run.php` puis `cd frontend && npm test`.
  3. **Archives ZIP et empreintes** : `scripts/construire-archive.sh` (`dist/`, ignoré par git).
  4. **Chiffres réels** (tests PHP et interface, empreintes SHA-256, tailles) écrits dans `docs/avancement/chiffres-vX.Y.Z.md`, puis repris **automatiquement** dans `docs/avancement/lot-N.md` entre les repères `<!-- CHIFFRES:DEBUT -->` / `<!-- CHIFFRES:FIN -->` et `<!-- EMPREINTES:DEBUT -->` / `<!-- EMPREINTES:FIN -->` (à placer une fois dans le document, jamais de recopie manuelle). Ces deux fichiers de documentation sont enregistrés dans git par le script ; les archives ne contiennent pas `docs/`, donc elles ne changent pas.
  5. **Contrôle final** : `scripts/controle-livraison.sh docs/avancement/lot-N.md` lance d'abord `scripts/verifier-assets.sh`, puis **extrait chaque archive dans un dossier temporaire et compare chaque fichier livré (pas seulement `public/assets/`) au commit HEAD par somme de contrôle** : il échoue si un fichier a changé, manque ou est en trop (`vendor/`, produit par Composer, est exclu de la comparaison). Il compare ensuite le document aux archives réelles (empreintes, nombre de tests, dépôt propre). Un lot n'est livré que si ce contrôle réussit.
  Le texte du point d'avancement et le guide de test (`docs/livraisons/vX.Y-guide-de-test.md`) s'écrivent **avant** de livrer, sans chiffres : les chiffres viennent des repères.
- **Correctif de revue : `--corriger`** : `bash scripts/livrer.sh --corriger docs/avancement/lot-N.md "fix: message"`. Le correctif (`frontend/src/`, `src/`, tests) reste **non enregistré** dans le dossier de travail ; le script compile (`public/` est recompilé), teste, construit les archives, écrit les chiffres, puis fait **un seul commit** (correctif + `public/` + chiffres) et lance le contrôle final. Il refuse de partir si rien n'est modifié ou si l'index n'est pas vide, et s'arrête si le dossier de travail bouge pendant les tests ou la construction. Rien n'est enregistré en cas d'erreur.
- **Garde du hook** : `.githooks/pre-commit` refuse **tout commit qui modifie `frontend/src/` ou un fichier de `scripts/fichiers-livres.txt` (`src/`, `public/`, `database/`, `config/config.example.php`, `composer.*`, `VERSION`, `.htaccess`, `INSTALLATION.md`…) hors de ce mode** : un fichier livré est du code, même quand c'est un document comme `INSTALLATION.md` (le script pose `LIVRER_CORRIGER=1` pour son unique commit). Le hook refuse aussi si `public/` n'est pas recompilé (voir ci-dessous). Limite connue : `git commit --no-verify` contourne le hook ; il reste réservé aux urgences et doit être dit dans le message du commit.
- **Vérification des assets, en premier à chaque revue** : `bash scripts/verifier-assets.sh` contrôle que chaque fichier de `public/assets/` (disque = git) est dans **les deux** archives, sans fichier compilé périmé. Le relecteur la lance **avant tout autre contrôle** ; `scripts/controle-livraison.sh` l'appelle aussi en tête. Elle ne couvre que `public/assets/` : le contrôle complet est celui de `controle-livraison.sh`, qui compare **tout le contenu des deux archives à HEAD** (`INSTALLATION.md`, `VERSION`, `public/`, `config/`, `database/`… ; seul `vendor/` est ignoré) et nomme chaque fichier changé, manquant ou en trop.
- **Gel de version** : après la dernière revue sans bloquant, **seuls les documents de `docs/` restent libres avant la recette** (y compris les chiffres écrits par `livrer.sh`). Tout fichier de `scripts/fichiers-livres.txt` est gelé, `INSTALLATION.md` compris : **les documents livrés comptent comme du code livré** (ce n'est pas un document de `docs/`). Une correction d'`INSTALLATION.md` passe par `livrer.sh --corriger … "docs: …"` (préfixes acceptés : fix, docs, test, refactor, perf, style, build, chore), et après une livraison tout commit qui touche un fichier livré hors de ce mode est refusé par le hook : il faut relancer `bash scripts/livrer.sh docs/avancement/lot-N.md` ; `frontend/src/` l'est aussi. Aucun commit ne les touche plus hors de `--corriger` : les archives livrées à MilFister restent celles dont les empreintes sont dans le point d'avancement. Une revue qui trouve un défaut **mineur** le note dans `docs/recette/apres-recette.md` (à traiter après la recette, dans la version suivante) au lieu de rouvrir le code. Le code ne se rouvre, via `--corriger` et une nouvelle livraison complète, que si le défaut touche **à la sécurité, à une perte de données ou à un critère d'acceptation** de la recette.
- **Consigne de revue** : le relecteur lance **en premier** `bash scripts/controle-livraison.sh docs/avancement/lot-N.md` (qui commence par `scripts/verifier-assets.sh`), avant toute lecture du code. **La gravité d'un défaut est fixée par les règles de revue de MilForge : un défaut d'accessibilité ou une incohérence avec le cahier des charges reste bloquant, au même titre qu'une faille de sécurité, une perte de données ou un critère d'acceptation non tenu. Seuls les défauts jugés mineurs par la revue sont notés pour la v1.1 (dans `docs/recette/apres-recette.md`) et ne bloquent pas la livraison.**
- **Barrière avant commit** : même hook que la puce « Garde du hook » ci-dessus. Il refuse tout commit touchant `frontend/src/` ou un fichier de `scripts/fichiers-livres.txt` hors de `livrer.sh --corriger` ; avec `--corriger`, il vérifie en plus que `public/` est recompilé (compilation dans un dossier temporaire, comparée à `public/` enregistré). Installation, une fois après chaque clone : `bash scripts/installer-hooks.sh` (`core.hooksPath = .githooks`). En cas de refus, le message indique la marche à suivre : laisser le correctif non enregistré et lancer `bash scripts/livrer.sh --corriger docs/avancement/lot-N.md "fix: …"`.
- **Fichiers des visiteurs** : aucun en V1 (ils partent directement vers Discord). **Lot 4 (v0.4)** : les fichiers joints d'un message restent en mémoire du navigateur (`frontend/src/state/fichiers.js`) ; ils ne sont ni dans le brouillon, ni dans `localStorage`, ni envoyés à notre serveur. `envoyerMessage` les poste en `multipart/form-data` (`payload_json` avec `attachments`, puis `files[i]`) directement vers discord.com, sans fixer `Content-Type`. Les URL `blob:` de l'aperçu sont libérées au retrait et à « Nouveau message ». Si un lot en a un jour besoin : `storage/` (hors web), ou `public/uploads/` avec un `.htaccess` qui désactive PHP (`RemoveHandler .php .phtml` + `php_flag engine off`).

---

## 12. Plan B : relais PHP vers Discord (emplacement seulement)

**Décision du 11 décembre 2026 : le plan B est inutile.** MilFister a confirmé l'envoi réel vers un vrai webhook Discord ; l'envoi reste direct du navigateur vers Discord (voir `docs/maquettes/validation.md`). Ce qui suit reste une description de l'emplacement prévu, au cas où Discord changerait ses règles.

**Rien n'est implémenté au lot 0.** Le plan B n'est activé que si la page de test du lot 0 (§13) montre que Discord refuse l'envoi, la lecture ou la modification depuis un navigateur. Envoi, lecture et modification basculent alors **ensemble** (faisabilité, M1).

S'il est activé, il se branche ici et nulle part ailleurs :

| Élément | Emplacement |
|---|---|
| Validation d'un lien de webhook (hôtes `discord.com`, `discordapp.com`, `canary.discord.com`, `ptb.discord.com` ; chemin `/api/[v10/]webhooks/{id}/{jeton}`) | `src/Discord/WebhookUrl.php` |
| Client Discord (cURL) : `execute` (POST `?wait=true`), `getMessage` (GET), `editMessage` (PATCH). **Aucune méthode de suppression, jamais.** | `src/Discord/WebhookClient.php` |
| Limites d'envoi par IP et par compte | `src/Security/RateLimiter.php` + table `relay_attempts` dans `schema.sql` |
| Points d'entrée de l'API (lien de webhook dans le **corps JSON**, jamais dans l'URL) | `POST api/index.php?route=relais-envoi`, `POST api/index.php?route=relais-lecture`, `POST api/index.php?route=relais-modification` → `src/Http/RelayController.php`, déclarés dans `Api::routes()` |
| Bascule côté interface | `frontend/src/discord/transport.js` expose `send`, `fetchMessage`, `editMessage` ; la constante `DISCORD_TRANSPORT` (`'direct'` ou `'relais'`) de `frontend/src/discord/config.js` choisit l'implémentation. Le reste de l'interface ne parle **qu'à `transport.js`**. |

Dès le lot 1, même sans plan B, l'interface passe par `transport.js` : la bascule ne coûte alors que l'écriture du relais.

**Précision du lot 6 (§18.6.1)** : la lecture (`GET`) et la modification (`PATCH`) d'un message suivi ne sont **pas** dans `transport.js`, qui reste le module de l'envoi, mais dans `frontend/src/discord/suivi.js`, qui n'a aucune fonction `POST` ni `DELETE`. En cas de plan B, la bascule de la lecture et de la modification se fera dans ce fichier.

---

## 13. Tests

| Type | Emplacement | Outil | Commande |
|---|---|---|---|
| PHP (unitaires et intégration) | `tests/php/*Test.php` | Lanceur maison sans dépendance : `tests/run.php` découvre les fichiers, chacun renvoie un tableau `nom du test => fonction` ; code de sortie ≠ 0 en cas d'échec | `php tests/run.php` |
| Interface | `frontend/tests/unit/*.test.js` | Vitest + happy-dom | `cd frontend && npm test` |
| Navigateur → Discord (lot 0) | `tests/navigateur/discord.html` + `discord.js` | Page autonome : on colle un webhook de test, elle essaie l'**envoi** (`POST ?wait=true`), la **lecture** (`GET /messages/{id}`) et la **modification** (`PATCH /messages/{id}`), puis affiche le résultat de chacune, CORS compris. Elle n'utilise **jamais** `DELETE` et ne stocke pas le webhook. | `php -S 127.0.0.1:8001 -t tests/navigateur` puis ouvrir `http://127.0.0.1:8001/discord.html` |
| Aperçu et Discord (lot 4) | `tests/navigateur/apercu-reference.html` + `.js` + `.css` ; garde-fous : `frontend/tests/unit/apercu-reference*.test.js` | Page de développement (jamais livrée, CSP stricte, sans script ni style en ligne) : affiche les 10 messages de `frontend/tests/fixtures/messages-reference.js` en Discord clair et sombre avec les **vrais composants** du site, à la largeur choisie (320 à 1 440 px), et peut envoyer chacun (`POST ?wait=true`) vers un webhook de test collé à la main, **jamais enregistré** et sans aucune suppression, pour comparer avec Discord sur un téléphone. Voir `docs/apercu-fidelite.md`, « Comparer avec Discord ». | `cd frontend && npm run navigateur` puis ouvrir `http://localhost:5174/tests/navigateur/apercu-reference.html` |

Les tests de base de données utilisent une base dédiée donnée par `DB_*` ; sans `DB_*`, ils sont **ignorés** (et le disent), jamais en échec. Vérification syntaxique de tout le PHP : `composer lint`.

Tests attendus dès le lot 0 : ordre de résolution de la configuration, normalisation de `base_path`, découpage et rejeu (deux fois de suite) de `schema.sql`, règle du verrou, format JSON de `etat`, refus d'`install.php` une fois verrouillé, écriture de `config.local.php` avec des valeurs piégées (`'; phpinfo(); //`).

---

## 14. Conventions de nommage et de code

**Langues**
- Identifiants (classes, fonctions, variables, tables, colonnes, clés JSON, codes d'erreur) : **anglais**.
- Textes visibles (interface, installeur, messages d'erreur), commentaires et documentation : **français**.
- Exception assumée : les noms de routes d'API (`etat`, `relais-envoi`), visibles dans les URL de test.

**PHP**
- `declare(strict_types=1);` en tête de chaque fichier ; style PSR-12 ; une classe par fichier ; classes `final` par défaut.
- Classes `PascalCase`, méthodes et variables `camelCase`, constantes `UPPER_SNAKE_CASE`.
- **Syntaxe PHP 8.2 maximum** : interdits les constantes de classe typées (8.3), `#[\Override]` (8.3), `json_validate()` (8.3), les hooks de propriétés et la visibilité asymétrique (8.4), `array_find()` et `new Foo()->bar()` sans parenthèses (8.4), l'opérateur `|>` (8.5). Et aucune construction **dépréciée** en 8.5 (`PDO::MYSQL_ATTR_*`, casts `(integer)`/`(boolean)`, opérateur « backtick »).
- Aucun `echo` en dehors des contrôleurs et gabarits ; tout texte HTML échappé avec `htmlspecialchars($v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8')`.
- Jamais de lien de webhook, de mot de passe ou de clé dans un journal ni dans une exception.
- Lot 5 : toute méthode de dépôt qui touche un webhook ou un message prend `int $userId` en premier paramètre et filtre `WHERE … AND user_id = ?` ; il n'existe aucune méthode « par id seul ».

**JavaScript / Vue**
- Vue 3, `<script setup>`, JavaScript (pas de TypeScript). Composants `PascalCase.vue` ; composables `useQuelqueChose.js` ; autres modules `camelCase.js`.
- Indentation 2 espaces, guillemets simples, sans point-virgule final obligatoire (cohérent dans tout le dossier).
- Stockage local préfixé `dwm.` (`dwm.theme`, `dwm.brouillon`, `dwm.ouvert` au lot 5). Jamais de lien de webhook, de mot de passe ni de jeton CSRF dans le stockage local.
- Texte utilisateur et contenu venu de Discord : **toujours** rendu par interpolation `{{ }}` ; `v-html` est interdit sauf dans le moteur de rendu Markdown de l'aperçu, qui échappe tout avant de construire son HTML (revue obligatoire).
- Limites Discord dans le seul fichier `frontend/src/discord/limits.js`.

**CSS**
- CSS maison, variables CSS par thème sur `html[data-theme="light"]` et `html[data-theme="dark"]`.
- Classes en `kebab-case`. Zones tactiles ≥ 44 px.

**Git**
- Messages de commit en français, préfixes `feat:`, `fix:`, `test:`, `docs:` (et `chore:` pour l'outillage). Un commit à la fin de chaque étape.
- Le build de l'interface est commité avec les sources qui l'ont produit.
- Aucun secret dans le dépôt : `config.local.php`, `.env` et `storage/*` sont ignorés.

---

## 15. Commandes

**Prérequis du poste** : PHP 8.2 à 8.5 avec `pdo_mysql` et `sodium`, Composer 2, Node 20 ou plus, MariaDB.

```bash
# Dépendances PHP (crée vendor/autoload.php ; sans lui, l'autoloader de secours prend le relais)
composer install

# Interface : installation exacte puis compilation vers public/
cd frontend && npm ci && npm run build && cd ..

# Base locale (MariaDB) : appliquer le schéma, rejouable
mariadb -u dwm -p dwm < database/schema.sql

# Lancer le site en local (racine web = public/)
export DB_HOST=127.0.0.1 DB_NAME=dwm DB_USER=dwm DB_PASSWORD='…'   # dans le terminal, jamais dans un fichier suivi
php -S 127.0.0.1:8000 -t public
#   → http://127.0.0.1:8000/                  page d'accueil
#   → http://127.0.0.1:8000/api/index.php?route=etat   état en JSON
#   → http://127.0.0.1:8000/install.php       installeur

# Simuler un sous-dossier /projet/ (comme l'aperçu MilForge)
mkdir -p /tmp/racine && ln -sfn "$PWD/public" /tmp/racine/projet
MILFORGE_BASE_PATH=/projet/ php -S 127.0.0.1:8000 -t /tmp/racine
#   → http://127.0.0.1:8000/projet/

# Développement de l'interface avec rechargement à chaud (l'API reste servie par php -S)
cd frontend && npm run dev          # http://localhost:5173, api/ redirigé vers 127.0.0.1:8000

# Tests
php tests/run.php        # ou : composer test (les tests de base sont ignorés sans DB_*)
composer lint            # php -l sur les fichiers PHP suivis par git (faire « git add » avant pour les nouveaux)
cd frontend && npm test
```

---

## 16. Points ouverts à confirmer

1. ~~**Conservation de `config/config.local.php` par les livraisons MilForge.**~~ **Réglé au lot 5** (§17.11.3) : les archives excluent déjà ce fichier ; la clé est en plus recopiée dans `storage/app-key.php`, que les livraisons ne touchent jamais, et lue en secours par `Config::load()` ; une clé perdue ou changée est détectée par l'empreinte `settings.app_key_id` et signalée clairement (`503 encryption_key_missing` / `encryption_key_mismatch`), sans jamais générer de clé en silence. Le mode d'emploi demande en plus de sauvegarder `config/config.local.php` avant chaque mise à jour.
2. **Réserve R1** (images par lien dans l'aperçu) : décision de MilFister attendue ; elle ne change que la ligne `img-src` de la CSP (§10.3).
3. **Maquette d'installation** : elle affiche « PHP 8.1 ou plus » ; l'installeur dira « 8.2 ou plus ».
4. **Webhook de test Discord** (faisabilité P1) : nécessaire pour la page `tests/navigateur/` ; le socle n'en dépend pas.

---

## 17. Lot 5 (v0.5) : comptes, webhooks et messages enregistrés

*Ajouté le 12 décembre 2026. Sources : cahier des charges v1.3 (§3 « Compte », « Webhooks enregistrés », « Messages enregistrés », « Thèmes » ; §4 « Sécurité » et « RGPD » ; critères 9, 12 à 16, 25, 28 et 30), `docs/securite.md` §9, maquettes `compte-mobile.html`, `bibliotheque-mobile.html` et `envoi-mobile.html` (validées par MilFister le 11 décembre 2026), code de la v0.4.0.*

Cette section **fixe** les décisions du lot 5. Elle complète les chapitres 1 à 16 sans les remettre en cause, sauf quand elle le dit (§3.3, §16 point 1). Les messages suivis (lot 6) n'y figurent pas, sauf la place réservée à leur table (§17.1.6).

### 17.0 Résumé

| Sujet | Décision |
|---|---|
| Schéma | `-- schema_version: 2` : tables `users`, `webhooks`, `messages`, `login_attempts`, `signup_attempts`. Clés étrangères `ON DELETE CASCADE` depuis `users`. |
| Identifiant | 3 à 32 caractères, lettres ASCII, chiffres et tirets (pas au début, pas à la fin, pas deux de suite). Unique sans tenir compte de la casse (colonne `username_key` en minuscules). |
| Mot de passe | 10 à 128 caractères. Argon2id (64 Mio, 4 passes, 1 fil), repli bcrypt avec pré-hachage. Rehachage à la connexion si nécessaire. |
| Session | Cookie `dwm_session`, `HttpOnly`, `SameSite=Strict`, `Secure` en HTTPS, chemin `Config::basePath()`. Fichiers dans `storage/sessions/`. 30 jours d'inactivité au plus, 90 jours en tout. |
| Anti-falsification | Toutes les écritures passent en `POST` JSON. Contrôle `Origin` et `Sec-Fetch-Site` sur toutes. Pour un compte connecté, il faut en plus le jeton de session dans l'en-tête `X-CSRF-Token`. |
| Limites | Connexion : 5 échecs par quart d'heure, comptés par identifiant **et** par IP. Inscription : 5 comptes par IP sur 24 h. Champ piège. Réponse `429` avec l'heure de déblocage. IP hachée, gardée 24 à 48 h. |
| Chiffrement | `sodium_crypto_secretbox` avec `app.key`. Sans clé, ou avec une clé qui ne correspond pas : `503` clair, jamais de clé générée par l'API. Copie de secours de la clé dans `storage/`. |
| Lien complet | Route `POST webhook-lien`, réservée au propriétaire, réponse `no-store`. Le lien reste en mémoire du navigateur, jamais dans un champ affiché. |
| Quotas | 50 webhooks, 200 messages, 64 Kio par message (JSON stocké), noms de 1 à 80 caractères. |
| Export | JSON lisible, téléchargé, **avec** les liens de webhook en entier (maquette validée), et un avertissement. |
| Isolation | Toute requête filtre sur `user_id`. Une ressource d'un autre compte répond `404`, comme une ressource absente. |
| Interface | Écrans `#/connexion`, `#/inscription`, `#/compte…`, `#/bibliotheque…`. États `compte.js`, `bibliotheque.js`, `destination.js`. Client `api/client.js`. |
| Mise à jour | Migration v1 → v2 automatique (`ensureUpToDate`). `config.local.php` et brouillon v3 intacts. |
| CSP | Inchangée : `connect-src 'self' https://discord.com` couvre déjà l'API. |

### 17.1 Schéma v2 (`database/schema.sql`)

#### 17.1.1 Le fichier complet

Le fichier reste au format du §7.1 : rejouable, sans `DROP`, sans donnée de démonstration, une instruction par `;` en fin de ligne. La table `settings` est **inchangée**. Les index nécessaires aux clés étrangères sont déclarés **dans** le `CREATE TABLE` : InnoDB s'en sert pour la clé étrangère au lieu d'en créer un en double. Les autres index passent par `CREATE INDEX IF NOT EXISTS`, qui servira aussi de modèle pour les ajouts futurs.

```sql
-- schema_version: 2
-- Discord Webhook Messages — schéma complet, rejouable sans erreur (MariaDB, utf8mb4).
-- Format : une instruction se termine par « ; » en fin de ligne ; commentaires sur des lignes entières.

CREATE TABLE IF NOT EXISTS settings (
    name       VARCHAR(64)  NOT NULL,
    value      TEXT         NOT NULL,
    updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Lot 5 : comptes (identifiant + mot de passe, sans e-mail).
CREATE TABLE IF NOT EXISTS users (
    id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    username      VARCHAR(32)  CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    username_key  VARCHAR(32)  CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    password_hash VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    theme         ENUM('auto', 'light', 'dark') NOT NULL DEFAULT 'auto',
    auth_version  INT UNSIGNED NOT NULL DEFAULT 1,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_seen_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY users_username_key (username_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX IF NOT EXISTS users_last_seen_at ON users (last_seen_at);

-- Lot 5 : webhooks enregistrés, lien chiffré (sodium_crypto_secretbox, clé app.key).
CREATE TABLE IF NOT EXISTS webhooks (
    id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id        BIGINT UNSIGNED NOT NULL,
    name           VARCHAR(80)     NOT NULL,
    url_ciphertext VARBINARY(512)  NOT NULL,
    url_nonce      BINARY(24)      NOT NULL,
    url_lookup     BINARY(32)      NOT NULL,
    url_hint       CHAR(4)         CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    created_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY webhooks_user_lookup (user_id, url_lookup),
    KEY webhooks_user_name (user_id, name),
    CONSTRAINT webhooks_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Lot 5 : messages enregistrés, au format du brouillon v3, sans lien de webhook ni fichiers.
CREATE TABLE IF NOT EXISTS messages (
    id             BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
    user_id        BIGINT UNSIGNED  NOT NULL,
    name           VARCHAR(80)      NOT NULL,
    content        MEDIUMTEXT       CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    format_version TINYINT UNSIGNED NOT NULL DEFAULT 3,
    size_bytes     INT UNSIGNED     NOT NULL,
    embed_count    TINYINT UNSIGNED NOT NULL DEFAULT 0,
    created_at     DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY messages_user_updated (user_id, updated_at),
    CONSTRAINT messages_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Lot 5 : échecs de connexion (5 par quart d'heure). Lignes effacées après 24 h.
CREATE TABLE IF NOT EXISTS login_attempts (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    username_key VARCHAR(32)     CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    ip_hash      BINARY(16)      NOT NULL,
    attempted_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX IF NOT EXISTS login_attempts_username ON login_attempts (username_key, attempted_at);
CREATE INDEX IF NOT EXISTS login_attempts_ip ON login_attempts (ip_hash, attempted_at);
CREATE INDEX IF NOT EXISTS login_attempts_at ON login_attempts (attempted_at);

-- Lot 5 : inscriptions par IP (5 par 24 h). Lignes effacées après 48 h.
CREATE TABLE IF NOT EXISTS signup_attempts (
    id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    ip_hash      BINARY(16)      NOT NULL,
    attempted_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX IF NOT EXISTS signup_attempts_ip ON signup_attempts (ip_hash, attempted_at);
CREATE INDEX IF NOT EXISTS signup_attempts_at ON signup_attempts (attempted_at);
```

Remarques :
- **Dates.** Toutes les dates sont en UTC. Le code écrit lui-même `UTC_TIMESTAMP()` à chaque insertion et à chaque modification. Les `DEFAULT CURRENT_TIMESTAMP` ne sont qu'un filet : la connexion PDO est réglée sur `+00:00` (§6.5). On n'utilise **pas** `ON UPDATE CURRENT_TIMESTAMP` sur `users`, `webhooks` et `messages`. Sinon, mettre à jour `last_seen_at` changerait aussi `updated_at`.
- **Pas de `JSON` MariaDB** pour `messages.content` : c'est un alias de `LONGTEXT` avec un `CHECK`, et la validation se fait de toute façon en PHP (§17.7). `MEDIUMTEXT` suffit pour 64 Kio : `TEXT` s'arrête à 65 535 octets, un de moins que la limite.
- **`format_version`** vaut 3 : c'est la version du brouillon. Elle permettra une conversion côté client si le format évolue.
- **`embed_count` et `size_bytes`** servent à la liste (« 2 embeds · 1,8 Ko », maquette bibliothèque) sans relire 200 contenus.

#### 17.1.2 `users`

| Colonne | Règle |
|---|---|
| `username` | Tel que saisi (« MilFister »), affiché. Règle : `^(?=.{3,32}$)[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$`. Lettres ASCII seulement, pour éviter les sosies Unicode (« а » cyrillique). Texte de la maquette : « Lettres, chiffres et tirets. » |
| `username_key` | `strtolower(username)`, **unique** : « MilFister » et « milfister » sont le même compte. La connexion cherche par cette colonne. |
| `password_hash` | Résultat de `password_hash()` (§17.4). Jamais le mot de passe. |
| `theme` | `auto`, `light` ou `dark`, les mêmes valeurs que `dwm.theme`. |
| `auth_version` | Incrémenté à chaque changement de mot de passe. Il invalide les autres sessions (§17.2). |
| `last_seen_at` | Mis à jour à la connexion, puis au plus une fois par 24 h sur une requête authentifiée. Il servira à la purge des comptes inactifs depuis 24 mois (lot 7, cahier des charges §4 RGPD). L'index `users_last_seen_at` est prévu pour cette purge. |

Aucune autre donnée personnelle (minimisation, cahier des charges §4). La case « 15 ans et plus / conditions acceptées » est **obligatoire** à l'inscription, mais **non stockée** : `created_at` date l'acceptation.

#### 17.1.3 `webhooks`

| Colonne | Contenu |
|---|---|
| `name` | 1 à 80 caractères (§17.7). |
| `url_ciphertext` | `sodium_crypto_secretbox(lien canonique, nonce, clé)`. Un lien canonique fait environ 120 octets, et le chiffré 16 de plus. 512 laisse de la marge. |
| `url_nonce` | 24 octets aléatoires (`random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES)`), **nouveaux à chaque chiffrement**. |
| `url_lookup` | Empreinte à clé du lien canonique (§17.6.2). Elle sert à refuser un doublon chez le même utilisateur (`UNIQUE (user_id, url_lookup)`) sans rien déchiffrer. |
| `url_hint` | Les **4 derniers caractères du jeton**, pour l'affichage « …a1b2 ». C'est la même règle que `lienTronque()` de `frontend/src/discord/webhook.js`. |

L'identifiant Discord du webhook n'est pas stocké en clair : il n'est pas nécessaire.

#### 17.1.4 `messages`

`content` contient le JSON **normalisé par le serveur** (§17.7.3) : exactement `{ "v": 3, "content", "username", "avatar_url", "embeds", "proteger", "silencieux", "masquerLiens", "fil", "filId", "forum", "forumTitre" }`. Ce sont les champs `CHAMPS_BROUILLON` de `state/message.js`, avec les embeds de `embedsEnregistrables()`. **Ni lien de webhook, ni fichiers** : toute autre clé est refusée. `size_bytes` est la taille en octets de ce JSON stocké.

#### 17.1.5 Tables de limites

- **`login_attempts`** : une ligne par **échec** de connexion, ou par mauvais mot de passe sur « changer le mot de passe » ou « supprimer le compte ». Le succès n'est pas noté.
- **`signup_attempts`** : une ligne par inscription réussie, et une par champ piège rempli.
- **IP hachée, jamais en clair** : `ip_hash` = 16 octets de `sodium_crypto_generichash(préfixe IP, sous-clé « IP »)`. Le préfixe est l'adresse IPv4 entière, ou le `/64` pour une adresse IPv6, puisqu'un appareil IPv6 change librement les 64 derniers bits. La sous-clé « IP » est dérivée d'`app.key` (§17.6.2). Si la clé manque, on utilise un sel fixe écrit dans le code : la limite marche toujours, la pseudonymisation est seulement plus faible, et cette situation est de toute façon signalée (§17.6.4).
- **Durée de conservation** : `login_attempts` 24 h, `signup_attempts` 48 h, bien en dessous des 90 jours des journaux techniques (cahier des charges §4). La purge se fait **à chaque écriture** dans la table : `DELETE … WHERE attempted_at < UTC_TIMESTAMP() - INTERVAL 1 DAY` (ou `2 DAY`). Elle est rapide grâce à l'index `…_at`. Aucune tâche planifiée n'est nécessaire.
- La suppression d'un compte efface aussi ses lignes de `login_attempts` (`WHERE username_key = ?`), qui n'ont pas de clé étrangère.

#### 17.1.6 Place réservée : `tracked_messages` (lot 6)

La table n'est **pas** créée au lot 5. Le lot 6 l'ajoutera en `schema_version: 3`, avec au minimum `user_id BIGINT UNSIGNED NOT NULL` et `CONSTRAINT tracked_messages_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE`. Ainsi la suppression du compte (`DELETE FROM users`, §17.8.3) n'aura **pas une ligne à changer**. Le lien avec `webhooks` (cascade, `SET NULL`…) sera décidé au lot 6. La maquette prévoit qu'un message suivi « ne pourra plus être modifié » si son webhook est supprimé.

**Réglé au lot 6** (§18.1) : `webhook_id` est une clé vers `webhooks` avec `ON DELETE SET NULL`.

### 17.2 Sessions de compte

| Réglage | Valeur |
|---|---|
| Nom du cookie | **`dwm_session`**, distinct de `dwm_install` (installeur) |
| Attributs | `HttpOnly`, `SameSite=Strict`, `Secure` si `Request::isHttps()`, sans `Domain` (cookie limité à l'hôte) |
| Chemin | `Config::basePath()` (`/` ou `/projet/`). Garde-fou : si le chemin de `REQUEST_URI` ne commence pas par cette valeur (site déplacé sans mise à jour de la configuration), on prend `/` et on le journalise une fois. Sinon, le cookie ne reviendrait jamais et la connexion semblerait « ne pas tenir ». |
| Stockage | Fichiers dans `storage/sessions/`. Le dossier est créé avec son `.htaccess` « refus total » s'il manque, comme le fait l'installeur. S'il n'est pas inscriptible, on revient au dossier par défaut de PHP, qui est privé au compte sur o2switch, et on le journalise. |
| Réglages PHP | Posés par `ini_set` **avant** `session_start()` : `use_strict_mode=1`, `use_only_cookies=1`, `use_trans_sid=0`, `cache_limiter=nocache`, `gc_maxlifetime=2592000` (30 jours), `gc_probability=1`, `gc_divisor=100`. Le ramasse-miettes doit être activé par nous : le nettoyage automatique de cPanel ne passe pas dans `storage/sessions/`. |
| Durée | Cookie persistant de **30 jours**, renvoyé au plus une fois par 24 h pour glisser. Côté serveur, la session est détruite après **30 jours sans activité** ou **90 jours** depuis la connexion. Il faut alors se reconnecter. |
| Contenu de `$_SESSION` | `uid` (id utilisateur), `av` (`auth_version` lu à la connexion), `csrf` (64 caractères hexadécimaux, `bin2hex(random_bytes(32))`), `started`, `seen`, `cookie_at`. **Rien d'autre**, et surtout aucun lien de webhook. |
| Démarrage | Une session n'est **jamais** créée pour un visiteur anonyme. `etat` n'y touche pas. `moi` et les routes protégées ne la reprennent que si le cookie est présent. Seules `compte-inscription` et `compte-connexion` en créent une. |
| Verrou de fichier | Les routes `GET` appellent `session_write_close()` dès que l'utilisateur est chargé : les appels parallèles de l'interface (listes) ne s'attendent pas. |

**Nouvel identifiant** (`session_regenerate_id(true)`, qui efface aussi l'ancien fichier) et **nouveau jeton CSRF** à l'inscription, à la connexion et au changement de mot de passe.

**Invalidation des autres sessions au changement de mot de passe.** Les sessions en fichiers ne se retrouvent pas par utilisateur. On utilise donc un numéro de version :
1. Le changement de mot de passe fait `UPDATE users SET password_hash = ?, auth_version = auth_version + 1 …`, puis place la nouvelle valeur dans la session courante (`$_SESSION['av']`).
2. **À chaque requête authentifiée**, le garde (§17.9.2) relit la ligne de l'utilisateur. C'est une requête par clé primaire, qui sert de toute façon à `moi`, au thème et aux quotas. Il compare `users.auth_version` à `$_SESSION['av']`. Si elles diffèrent, ou si l'utilisateur n'existe plus (compte supprimé depuis un autre appareil), la session est détruite et la réponse est `401 not_authenticated`, avec le message « Votre session a pris fin. Reconnectez-vous. ».

C'est ce que la maquette annonce : « Vos autres appareils devront se reconnecter avec le nouveau. »

**Déconnexion** : `$_SESSION = []`, `session_destroy()`, puis cookie `dwm_session` expiré avec les **mêmes** chemin et attributs.

### 17.3 Anti-falsification (CSRF)

Trois barrières, toutes appliquées **par le routeur** (§17.9.2) et non par chaque contrôleur :

1. **Méthodes.** Lecture en `GET`, sans effet de bord sauf la mise à jour de `last_seen_at` et du cookie. **Toute modification passe en `POST`** avec un corps JSON (`Content-Type: application/json`, déjà exigé au §6.2). Pas de `PUT`, `PATCH` ni `DELETE` : certains filtres d'hébergeurs mutualisés (mod_security) les bloquent, et un seul verbe simplifie les gardes. Un formulaire HTML d'un autre site ne peut pas envoyer de JSON. Un `fetch` d'un autre site avec ce type, ou avec l'en-tête `X-CSRF-Token`, déclenche une requête préalable `OPTIONS`. L'API y répond `405`, sans en-tête CORS, et le navigateur bloque donc la vraie requête.
2. **Origine**, sur **toutes** les routes `POST`, connecté ou non (y compris l'inscription et la connexion, contre la « connexion forcée ») :
   - si l'en-tête `Sec-Fetch-Site` est présent, il doit valoir `same-origin` ;
   - si l'en-tête `Origin` est présent, son hôte et son port doivent être égaux à l'hôte de la requête : la première valeur de `X-Forwarded-Host` si elle existe (proxy de l'aperçu), sinon `Host`. Le schéma n'est pas comparé, à cause de la terminaison TLS au proxy. `Origin: null` est refusé ;
   - si les deux sont absents, ce qui n'arrive pas avec un navigateur récent sur un `POST`, la requête est acceptée pour les routes anonymes (client hors navigateur, donc pas de falsification possible). Pour les routes connectées, le jeton décide.
3. **Jeton de session** sur toutes les routes `POST` d'un utilisateur connecté (tout sauf `compte-inscription` et `compte-connexion`). L'interface l'obtient dans le champ `csrf_token` des réponses de `moi`, `compte-inscription`, `compte-connexion` et `compte-mot-de-passe`. Elle le garde **en mémoire seulement**, jamais dans `localStorage`. Elle le renvoie dans l'en-tête **`X-CSRF-Token`**, comparé par `hash_equals`.

Échec de 2 ou de 3 : `403 csrf_failed`, avec le message « La page a expiré ou la demande ne vient pas de ce site. Rechargez la page, puis recommencez. ». Le client recharge `moi` **une fois** puis rejoue la requête une seule fois (jeton tourné par une connexion dans un autre onglet).

`SameSite=Strict` ajoute une quatrième protection, mais on ne compte pas dessus seul : un sous-domaine voisin de MilFister est « same-site ».

### 17.4 Mots de passe

- **Longueur** : de **10** à **128** caractères, comptés en points de code (`mb_strlen` sur de l'UTF-8 valide). Tout caractère est permis, espaces compris. Aucun `trim`.
- **Interdit** : un mot de passe égal à l'identifiant (comparaison sans casse).
- **Hachage** : si `defined('PASSWORD_ARGON2ID')`, `password_hash($mdp, PASSWORD_ARGON2ID, ['memory_cost' => 65536, 'time_cost' => 4, 'threads' => 1])`. C'est disponible en PHP 8.5 avec sodium, vérifié dans l'atelier. `threads` vaut 1 parce que l'implémentation de sodium n'en accepte pas d'autre.
- **Repli bcrypt** si Argon2id est absent : `password_hash($pre, PASSWORD_BCRYPT, ['cost' => 12])` avec `$pre = base64_encode(hash_hmac('sha384', $mdp, 'dwm-bcrypt-prehash', true))`. Le pré-hachage évite que bcrypt coupe en silence au-delà de 72 octets. La vérification choisit le pré-hachage d'après `password_get_info($hash)['algoName'] === 'bcrypt'`.
- **`password_needs_rehash`** est testé à chaque connexion réussie, avec les paramètres du moment (Argon2id dès qu'il est disponible). Si c'est vrai, le hash est refait avec le mot de passe en clair, qui est alors connu. Un compte créé en bcrypt passe ainsi seul en Argon2id.
- **Temps constant face à l'identifiant** : pour un identifiant inconnu, `password_verify` est quand même appelé contre un **hash factice constant** écrit dans le code (le hash d'une chaîne aléatoire, sans valeur secrète). La réponse a la même durée et le même texte qu'un mauvais mot de passe.
- Le mot de passe ne figure jamais dans un journal, une exception ou une réponse. Les formulaires de l'interface sont en `method="post"` (§17.10.7) : il ne peut pas finir dans une URL, même si le JavaScript échoue.
- Toute la logique est dans `App\Auth\PasswordHasher` (`hash`, `verify`, `needsRehash`) et `App\Auth\PasswordPolicy` (`check` renvoie un code d'erreur ou `null`).

### 17.5 Limites anti-abus

| Limite | Règle | Réponse |
|---|---|---|
| Connexion, par identifiant | 5 échecs pour la même `username_key` en 15 minutes glissantes, que le compte existe ou non | `429 too_many_attempts` |
| Connexion, par IP | 5 échecs pour le même `ip_hash` en 15 minutes glissantes | `429 too_many_attempts` |
| Mauvais mot de passe actuel (`compte-mot-de-passe`, `compte-suppression`) | Compté **comme un échec de connexion** sur l'identifiant et l'IP, avec les mêmes seuils | `401 wrong_password`, puis `429` |
| Inscription, par IP | 5 inscriptions (réussies ou piégées) pour le même `ip_hash` en 24 h glissantes | `429 too_many_registrations` |
| Champ piège | Champ invisible dans le formulaire d'inscription, envoyé sous la clé JSON `honeypot`. S'il est non vide, l'inscription est refusée et comptée. | `400 registration_refused` |

**Ordre à la connexion** : forme de l'identifiant (`422` si invalide, non compté), puis limites (`429` **sans** vérifier le mot de passe), puis recherche de l'utilisateur, puis `password_verify`, réel ou factice. En cas d'échec : insertion dans `login_attempts`, puis calcul du nombre d'essais restants. En cas de succès : effacement des échecs de cette `username_key` (pas de ceux de l'IP), rehachage éventuel, session.

**Réponses** (montrables telles quelles, cf. maquette `compte-mobile.html`) :
- `401 invalid_credentials` : « Identifiant ou mot de passe incorrect. Vérifiez les deux, puis réessayez. Il vous reste 2 essais. ». Le nombre est aussi donné dans `error.remaining_attempts`, et c'est le plus petit des deux restes (identifiant et IP). La forme est « 1 essai » au singulier.
- **Le 5ᵉ échec** répond directement `429 too_many_attempts` : « Connexion bloquée pendant 15 minutes. Après 5 mots de passe incorrects, la connexion est bloquée pour protéger votre compte. ». S'y ajoutent `error.retry_at` (ISO 8601 UTC, par exemple `2026-12-12T17:57:00Z`) et l'en-tête `Retry-After` (en secondes). L'interface ajoute « Réessayez à 18:57. » **en heure locale** du téléphone, puisque le serveur ne connaît pas le fuseau. Elle garde le bouton grisé jusque-là, avec « Le bouton se réactive à 18:57. ».
- `retry_at` = date du plus ancien des 5 derniers échecs + 15 minutes (fenêtre glissante). On prend la plus tardive des deux limites, identifiant ou IP.
- `429 too_many_registrations` : « Trop de comptes ont été créés depuis cette connexion. Réessayez plus tard. », avec `retry_at` et `Retry-After`.
- `400 registration_refused` : « Inscription refusée. Rechargez la page, puis réessayez. ». Volontairement vague.

**IP utilisée** : `REMOTE_ADDR` seulement, validée par `filter_var`. `X-Forwarded-For` est ignoré, parce que n'importe qui peut l'écrire. Conséquences connues :
- sur l'aperçu MilForge, tous les testeurs partagent l'IP du proxy, et 5 échecs, toutes personnes confondues, bloquent la connexion 15 minutes. Le guide de test le dira ;
- si MilFister place un jour un proxy (Cloudflare) devant le site, la limite par IP devient collective. Il faudra alors revoir ce point.

Le blocage par identifiant permet à un tiers de gêner la connexion d'un compte pendant 15 minutes : c'est le prix de la règle du cahier des charges (critère 15). Les données ne sont pas touchées, et la maquette le dit.

Classes : `App\Security\RateLimiter` (`checkLogin`, `recordLoginFailure`, `clearLogin`, `checkSignup`, `recordSignup`) et `App\Security\IpHasher`. Les seuils (5, 15 min, 5, 24 h) sont des constantes de `RateLimiter`. L'horloge est injectée (`App\Clock`) pour les tests.

### 17.6 Chiffrement des webhooks

#### 17.6.1 La clé

- `app.key` de `config/config.local.php` : 32 octets encodés en base64, générés par `install.php` à l'étape 4 depuis la v0.1. Toutes les installations v0.1 à v0.4 en ont une.
- Une clé est **valide** si `base64_decode($k, true)` réussit et fait exactement `SODIUM_CRYPTO_SECRETBOX_KEYBYTES` (32) octets.
- **Copie de secours** (nouveau, voir §17.11.3) : `storage/app-key.php`. C'est un fichier PHP avec la garde `APP_ROOT`, qui renvoie `['key' => '…']`, en droits `0600`. `storage/` n'est jamais touché par une livraison et refuse tout accès web (§3.3 de `docs/securite.md`).
- **Ordre de lecture** (`Config::load()`, qui reste seul à lire ces fichiers) : la clé de `config.local.php` si elle est valide, sinon celle de `storage/app-key.php` si elle est valide, sinon aucune.
- **Empreinte** : `settings.app_key_id` = `bin2hex(sodium_crypto_kdf_derive_from_key(16, 3, 'dwm-keys', clé))`. Elle permet de savoir si la clé chargée est bien celle qui a chiffré les webhooks existants, sans rien révéler de la clé.
- `App\Security\AppKey` fait trois choses :
  - `status()` renvoie `ok`, `missing` ou `mismatch` ;
  - `ensure(PDO)` est appelée par la route `etat` à côté de `ensureUpToDate()`, et au premier accès aux services de compte. Elle écrit `app_key_id` s'il est absent (`INSERT IGNORE`), et la copie de secours si elle est absente. Elle n'écrase **jamais** une copie existante : si celle-ci diffère, un avertissement est journalisé, sans la clé ;
  - `key()` renvoie la clé, ou lève une exception si `status()` n'est pas `ok`.

#### 17.6.2 Chiffrer, retrouver, afficher

- **Chiffrement** : `sodium_crypto_secretbox($lienCanonique, $nonce, $cle)`, avec un nonce aléatoire de 24 octets **à chaque écriture**. La clé est `app.key` elle-même.
- **Sous-clés dérivées** d'`app.key` par `sodium_crypto_kdf_derive_from_key(32, id, 'dwm-keys', $cle)` :
  - id 1 pour `url_lookup` = `sodium_crypto_generichash($lienCanonique, sous-clé 1, 32)` ;
  - id 2 pour le hachage des IP (§17.1.5) ;
  - l'id 3 (16 octets) est l'empreinte `app_key_id`.
  On ne se sert jamais de la même clé pour deux usages.
- **Déchiffrement** : `sodium_crypto_secretbox_open`. Si le résultat est `false`, ou si le lien obtenu ne repasse pas `WebhookUrl::parse` (§17.6.5), la réponse est `500 webhook_unreadable` : « Ce webhook enregistré ne peut pas être lu. Supprimez-le, puis ajoutez-le à nouveau. ». Le journal ne reçoit que l'identifiant du webhook.
- **Affichage** : uniquement `url_hint`, présenté « …a1b2 ». La liste, l'ajout et le renommage ne renvoient **jamais** le lien. La liste ne déchiffre rien : elle marche même sans clé.
- `sodium_memzero()` est appliqué au lien en clair dès qu'il n'est plus utile côté PHP. C'est une précaution, pas une garantie.
- Classe : `App\Security\WebhookCipher` (`encrypt(string): EncryptedUrl` avec `ciphertext`, `nonce`, `lookup` et `hint`, puis `decrypt(ciphertext, nonce): string` et `lookup(string): string`).

#### 17.6.3 Jamais en entier à l'écran ni dans les journaux

- Le lien n'apparaît **dans aucune réponse sauf** `webhook-lien` (§17.6.6) et `compte-export` (§17.8.4).
- `Api` ne journalise que la classe et la position d'une exception (§6.3). Aucun contrôleur ne journalise de corps de requête. `WebhookUrl` et `WebhookCipher` ne mettent jamais le lien ni le jeton dans un message d'exception.
- Côté navigateur : §17.10.6.
- Un test vérifie qu'après un ajout, la ligne en base ne contient ni le jeton ni le lien en clair (critère 13).

#### 17.6.4 Sans clé, ou avec la mauvaise clé

**L'API ne génère jamais de clé.** Seul `install.php` le fait, à l'étape 4 d'une première installation. Une clé générée en silence rendrait illisibles, sans le dire, tous les webhooks déjà enregistrés.

| Situation | Routes touchées | Réponse |
|---|---|---|
| `missing` : aucune clé valide | `webhook-ajout`, `webhook-lien` | `503 encryption_key_missing` : « Les webhooks enregistrés sont indisponibles : la clé de chiffrement du site est absente. Le propriétaire du site doit restaurer le fichier config/config.local.php depuis sa sauvegarde. Vous pouvez toujours coller un lien à la main. » |
| `mismatch` : empreinte différente de `settings.app_key_id` | idem | `503 encryption_key_mismatch` : « Les webhooks enregistrés sont indisponibles : la clé de chiffrement du site a changé. Le propriétaire du site doit restaurer l'ancien fichier config/config.local.php (ou storage/app-key.php). » |

- La liste, le renommage, la suppression et tout le reste du compte **continuent de marcher**.
- L'export sort quand même, avec `"url": null` et `"url_unavailable": true` pour chaque webhook (§17.8.4).
- `moi` renvoie `webhooks_available: false`. L'interface affiche alors le bandeau du tableau ci-dessus dans la bibliothèque, et grise les webhooks enregistrés dans « Où envoyer ? », où le lien collé à la main reste proposé.
- `etat` gagne le champ `webhook_encryption: "ok" | "missing" | "mismatch"` (aucun secret), utile pour le guide de test et pour MilFister.
- Si la base n'a encore aucun webhook et qu'il n'y a pas d'`app_key_id` (installation neuve), la première clé valide devient la référence.

#### 17.6.5 Validation et normalisation du lien côté serveur

`App\Security\WebhookUrl::parse(string $saisie): ?ParsedWebhookUrl` applique **les mêmes règles** que `analyserLien()` de `frontend/src/discord/webhook.js` :
1. saisie de 512 caractères au plus (un vrai lien en fait environ 120) ;
2. suppression de **tous** les blancs (`preg_replace('/\s+/u', '', …)`) ;
3. si la saisie commence par un hôte autorisé suivi de `/`, sans schéma, on ajoute `https://` devant ;
4. expression `#^https://([a-z.]+)/api(?:/v\d+)?/webhooks/(\d{17,20})/([A-Za-z0-9_-]+)/?$#i`, avec un hôte (en minuscules) parmi `discord.com`, `discordapp.com`, `canary.discord.com` et `ptb.discord.com` ;
5. le résultat est l'identifiant, le jeton et le lien **canonique** `https://discord.com/api/webhooks/{id}/{jeton}`. C'est lui qui est chiffré et haché : deux écritures du même webhook donnent le même `url_lookup`.

Les tests PHP reprennent les cas des tests Vitest de `webhook.js` (hôtes, `v10`, barre finale, blancs, schéma absent, faux hôte, identifiant trop court). Ainsi, client et serveur ne peuvent pas diverger sans qu'un test échoue. Le serveur **ne contacte pas Discord** : c'est le navigateur qui vérifie que le webhook existe (`verifierWebhook`) avant d'appeler `webhook-ajout` (§17.10.5).

#### 17.6.6 Lien complet pour l'envoi

Le navigateur envoie **directement** à Discord (§12). Il lui faut donc le lien complet du webhook choisi, et il l'obtient ainsi :
- `POST api/index.php?route=webhook-lien` avec le corps `{ "id": 12 }`, l'en-tête `X-CSRF-Token` et le contrôle d'origine. Le lien n'est **jamais** dans l'URL (§6.2), et une requête `POST` n'est ni préchargée ni mise en cache ;
- requête `SELECT … FROM webhooks WHERE id = ? AND user_id = ?`. Un webhook d'un autre compte, ou inexistant, donne `404 not_found` ;
- réponse `200 { "ok": true, "data": { "url": "https://discord.com/api/webhooks/…" } }`, avec `Cache-Control: no-store, private` et `Pragma: no-cache` ;
- côté navigateur, le lien va dans `state/destination.js` (§17.10.6), en mémoire seulement. Il n'est jamais placé dans un champ, ni affiché, ni écrit dans `localStorage` ou le brouillon. Il est oublié à la déconnexion, à « Nouveau message » et au changement de destination.

C'est la même exposition que l'export : le propriétaire connecté peut récupérer ses propres liens, et personne d'autre.

### 17.7 Quotas, tailles et noms

#### 17.7.1 Limites

| Élément | Limite | Contrôle | Erreur |
|---|---|---|---|
| Webhooks par compte | **50** | Dans une transaction : `SELECT id FROM users WHERE id = ? FOR UPDATE` (verrou de la ligne utilisateur, qui sérialise les écritures d'un même compte), puis `COUNT(*)`, puis `INSERT` | `409 quota_exceeded` : « Vous avez atteint 50 webhooks enregistrés. Supprimez-en un pour en ajouter un autre. » |
| Messages par compte | **200** | Même méthode, pour la création et la duplication | `409 quota_exceeded` : « Vous avez atteint 200 messages enregistrés. Supprimez-en un pour en enregistrer un autre. » |
| Taille d'un message | **65 536 octets** (64 Kio) | `strlen` du JSON **stocké**, après normalisation (§17.7.3) | `413 message_too_large` : « Ce message pèse 70 Ko : un message enregistré pèse 64 Ko au maximum. Retirez du texte ou un embed. » (taille arrondie au Ko supérieur) |
| Nom d'un webhook ou d'un message | **1 à 80** caractères | §17.7.2 | `422 invalid_name` : « Donnez un nom de 1 à 80 caractères. » |
| Corps d'une requête | 128 Kio (§6.2) | Lecture de `php://input` bornée | `413 body_too_large` : « La demande est trop volumineuse. » |

Les maximums sont renvoyés par l'API (`quota.max`, `max_size_bytes`) : l'interface ne les recopie pas. Les constantes vivent dans `App\Quotas` (`WEBHOOKS = 50`, `MESSAGES = 200`, `MESSAGE_BYTES = 65536`, `NAME_CHARS = 80`). L'affichage utilise 1 Ko = 1 024 octets, comme la maquette (« 64 Ko », « 1,8 Ko »).

#### 17.7.2 Noms

`App\Validation\Name::clean(mixed): ?string` :
- chaîne seulement, en UTF-8 valide ;
- les caractères de contrôle (`\p{Cc}`, retours à la ligne compris) sont remplacés par une espace ;
- les espaces sont réduites, puis `trim` ;
- résultat de 1 à 80 points de code, sinon `null` (erreur `422 invalid_name`).

Les doublons de nom sont permis. Le nom est toujours affiché par interpolation Vue, jamais en HTML.

#### 17.7.3 Contenu d'un message (format brouillon v3)

`App\Validation\MessageContent::normalize(mixed): array` :
- objet JSON avec `"v": 3`. Une autre version donne `422 invalid_message_content`, avec le message « Le contenu du message n'est pas valide. Rechargez la page, puis réessayez. » ;
- **liste blanche** des clés de premier niveau : `v`, `content`, `username`, `avatar_url`, `embeds`, `proteger`, `silencieux`, `masquerLiens`, `fil`, `filId`, `forum`, `forumTitre`. **Toute autre clé est refusée** (`422`), en particulier `webhookUrl`, `fichiers`, `files` et `attachments`. Une clé absente prend sa valeur par défaut (chaîne vide, `proteger` vrai, autres options fausses), comme `lireBrouillon()` ;
- types : chaînes pour les textes, booléens pour les cinq options. `embeds` est un tableau de 10 objets au plus. Chaque embed n'a que les clés `title`, `url`, `description`, `color`, `author` (objet `name`, `url`, `icon_url`), `fields` (25 au plus, objets `name`, `value`, `inline`), `thumbnail_url`, `image_url`, `footer_text` et `timestamp`. Ce sont des chaînes, sauf `inline` qui est un booléen. Profondeur JSON limitée à 16 ;
- le serveur **ne recopie pas** les limites de Discord : 2 000 caractères, 6 000, etc. restent l'affaire de `limits.js`, et le bouton Envoyer reste grisé tant qu'une limite est dépassée. On peut donc enregistrer un message en cours, trop long, pour le finir plus tard. À la lecture, le client nettoie toujours le contenu avec `nettoyerEmbeds()` et les mêmes règles que `lireBrouillon()` ;
- le JSON stocké est `json_encode($normalise, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_LINE_TERMINATORS | JSON_THROW_ON_ERROR)`. Ces options donnent la même taille que `JSON.stringify` côté navigateur, ce qui a été vérifié pour `/`, `é` et U+2028. L'interface peut donc annoncer la taille avant l'envoi, avec `new TextEncoder().encode(JSON.stringify(contenu)).length` ;
- `embed_count` = nombre d'embeds, et `size_bytes` = taille du JSON stocké.

### 17.8 Routes de l'API

#### 17.8.1 Règles communes

- **Adresse** : `api/index.php?route=<nom>`. Pour un `GET`, les paramètres sont dans la chaîne de requête (`&id=12`). Pour un `POST`, tout est dans le corps JSON, y compris `id`. Les noms suivent le §6.2 (`^[a-z0-9-]{1,40}$`, en français).
- **Identifiants** : entiers positifs (`BIGINT UNSIGNED`), envoyés en nombre JSON. Un `id` absent, non entier ou ≤ 0 donne `422 invalid_id` (« Identifiant invalide. »).
- **Dates** : ISO 8601 UTC, par exemple `"2026-12-12T09:30:00Z"`.
- **Erreurs** : format du §6.3, éventuellement complété par `error.field` (champ en cause : `username`, `password`, `name`…) et par des données propres à l'erreur (`remaining_attempts`, `retry_at`, `existing`). `JsonResponse::error()` reçoit pour cela un paramètre `array $extra = []`.
- **Propriétaire** : **toute** requête sur `webhooks` ou `messages` porte `AND user_id = ?`, l'id de la session. Une ressource d'un autre compte et une ressource inexistante donnent **la même réponse**, `404 not_found` : « Ce webhook n'existe pas ou plus. » ou « Ce message n'existe pas ou plus. ». On ne peut donc pas deviner l'existence d'une ressource d'autrui (critère 14).
- **Piège du nombre de lignes** : sous MariaDB, un `UPDATE` qui ne change rien (renommer avec le même nom) renvoie 0 ligne modifiée. On ne peut pas utiliser `PDO::MYSQL_ATTR_FOUND_ROWS`, interdite au §6.5. Les renommages et modifications font donc, dans une transaction, `SELECT … WHERE id = ? AND user_id = ? FOR UPDATE` (absent donne `404`), puis l'`UPDATE`. On ne déduit **jamais** un `404` de `rowCount()`. La suppression, elle, peut se fier à `rowCount()` (0 donne `404`).
- **`HEAD`** sur une route `GET` est traité comme `GET`, sans corps : le point du §9 de `docs/securite.md` est réglé. `OPTIONS` donne `405`.

**Site non installé, base injoignable** : le garde « base » (§17.9.2) répond avant tout contrôleur.

| Cas | `moi` | Toutes les autres routes de compte |
|---|---|---|
| Site non installé | `200 { "accounts_available": false, "reason": "not_installed", "authenticated": false }` | `503 not_installed` : « Le site n'est pas encore installé : les comptes ne sont pas disponibles. » |
| Base non configurée ou injoignable, ou mise à jour du schéma en échec | `200 { "accounts_available": false, "reason": "database_unavailable", "authenticated": false }` | `503 database_unavailable` : « Les comptes sont momentanément indisponibles. L'éditeur et l'envoi par lien collé marchent toujours. Réessayez dans un instant. » |

Les deux cas renvoient aussi `Retry-After: 30` en `503`. `etat` est inchangé : il décrit l'état et ne renvoie jamais d'erreur.

**Erreurs transversales** :
- `400 invalid_json` : « La demande est mal formée. » (corps illisible, pas un objet, profondeur dépassée) ;
- `415 unsupported_media_type` : « La demande doit être envoyée en JSON. » ;
- `413 body_too_large` ;
- `401 not_authenticated` : « Connectez-vous pour accéder à cette fonction. », ou « Votre session a pris fin. Reconnectez-vous. » si une session existait ;
- `403 csrf_failed` ;
- `404 unknown_route`, `405 method_not_allowed` (§6.2) ;
- `500 internal_error` (§6.3).

Gardes : **B** = base disponible, **O** = contrôle d'origine (§17.3), **U** = utilisateur connecté, **J** = jeton `X-CSRF-Token`.

#### 17.8.2 Compte

| Route | Méthode, gardes | Corps JSON | Réponse (`data`) | Erreurs propres |
|---|---|---|---|---|
| `moi` | `GET` · B | — | Connecté : `{ "accounts_available": true, "authenticated": true, "user": { "username", "theme", "created_at" }, "csrf_token", "quotas": { "webhooks": { "used", "max" }, "messages": { "used", "max" } }, "max_message_bytes": 65536, "webhooks_available": true }`. Anonyme ou session finie : `{ "accounts_available": true, "authenticated": false }`. Toujours `200`. | — |
| `compte-inscription` | `POST` · B O | `{ "username", "password", "accept_terms": true, "theme": "auto", "honeypot": "" }` | `201`, même forme que `moi` connecté. La session est ouverte. | `422 invalid_username` « L'identifiant doit faire 3 à 32 caractères : lettres sans accent, chiffres et tirets (pas au début ni à la fin). » · `422 password_too_short` « Le mot de passe doit faire au moins 10 caractères. » · `422 password_too_long` « Le mot de passe doit faire 128 caractères au plus. » · `422 password_same_as_username` « Le mot de passe ne doit pas être votre identifiant. » · `422 terms_not_accepted` « Cochez la case : il faut avoir 15 ans ou plus et accepter les conditions d'utilisation. » · `422 invalid_theme` · `409 username_taken` « Cet identifiant est déjà pris. Choisissez-en un autre. » · `400 registration_refused` · `429 too_many_registrations` |
| `compte-connexion` | `POST` · B O | `{ "username", "password" }` | `200`, même forme que `moi` connecté | `422 invalid_username` (forme) · `401 invalid_credentials` (+ `remaining_attempts`) · `429 too_many_attempts` (+ `retry_at`, `Retry-After`) |
| `compte-deconnexion` | `POST` · B O (J si une session existe) | `{}` | `200 { "authenticated": false }`. Répond aussi `200` si la session était déjà finie. | — |
| `compte-mot-de-passe` | `POST` · B O U J | `{ "current_password", "new_password" }` | `200 { "csrf_token" }` (nouvelle session, nouveau jeton). Les autres sessions sont invalidées (§17.2). | `401 wrong_password` « Le mot de passe actuel est incorrect. » (compté) · `429 too_many_attempts` · `422 password_too_short`, `password_too_long`, `password_same_as_username` |
| `compte-theme` | `POST` · B O U J | `{ "theme": "auto" \| "light" \| "dark" }` | `200 { "theme" }` | `422 invalid_theme` « Thème inconnu. » |
| `compte-export` | `POST` · B O U J | `{}` | `200` : **le fichier d'export lui-même** (§17.8.4), et non l'enveloppe `{ ok, data }` | — (la clé absente ne bloque pas) |
| `compte-suppression` | `POST` · B O U J | `{ "password", "confirm": true }` | `200 { "deleted": true }`. La session est détruite et le cookie expiré. | `422 confirmation_required` « Cochez la case pour confirmer. » · `401 wrong_password` (compté) · `429 too_many_attempts` |

#### 17.8.3 Webhooks et messages

| Route | Méthode, gardes | Corps / paramètres | Réponse (`data`) | Erreurs propres |
|---|---|---|---|---|
| `webhooks` | `GET` · B U | — | `{ "webhooks": [ { "id", "name", "hint": "a1b2", "created_at", "updated_at" } ], "quota": { "used", "max": 50 } }`, triés par nom (collation `utf8mb4_unicode_ci`), puis par `id` | — |
| `webhook-ajout` | `POST` · B O U J | `{ "name", "url" }` | `201 { "webhook": { "id", "name", "hint", "created_at", "updated_at" }, "quota" }` | `422 invalid_name` · `422 invalid_webhook_url` (texte `MESSAGE_LIEN_INVALIDE` de `webhook.js`) · `409 webhook_exists` « Ce webhook est déjà enregistré sous le nom « Annonces ». » (+ `existing: { id, name }`) · `409 quota_exceeded` · `503 encryption_key_missing` ou `encryption_key_mismatch` |
| `webhook-renommage` | `POST` · B O U J | `{ "id", "name" }` | `200 { "webhook" }` | `422 invalid_id`, `invalid_name` · `404 not_found` |
| `webhook-suppression` | `POST` · B O U J | `{ "id" }` | `200 { "deleted": true, "quota" }` | `422 invalid_id` · `404 not_found` |
| `webhook-lien` | `POST` · B O U J | `{ "id" }` | `200 { "url" }`, avec `no-store, private` (§17.6.6) | `422 invalid_id` · `404 not_found` · `503 encryption_key_missing` ou `encryption_key_mismatch` · `500 webhook_unreadable` |
| `messages` | `GET` · B U | — | `{ "messages": [ { "id", "name", "embed_count", "size_bytes", "created_at", "updated_at" } ], "quota": { "used", "max": 200 }, "max_size_bytes": 65536 }`, triés par `updated_at` décroissant, puis `id` décroissant | — |
| `message` | `GET` · B U | `?id=12` | `{ "message": { "id", "name", "embed_count", "size_bytes", "created_at", "updated_at", "content": { "v": 3, … } } }` | `422 invalid_id` · `404 not_found` |
| `message-creation` | `POST` · B O U J | `{ "name", "content": { "v": 3, … } }` | `201 { "message": { … sans content }, "quota" }` | `422 invalid_name`, `invalid_message_content` · `413 message_too_large` · `409 quota_exceeded` |
| `message-modification` | `POST` · B O U J | `{ "id", "content", "name"? }` | `200 { "message": { … sans content } }`. `updated_at` est mis à jour. | `422 invalid_id`, `invalid_name`, `invalid_message_content` · `413 message_too_large` · `404 not_found` |
| `message-duplication` | `POST` · B O U J | `{ "id", "name"? }` | `201 { "message", "quota" }`. Nom par défaut : « Nom d’origine (copie) », coupé à 80 caractères. | `422 invalid_id`, `invalid_name` · `404 not_found` · `409 quota_exceeded` |
| `message-renommage` | `POST` · B O U J | `{ "id", "name" }` | `200 { "message" }`. `updated_at` est mis à jour : un message renommé remonte dans la liste. | `422 invalid_id`, `invalid_name` · `404 not_found` |
| `message-suppression` | `POST` · B O U J | `{ "id" }` | `200 { "deleted": true, "quota" }` | `422 invalid_id` · `404 not_found` |

**Modifications concurrentes** (même message ouvert sur deux appareils) : c'est le **dernier enregistrement qui gagne**, sans contrôle de version en v0.5. C'est un choix de simplicité, qu'on pourra revoir.

**Suppression du compte** : dans une transaction, `DELETE FROM users WHERE id = ?` (la cascade efface `webhooks`, `messages` et, au lot 6, `tracked_messages`), puis `DELETE FROM login_attempts WHERE username_key = ?`, puis destruction de la session. Les messages publiés sur Discord ne sont pas touchés : le serveur ne contacte jamais Discord. Les sessions des autres appareils tombent d'elles-mêmes à leur requête suivante, puisque l'utilisateur est introuvable (§17.2).

#### 17.8.4 Export (droit d'accès, RGPD)

**Décision : l'export contient les liens de webhook en entier.**

Pourquoi :
- La maquette validée par MilFister l'annonce : « Il contient vos liens de webhook en entier : quiconque les a peut écrire dans vos salons ». Le texte d'avertissement est déjà prévu.
- Le RGPD (articles 15 et 20) donne droit à **toutes** les données fournies par la personne, dans un format réutilisable. Le lien de webhook en fait partie, et un « …a1b2 » ne servirait à rien pour une réutilisation ailleurs.
- Côté sécurité, l'export n'ouvre aucun accès nouveau. Il exige une session, le contrôle d'origine et le jeton. Le propriétaire peut de toute façon obtenir chaque lien par `webhook-lien`, et personne d'autre ne peut obtenir l'export. Le risque est que le fichier traîne sur l'appareil : c'est l'objet de l'avertissement, affiché à l'écran et répété dans le fichier.

Format : `Content-Type: application/json; charset=utf-8`, `Content-Disposition: attachment; filename="mes-donnees-<identifiant>-AAAA-MM-JJ.json"` (l'identifiant est en ASCII, sans risque), `Cache-Control: no-store`. Le contenu est encodé avec `JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES`, pour être lisible dans n'importe quel éditeur de texte :

```json
{
  "format": "discord-webhook-messages-export",
  "format_version": 1,
  "exported_at": "2026-12-12T09:30:00Z",
  "site_version": "0.5.0",
  "notice": "Export de vos données du site Discord Webhook Messages. Ce fichier contient vos liens de webhook en entier : quiconque les a peut écrire dans vos salons. Gardez-le en lieu sûr.",
  "account": { "username": "milfister", "theme": "dark", "created_at": "…", "last_seen_at": "…" },
  "webhooks": [
    { "name": "Annonces", "url": "https://discord.com/api/webhooks/…", "created_at": "…", "updated_at": "…" }
  ],
  "messages": [
    { "name": "Soirée jeux de décembre", "created_at": "…", "updated_at": "…", "content": { "v": 3, "content": "…", "embeds": [ … ] } }
  ]
}
```

- Les `id` internes ne sont pas exportés : ils n'ont aucun sens hors du site.
- Sans clé valide, chaque webhook porte `"url": null, "url_unavailable": true`, et `notice` le signale. Un webhook illisible est traité de la même façon.
- Les messages suivis s'ajouteront au lot 6 (clé `tracked_messages`, `format_version` inchangé puisque c'est un ajout).
- Les échecs de connexion récents (24 h au plus) ne sont pas inclus : ce sont des journaux de sécurité à durée très courte. La politique de confidentialité (lot 7) le dira.

Côté interface : `fetch` en `POST`, réponse lue en `Blob`, puis lien temporaire `<a download>` sur `URL.createObjectURL()`, libéré aussitôt après. Le fichier ne passe jamais par `localStorage`.

### 17.9 Organisation du code PHP

#### 17.9.1 Fichiers

```
src/
├── Clock.php  SystemClock.php        Horloge injectable (FixedClock dans les tests)
├── Quotas.php                         Constantes 50 / 200 / 65536 / 80
├── Services.php                       Conteneur paresseux : dépôts, chiffrement, limites, horloge
├── Auth/
│   ├── Authenticator.php              Inscription, connexion, déconnexion, utilisateur courant, auth_version
│   ├── PasswordHasher.php             Argon2id / bcrypt pré-haché, needsRehash, hash factice
│   ├── PasswordPolicy.php             10 à 128 caractères, différent de l'identifiant
│   ├── UsernamePolicy.php             Règle de l'identifiant, clé en minuscules
│   ├── SessionStore.php               Interface : get, set, regenerate, destroy, close
│   ├── PhpSessionStore.php            Session PHP réelle (cookie dwm_session, storage/sessions/)
│   └── SessionCookie.php              Paramètres du cookie (fonction pure, testée)
├── Security/
│   ├── AppKey.php                     Statut de la clé, copie de secours, empreinte
│   ├── WebhookCipher.php              secretbox, sous-clés, lookup, hint
│   ├── WebhookUrl.php                 Validation et normalisation (mêmes règles que webhook.js)
│   ├── Csrf.php                       Contrôle d'origine et jeton
│   ├── RateLimiter.php                Limites de connexion et d'inscription
│   └── IpHasher.php                   Préfixe IP haché
├── Repository/
│   ├── UserRepository.php             Interfaces…
│   ├── WebhookRepository.php
│   ├── MessageRepository.php
│   ├── AttemptRepository.php          login_attempts + signup_attempts
│   └── Pdo/                           …et leurs implémentations MariaDB (PdoUserRepository…)
├── Validation/
│   ├── Name.php                       Noms de 1 à 80 caractères
│   └── MessageContent.php             Brouillon v3 : liste blanche, normalisation, taille
└── Http/
    ├── Api.php                        Table des routes + gardes (étendu)
    ├── ApiError.php                   Exception « statut, code, message, extra »
    ├── Context.php                    Requête, configuration, session, services, utilisateur
    ├── Request.php                    + instance : méthode, en-têtes, query, json(), clientIp()
    ├── JsonResponse.php               + paramètre $extra, + réponse « fichier » pour l'export
    ├── AccountController.php          moi, inscription, connexion, déconnexion, mot de passe, thème, suppression
    ├── ExportController.php           compte-export
    ├── WebhookController.php          webhooks, ajout, renommage, suppression, lien
    └── MessageController.php          messages, message, création, modification, duplication, renommage, suppression
```

Les règles du §14 s'appliquent : syntaxe PHP 8.2, `final`, `declare(strict_types=1)`, aucune constante `PDO::MYSQL_ATTR_*`. Les dépôts PDO n'utilisent que des requêtes préparées, et **chaque méthode** qui touche une ressource reçoit `int $userId` en premier paramètre. Il n'existe **aucune** méthode « par id seul ».

#### 17.9.2 Passage de la requête, de la session et de la base

```php
// Api::routes() : route → méthode → [contrôleur, action, garde]
'etat'          => ['GET'  => [StatusController::class,  'show',   Guard::PUBLIC]],
'moi'           => ['GET'  => [AccountController::class, 'me',     Guard::DATABASE]],
'compte-connexion' => ['POST' => [AccountController::class, 'login', Guard::ANONYMOUS_WRITE]],
'webhook-lien'  => ['POST' => [WebhookController::class, 'reveal', Guard::USER]],
// …
```

- `Api::dispatch(string $method, string $route, Config $config, ?Context $context = null)`. Les appels à trois arguments des tests existants marchent toujours : le contexte est alors construit depuis les variables globales (`Context::fromGlobals($config)`).
- **Gardes**, appliqués par `Api` avant d'instancier le contrôleur, dans cet ordre :
  - `PUBLIC` : rien ;
  - `DATABASE` : `$context->services()`. Au premier appel, cela teste l'installation (`Installation::isInstalled`), ouvre PDO, lance `SchemaMigrator::ensureUpToDate()` et `AppKey::ensure()`. Échec : `503` (§17.8.1), sauf pour `moi`, qui transforme cet échec en `accounts_available: false` ;
  - `ANONYMOUS_WRITE` : `POST` JSON, puis origine (§17.3), puis `DATABASE` ;
  - `USER` : pour un `POST`, origine et JSON ; puis `DATABASE` ; puis session reprise et utilisateur chargé avec contrôle d'`auth_version` (sinon `401`) ; puis, pour un `POST`, jeton CSRF (sinon `403`).
- `Context` expose `config`, `request` (corps JSON lu une seule fois, à la demande), `session()`, `services()`, `user()` (posé par le garde `USER`) et `clock()`.
- Les contrôleurs sont construits par `new $class($context)`. Une action renvoie une `JsonResponse`, ou lève une `ApiError`, que `Api` transforme en réponse. Toute autre exception donne `500 internal_error`, avec la classe et la ligne au journal seulement.
- `Services` a deux fabriques : `Services::fromPdo(PDO, Config, Clock)` (production et tests MariaDB) et `Services::inMemory(Clock, ?string $key)` (tests sans base). `transaction(callable)` utilise `beginTransaction`/`commit` en PDO, et exécute simplement la fonction en mémoire.

#### 17.9.3 Tests

- **Sans base** (toujours lancés) : doubles en mémoire dans `tests/php/Doubles/`. On y trouve `MemoryUserRepository`, `MemoryWebhookRepository`, `MemoryMessageRepository`, `MemoryAttemptRepository` (qui reproduisent unicité, cascade, quotas et filtrage par `user_id`), `ArraySessionStore` et `FixedClock`. `tests/run.php` les charge (`require_once` de `tests/php/Doubles/*.php`) avant les tests. Les scénarios passent par `Api::dispatch()` avec un `Context` de test : vraie table des routes, vrais gardes, vrais contrôleurs.
- **Avec MariaDB**, quand `DB_*` est défini (§13) : on rejoue `schema.sql` deux fois de suite (v2 rejouable), puis on teste la migration d'une base v1 (seulement `settings`, `schema_version` = 1) vers v2 avec `ensureUpToDate()`, sans perte des réglages. Ensuite, **les mêmes scénarios** sont rejoués sur `Services::fromPdo()` : chaque scénario est une fonction qui reçoit un `Services`. Chaque test crée des comptes au nom aléatoire (`t-<hex>`) et les supprime à la fin, ce qui efface tout par cascade. Pas de `TRUNCATE`. Sans `DB_*`, ces tests sont ignorés et le disent.
- **À couvrir au minimum** :
  - règles d'identifiant et de mot de passe ;
  - Argon2id, bcrypt pré-haché et rehachage ;
  - les 5 échecs puis `429` avec `retry_at`, par identifiant et par IP, et la fenêtre de 15 minutes (horloge avancée) ;
  - limite d'inscription et champ piège ;
  - origine refusée, jeton absent ou faux ;
  - `auth_version` (une autre session donne `401` après un changement de mot de passe) ;
  - chiffrement aller-retour, base sans lien en clair, clé absente ou différente (`503`), copie de secours ;
  - `WebhookUrl` (mêmes cas que Vitest) ;
  - `MessageContent` (clé `webhookUrl` refusée, 65 536 octets acceptés, 65 537 refusés) ;
  - quotas 50 et 200 ;
  - **isolation** (critère 14) : le compte B reçoit `404` sur lecture, modification, duplication, renommage, suppression et `webhook-lien` des ressources de A, et ses listes ne les contiennent pas ;
  - suppression du compte (cascade, plus de session) ;
  - export (liens présents, `null` sans clé) ;
  - `503` si le site n'est pas installé ou si la base est injoignable.
- **Interface** (Vitest) : `api/client.js` avec un `fetch` simulé (jeton, `403` puis rejeu, `401`), `state/compte.js`, `state/bibliotheque.js`, `state/destination.js` (le lien n'est jamais dans `localStorage` ni dans `message.webhookUrl`), synchronisation du thème, et brouillon v3 intact après ouverture et enregistrement d'un message.

### 17.10 Interface

#### 17.10.1 Écrans et routes par hash

`state/route.js` passe d'un choix entre deux écrans à une table de routes. Toute adresse inconnue, y compris les ancres d'évitement `#editeur` et `#apercu`, mène à l'éditeur, comme aujourd'hui. `aller(nom)` et `remplacer(nom)` gardent leur rôle. L'adresse ne contient jamais ni lien ni identifiant de message.

| Hash | Écran (composant) | Accès |
|---|---|---|
| `#/editeur` (défaut) | Éditeur (existant) | tous |
| `#/envoi` | Envoi (existant) | tous |
| `#/connexion` | `EcranConnexion.vue` | anonyme (connecté : renvoi vers `#/compte`) |
| `#/inscription` | `EcranInscription.vue` | anonyme |
| `#/compte` | `EcranCompte.vue` : « Mon compte » (identité, thème, liens) | connecté |
| `#/compte/mot-de-passe` | idem, panneau « Changer mon mot de passe » | connecté |
| `#/compte/export` | idem, panneau « Exporter mes données » | connecté |
| `#/compte/suppression` | idem, panneau « Supprimer mon compte » et écran de fin | connecté |
| `#/bibliotheque` | `EcranBibliotheque.vue`, onglet « Messages » (quotas, liste) | connecté |
| `#/bibliotheque/webhooks` | idem, onglet « Webhooks » (liste, ajout) | connecté |

- Un écran « connecté » ouvert sans session redirige (`remplacer`) vers `#/connexion`, en retenant l'écran demandé. Après la connexion ou l'inscription, on y retourne, sinon on va à `#/bibliotheque`.
- Les onglets de la maquette sont « Messages », « Suivis », « Webhooks » et « Compte ». L'onglet « Suivis » **n'apparaît pas** en v0.5 (lot 6), et « Compte » mène à `#/compte`.
- La barre du haut (`BarreHaute.vue`) gagne une entrée de compte : « Se connecter » (vers `#/connexion`) pour un anonyme, la pastille de l'initiale (vers `#/bibliotheque`) pour un connecté. Si `accounts_available` est faux, l'entrée est masquée et l'éditeur reste entier.
- Les écrans de compte et de bibliothèque sont chargés à la demande (`defineAsyncComponent(() => import(…))`). Les morceaux produits par Vite restent relatifs (`base: './'`), et l'éditeur ne s'alourdit pas.

#### 17.10.2 États

- **`state/compte.js`** : `compte = reactive({ statut, utilisateur, quotas, maxOctets, webhooksDisponibles })`, avec `statut` parmi `'inconnu'`, `'anonyme'`, `'connecte'` et `'indisponible'`. Le jeton CSRF est une variable du module, **non réactive** et non exportée. Fonctions : `chargerSession()` (appelée au démarrage par `App.vue`, après `etat`), `inscrire()`, `connecter()`, `deconnecter()`, `changerMotDePasse()`, `choisirTheme()`, `exporter()` et `supprimerCompte()`. Un `401` reçu par n'importe quel appel fait passer `statut` à `'anonyme'` et efface tout l'état lié au compte (`oublierCompte()`, ci-dessous). Le message « Votre session a pris fin. Reconnectez-vous. » s'affiche alors.
- **`state/bibliotheque.js`** : listes `messages` et `webhooks`, quotas, et `ouvert` (le message enregistré ouvert dans l'éditeur : `{ id, nom, empreinte }`). Fonctions : `chargerMessages()`, `chargerWebhooks()`, `ouvrirMessage(id)`, `enregistrer()`, `enregistrerSous(nom)`, `dupliquer(id)`, `renommerMessage()`, `supprimerMessage()`, `ajouterWebhook()`, `renommerWebhook()`, `supprimerWebhook()`.
- **`state/destination.js`** : `destination = reactive({ mode: 'manuel' | 'enregistre', webhookId, nom, indice })` et le lien complet dans une variable de module (§17.10.6). Il exporte `lienEnvoi`, un `computed` : le lien enregistré en mode `enregistre`, `message.webhookUrl` en mode `manuel`.
- **`oublierCompte()`** est appelée à la déconnexion, à la suppression et sur un `401`. Elle vide les listes, efface le lien en mémoire, remet la destination en `manuel` et efface `dwm.ouvert`. Elle laisse le brouillon et `dwm.theme`, qui sont des données de l'appareil. **Exception** : si un message enregistré est ouvert, l'éditeur est vidé, puisque son contenu est sauvegardé dans la bibliothèque. On ne laisse ainsi pas le contenu d'un compte sur un appareil partagé. S'il reste des modifications non enregistrées, une confirmation est demandée **avant** de se déconnecter. `oublierCompte({ sessionFinie, involontaire })` distingue trois cas : volontaire, session finie et indisponibilité. La déconnexion et la suppression du compte (appel par défaut, volontaires) gardent ce comportement. Une **session finie** (`sessionFinie` vrai : un `401`, ou `moi` qui répond anonyme alors que l'on était connecté) ne détruit jamais en silence des modifications : si un message enregistré est ouvert **et** `modifie` est vrai, l'éditeur et le brouillon sont gardés, seul le message est détaché (`fermerOuvert()`), et `bibliotheque.noteSession` affiche dans l'éditeur (`role="alert"`) : « Votre session a pris fin. Vos modifications sont gardées sur cet appareil : reconnectez-vous, puis enregistrez-les dans votre bibliothèque. » Sans modification, l'éditeur est vidé comme à la déconnexion. Dans tous les cas, les listes, le lien de webhook en mémoire et `dwm.ouvert` sont effacés. **Règle exacte** : seuls `deconnecter()` et `supprimerCompte()` vident l'éditeur d'un message ouvert sans condition (appel par défaut, volontaire). Tout autre oubli est **involontaire** (`involontaire` ou `sessionFinie` vrai : la session finie et l'indisponibilité ci-dessus) et garde l'éditeur et le brouillon si des modifications sont possibles : `moi` répond `accounts_available: false`, échec réseau ou serveur de `moi` au démarrage, `moi` anonyme au démarrage (statut `'inconnu'` : session expirée ou mot de passe changé ailleurs), `401`, autre compte. Le chemin « `403 csrf_failed` puis `moi` » du client API passe par la même fonction et suit la même règle. La note vient de `bibliotheque.noteSession` ; quand ce n'est pas une fin de session (`bibliotheque.noteIndisponible`), son texte est : « Les comptes sont momentanément indisponibles. Vos modifications sont gardées sur cet appareil : rechargez la page plus tard pour les enregistrer. » **Message ouvert conservé** : pour un oubli involontaire qui n'est pas une fin de session (`involontaire` vrai, `sessionFinie` faux : `moi` répond `accounts_available: false`, ou échec réseau ou serveur de `moi` au démarrage), la session est probablement encore valide. Si les modifications sont gardées, `dwm.ouvert` (`{ v, id, nom }`, ni contenu ni lien) **n'est pas effacé** : seuls `bibliotheque.ouvert`, les listes et le lien de webhook en mémoire sont vidés. Au prochain passage à `connecte`, `restaurerOuvert()` relie l'éditeur au message d'origine, recalcule `modifie` (pastille « Modifications non enregistrées » si le brouillon diffère) et retire la note. Un `401`, l'« autre compte », la déconnexion, la suppression du compte et le cas anonyme (`sessionFinie` vrai) effacent toujours `dwm.ouvert`. **Au démarrage**, `modifie` ne peut pas être calculé (le contenu enregistré n'est pas chargé) : on applique l'**option B**, « dans le doute, on garde ». Si `dwm.ouvert` est présent et qu'un brouillon existe sur l'appareil, il est gardé et la note est affichée ; sans brouillon, il n'y a rien à perdre et le marqueur est simplement effacé. Aucune empreinte n'est écrite dans `dwm.ouvert`, qui ne contient toujours ni contenu ni lien. **Retour sur l'onglet** (`relireMoiAuRetour`) : une réponse `accounts_available: false` est une indisponibilité passagère, traitée comme une erreur réseau : rien n'est changé (ni statut, ni éditeur), et la relecture suivante tranche. Seuls « autre compte » et « anonyme » déclenchent l'oubli, avec `sessionFinie`. La note disparaît aussi dès que le statut repasse à `connecte` (les modifications restent dans l'éditeur ; les boutons « Enregistrer dans ma bibliothèque » suffisent, le message d'origine n'étant plus relié), à « Nouveau message », à l'ouverture d'un message et à l'enregistrement sous un nouveau nom.

#### 17.10.3 Client API : `frontend/src/api/client.js`

```js
appelApi(route, { methode = 'GET', corps, params } = {})
// → { ok: true, statut, donnees } | { ok: false, statut, code, message, details }
```

- L'adresse est **relative** : `` `api/index.php?route=${route}` `` complétée par `URLSearchParams(params)`. Elle marche à la racine comme sous `/projet/` (§4).
- `credentials: 'same-origin'`, `cache: 'no-store'` et `Accept: application/json` partout. Pour un `POST` : `Content-Type: application/json`, `body: JSON.stringify(corps ?? {})` et `X-CSRF-Token` s'il y a un jeton (fourni par `compte.js` via `utiliserJeton()`).
- `403 csrf_failed` : appel de `moi`, puis **un seul** nouvel essai. `401` : prévient `compte.js`. Une erreur réseau donne `{ ok: false, code: 'network', message: 'Le site ne répond pas. Vérifiez votre connexion, puis réessayez.' }`.
- Le client ne journalise jamais un corps de requête ou de réponse dans la console.
- `fetch` peut être remplacé pour les tests (`utiliserFetchApi`), comme dans `envoi.js`.

#### 17.10.4 Thème lié au compte

- **Sur l'appareil**, rien ne change. `theme-init.js` lit `dwm.theme` avant le CSS et pose le thème **sans flash**. On ne le modifie pas : il ne fait aucun appel réseau.
- **Inscription** : le choix courant de l'appareil (`window.dwmTheme.get()`) est envoyé dans `theme`. Le compte prend donc le thème déjà choisi.
- **Connexion, puis chaque chargement de session (`moi`)** : **le thème du compte l'emporte**. Si `user.theme` diffère de `dwmTheme.get()`, on appelle `window.dwmTheme.set(user.theme)`, qui applique et écrit `dwm.theme`. C'est ce que demande le critère 9 (« retrouvé sur un autre appareil »).
- Au chargement suivant, `theme-init.js` applique directement le bon thème. Le seul changement visible possible survient **une fois**, au premier chargement après un changement fait sur un autre appareil, quand `moi` répond. Ce n'est pas un flash au chargement : la page s'ouvre dans le thème connu de l'appareil.
- **Changement par l'utilisateur connecté**, depuis le sélecteur du haut ou les trois boutons de « Mon compte » (qui commandent le même réglage, maquette) : `dwmTheme.set()` immédiatement, puis `POST compte-theme`. En cas d'échec, une note discrète s'affiche (« Thème non enregistré dans le compte »), sans revenir en arrière sur l'appareil.
- **Déconnexion** : `dwm.theme` reste tel quel.

#### 17.10.5 Messages enregistrés et éditeur

- **Contenu envoyé** : `{ v: 3, ...donneesBrouillon(message) }`, exactement le brouillon v3 (`CHAMPS_BROUILLON`), donc **sans** `webhookUrl` et sans fichiers.
- **Ouvrir** (bouton « Ouvrir et modifier » de la bibliothèque) :
  - si l'éditeur n'est pas vide et qu'il ne s'agit pas déjà de ce message, une confirmation est demandée sur le modèle de `ConfirmeNouveau.vue` : « Remplacer le message en cours ? ». Elle annonce les fichiers joints qui seront retirés ;
  - ensuite, `GET message`, `reinitialiser()` (ce qui vide les fichiers et libère les URL `blob:`, et efface un lien collé à la main, comme « Nouveau message » ; un webhook enregistré choisi dans `destination.js` est gardé), `appliquer(content)` (même nettoyage que le brouillon), puis `bibliotheque.ouvert = { id, nom, empreinte }` et navigation vers `#/editeur` ;
  - le brouillon automatique enregistre ce contenu comme d'habitude : **le format du brouillon v3 ne change pas**.
- **`dwm.ouvert`** : nouvelle clé `localStorage`, JSON `{ v: 1, id, nom }`, sans contenu ni secret. Elle sert à retrouver le lien avec le message enregistré après un rechargement de la page. Elle est effacée par « Nouveau message », par `oublierCompte()`, et quand `message-modification` répond `404`.
- **Empreinte** : `JSON.stringify` des données du brouillon au moment de l'ouverture ou du dernier enregistrement. Si l'éditeur diffère, on affiche « Modifications non enregistrées ».
- **Bandeau dans l'éditeur** quand un message est ouvert : « Message enregistré « Soirée jeux » », avec les boutons « Enregistrer » (`message-modification`) et « Enregistrer comme nouveau » (`message-creation`, nom demandé).
- **Sans message ouvert**, et connecté : bouton « Enregistrer dans ma bibliothèque », qui demande un nom. La proposition par défaut est le titre du premier embed, sinon les 40 premiers caractères du texte, sinon « Message du 12/12/2026 ».
- **Anonyme** : un lien discret « Se connecter pour enregistrer ce message ». Le brouillon reste sur l'appareil pendant la connexion.
- **Si `message-modification` répond `404`** (message supprimé ailleurs), on propose « Enregistrer comme nouveau ».
- **Fichiers joints** : au moment d'enregistrer, si `fichiers.liste` n'est pas vide, l'avertissement s'affiche : « ⚠ Les fichiers joints ne sont pas enregistrés avec un message : il faudra les rajouter au moment de l'envoi. ». Le même texte est affiché en permanence sous la liste de la bibliothèque (maquette).
- **Taille** : avant l'envoi au serveur, le client calcule la taille (§17.7.3). Au-delà de `max_message_bytes`, il affiche directement le message du `413`, sans appel inutile.
- **« Dupliquer », « Renommer », « Supprimer »** : panneaux de la maquette. La suppression rappelle « Les messages déjà publiés sur Discord ne sont pas touchés. ». Si le message supprimé est celui qui est ouvert, `ouvert` et `dwm.ouvert` sont effacés, mais pas l'éditeur.
- **Liste** : nom, « Modifié il y a 2 h », nombre d'embeds (« texte seul » s'il n'y en a pas) et taille en Ko (1 Ko = 1 024 octets, une décimale). C'est l'ordre de l'API.

#### 17.10.6 Choisir un webhook enregistré, et « Enregistrer ce webhook »

- **Où.** La section « 1. Où envoyer ? » de l'éditeur, là où se trouve aujourd'hui le champ du lien, devient le composant `ChoixWebhook.vue`. L'écran d'envoi garde son récapitulatif, avec le nom et « …a1b2 ». On ne déplace pas ce choix vers l'écran d'envoi : la règle `raison` exige un lien valide avant d'y aller, et cette organisation est en place depuis la v0.2.
- **Anonyme**, ou compte sans webhook : seul le champ du lien est proposé, comme en v0.4 (maquette).
- **Connecté avec des webhooks** : une liste de boutons radio « Annonces · Webhook enregistré · …a1b2 », puis « Coller un lien à la main · Pour un autre salon, sans l'enregistrer », qui ouvre le champ existant (`message.webhookUrl`).
- **Choix d'un webhook enregistré** :
  - `POST webhook-lien`, puis le lien est rangé dans `destination.js`, **jamais** dans `message.webhookUrl`. Le champ visible ne contient donc jamais un lien enregistré, même en repassant en mode manuel ;
  - `state/webhook.js` (vérification) et `state/envoi.js` (envoi) lisent `lienEnvoi` au lieu de `message.webhookUrl`, et `raison` reçoit `webhookUrl: lienEnvoi.value`. La vérification auprès de Discord (nom, avatar) et toutes les règles d'envoi s'appliquent donc sans changement ;
  - si `webhook-lien` échoue (`503` sans clé, `404`), le choix est annulé et le message d'erreur s'affiche sous la liste.
- **Le lien complet en mémoire** est effacé :
  - au retour en mode manuel ;
  - au choix d'un autre webhook ;
  - à « Nouveau message » (la destination revient en `manuel`) ;
  - à la suppression de ce webhook ;
  - à `oublierCompte()`.
  Il n'est pas gardé après un rechargement de la page : il faut choisir à nouveau, ce qui est voulu.
- **« Enregistrer ce webhook dans mes webhooks »** : case affichée en mode manuel, pour un utilisateur connecté, quand `webhooksDisponibles` est vrai. Texte de la maquette : « Le lien est chiffré et ne s'affiche jamais en entier. » Si la case est cochée, le webhook est enregistré **après un envoi réussi**, ce qui prouve que le lien est valide :
  - appel `webhook-ajout` avec le nom Discord du webhook (`webhook.nom`, coupé à 80 caractères, ou « Webhook …a1b2 » s'il est inconnu) et le lien canonique ;
  - le bandeau de réussite ajoute « Webhook enregistré sous « Forge Bot » », que l'on pourra renommer dans la bibliothèque ;
  - `409 webhook_exists` donne « Ce webhook était déjà dans vos webhooks » ;
  - les autres erreurs (quota, clé) sont dites en une phrase, sans toucher au succès de l'envoi.
- **Ajout depuis la bibliothèque** (onglet Webhooks, « Vérifier et ajouter ») : `analyserLien()`, puis `verifierWebhook()` auprès de Discord. On n'appelle `webhook-ajout` que si le statut est `ok`. Les erreurs de Discord (supprimé, limite, réseau) sont celles de `messageVerification()`.
- **Supprimer un webhook** : panneau de la maquette, sans la phrase sur les messages suivis en v0.5 (lot 6).

#### 17.10.7 Formulaires de compte

- **Champs** : `autocomplete="username"`, `current-password` et `new-password` (gestionnaires de mots de passe), `autocapitalize="off"` et `spellcheck="false"` sur l'identifiant. Bouton « Afficher » sur les mots de passe. La règle des 10 caractères est rappelée en direct (« ✔ 10 caractères : c'est bon (10 minimum). »).
- **Confirmation du mot de passe** : vérifiée **côté client** seulement (« Les deux mots de passe ne sont pas identiques… »). Le serveur ne reçoit qu'un mot de passe.
- **`<form method="post" @submit.prevent>`** : jamais en `GET`.
- **Champ piège** : `<input name="adresse_web" tabindex="-1" autocomplete="off" aria-hidden="true">` dans un bloc masqué par une classe CSS. La CSP interdit `style=""`, et le bloc n'est pas masqué par `hidden`, que certains robots ignorent. Sa valeur part dans `honeypot`.
- **Textes et états** : ceux de la maquette `compte-mobile.html`. Avertissement « Aucune récupération possible », compte des essais restants, blocage avec l'heure locale, écran de fin après suppression. Pour la suppression, le bouton rouge n'est actif qu'avec le mot de passe saisi et la case cochée.
- **Liens vers les CGU et la politique de confidentialité** : ces pages sont arrivées au lot 7 (§19). Sous la case des conditions, deux liens « Lire les conditions d’utilisation » et « Lire la politique de confidentialité » s'ouvrent dans un **nouvel onglet** (`#/legal/cgu`, `#/legal/confidentialite`) : le formulaire en cours n'est pas perdu.

### 17.11 Mise à jour depuis la v0.4, sans perte

#### 17.11.1 Base

- `database/schema.sql` passe à `-- schema_version: 2`. Les cinq nouvelles tables sont **ajoutées**, et rien n'est modifié ni supprimé dans `settings`.
- **Mise à jour automatique** : `SchemaMigrator::ensureUpToDate()` (§7.3) voit 1 en base et 2 dans le fichier. Il prend le verrou `dwm_schema`, rejoue tout le fichier (sans effet sur `settings`, création des nouvelles tables), puis écrit `schema_version = 2`. Elle se déclenche au premier appel de `etat` (au chargement de la page) **ou** de n'importe quelle route de compte (garde `DATABASE`, §17.9.2) : une route de compte ne peut donc jamais tourner sur un schéma v1.
- **Aperçu MilForge** : MilForge applique lui-même `schema.sql`, ce qui crée les tables. Le premier appel trouve encore `schema_version = 1`, rejoue le fichier sans effet et écrit 2. C'est le but du format rejouable.
- **Retour à la v0.4** (déconseillé) : le code v0.4 ignore les nouvelles tables, et rien n'est perdu.

#### 17.11.2 Configuration, clé, brouillon

- `config/config.local.php` n'est ni lu autrement ni réécrit. Sa clé `app.key`, présente depuis la v0.1, devient la clé des webhooks. La première exécution de `AppKey::ensure()` écrit `settings.app_key_id` et la copie de secours `storage/app-key.php`.
- **Brouillon local v3** (`dwm.brouillon`) : format, clé et migration v1/v2 **inchangés**. Les nouvelles données locales sont `dwm.ouvert` (référence au message ouvert, §17.10.5) et `dwm.theme`, qui existe déjà. Un brouillon v0.4 en cours est retrouvé tel quel après la mise à jour.
- **Sessions** : l'installeur et les comptes partagent `storage/sessions/`, avec des cookies distincts.

#### 17.11.3 Point ouvert §16-1 : réglé

Les consignes de MilForge garantissent que `storage/` et `public/uploads/` ne sont jamais touchés par une livraison. Elles ne disent rien de `config/config.local.php`. On ne fait donc pas reposer les webhooks sur ce seul fichier :
1. `scripts/construire-archive.sh` exclut déjà `config.local.php` des deux archives : une archive ne peut pas l'écraser (vérifié dans les recettes des lots 1 à 4) ;
2. dès la v0.5, la clé est **recopiée** dans `storage/app-key.php` (§17.6.1). Si une livraison vidait `config/`, `Config::load()` reprendrait la copie et les webhooks resteraient lisibles. Les accès à la base, eux, viennent de l'environnement sur l'aperçu, et sur o2switch `install.php` les redemanderait ;
3. si les deux copies étaient perdues ou remplacées, l'empreinte `app_key_id` le détecte. Le site affiche un message clair (§17.6.4), au lieu de produire des webhooks illisibles ou de créer une nouvelle clé en silence.

Il n'est donc plus nécessaire d'attendre une confirmation de MilForge. Le mode d'emploi v0.5 demande quand même à MilFister de **garder une copie de `config/config.local.php`** avec son export phpMyAdmin avant chaque mise à jour.

#### 17.11.4 Archives v0.5

- **Archive complète** `discord-webhook-messages-v0.5.0.zip` : inchangée dans sa forme (§11).
- **Archive « mise à jour »** `…-v0.5.0-mise-a-jour.zip` : comme pour la v0.4, `public/` (compilé), `src/` (nouveaux dossiers `Auth/`, `Security/`, `Repository/`, `Validation/` compris), `database/schema.sql` (v2), `config/config.example.php`, `vendor/` s'il y a lieu, `VERSION` (`0.5.0`), `composer.json`, `composer.lock` et les `.htaccess`. Elle ne contient **ni** `public/install.php`, **ni** `config/config.local.php`, **ni** `storage/`. `scripts/construire-archive.sh` le vérifie déjà.
- Aucune nouvelle dépendance PHP : sodium, PDO et les fonctions de mot de passe sont dans PHP. Aucune nouvelle dépendance npm n'est nécessaire.
- **Guide de test v0.5** : créer deux comptes sur deux appareils, enregistrer 2 webhooks et 3 messages, envoyer un message enregistré vers un webhook choisi, vérifier qu'un compte ne voit rien de l'autre, provoquer le blocage après 5 échecs (attention à l'IP partagée de l'aperçu, §17.5), exporter, supprimer. Il précise aussi que la v0.4 installée avant la mise à jour garde son brouillon.

### 17.12 CSP et en-têtes

- **CSP de l'application : aucun changement.** `connect-src 'self' https://discord.com` autorise déjà l'API (`'self'`) et l'envoi direct.
  - Le téléchargement de l'export passe par une URL `blob:` sur un `<a download>`, ce qui ne demande aucune directive.
  - Les écrans chargés à la demande sont des fichiers de `assets/` (`script-src 'self'`).
  - Les formulaires ne sont jamais soumis nativement (`form-action 'self'` inchangé).
  - **Aucun** `'unsafe-inline'`, `'unsafe-eval'`, `blob:` dans `script-src` ni domaine supplémentaire.
- **CSP de l'API** : inchangée (`default-src 'none'…`).
- **En-têtes de l'API** : inchangés (`no-store`, `nosniff`, `X-Frame-Options`, CORP `same-origin`…). S'y ajoutent `Pragma: no-cache` et `Cache-Control: no-store, private` sur `webhook-lien`, et `Content-Disposition: attachment` sur `compte-export`.
- **Aucun en-tête CORS** n'est jamais émis : les requêtes d'un autre site restent bloquées (§17.3).
- **Cookie** : posé par PHP seulement (`session_set_cookie_params`). `public/.user.ini` fixe déjà `cookie_httponly` et `cookie_samesite = "Strict"`, ce qui est cohérent.
- `docs/securite.md` §9 (lignes « 5 ») est traité par cette section. L'audit de sécurité du lot mettra ce document à jour.

### 17.13 Décisions de mise en œuvre (serveur des comptes)

*Ajouté lors du développement de la tâche « comptes, sessions, CSRF et limites ». Ce sont des précisions : rien ci-dessus n'est remis en cause.*

- **`Services`** : le constructeur est public (dépôts, horloge, chiffreur, hachage, transaction). `Services::fromPdo()` sert en production et en test MariaDB ; il n'y a pas de `Services::inMemory()` dans `src/`, parce qu'elle aurait dépendu des doubles de `tests/`. Les tests sans base construisent `Services` avec les doubles (`TestEnv::memory()`).
- **Gardes** : deux valeurs s'ajoutent à `Guard` : `DATABASE_SOFT` (route `moi` : base absente = `200 accounts_available: false`, jamais d'erreur) et `OPTIONAL_USER_WRITE` (route `compte-deconnexion` : le jeton `X-CSRF-Token` n'est exigé que si une session existe). `ANONYMOUS_WRITE` ne sert qu'à l'inscription et à la connexion.
- **Ordre des contrôles d'un `POST`** : JSON (`415`), origine (`403`), base (`503`), utilisateur (`401`), jeton (`403`).
- **Message du `429` de connexion** : il ajoute « Réessayez dans N minutes. » (durée relative, calculée par le serveur) à la phrase de l'architecture. `retry_at` reste fourni : l'interface peut remplacer la durée par l'heure locale. Le `429` d'inscription garde son texte tel quel.
- **Réponses d'un mot de passe invalide en forme** : un mot de passe qui n'est pas une chaîne UTF-8 valide donne `422 invalid_password` (« Le mot de passe n'est pas valide. »). À la connexion, un mot de passe qui n'est pas une chaîne donne `400 invalid_json`, et un mot de passe de plus de 1 024 octets est refusé comme faux **sans calcul de hachage** (pas de coût imposé par un corps géant).
- **Changement de mot de passe** : la règle de longueur du nouveau mot de passe est contrôlée avant l'ancien (rien de secret n'est révélé) ; un succès efface les échecs de connexion de l'identifiant.
- **Session finie** : `moi` répond simplement `authenticated: false` (et la session est détruite) ; les routes protégées répondent `401` « Votre session a pris fin. Reconnectez-vous. ».
- **Inscription** : la limite par IP est contrôlée **avant** le champ piège ; une inscription refusée pour un identifiant pris ou invalide n'est pas comptée, seule une inscription réussie ou un champ piège l'est.
- **Dépôts de webhooks et de messages** : seules `count(int $userId)` et `allForExport(int $userId)` existent (quota de `moi`, export). La tâche des routes de webhooks et de messages complète les interfaces, avec `int $userId` toujours en premier paramètre.
- **Clé de chiffrement** : l'export et `webhooks_available` utilisent `Config::appKey()` (valide si base64 de 32 octets). `AppKey` (empreinte `app_key_id`, copie de secours `storage/app-key.php`, état `mismatch`) est faite : voir §17.14.
- **IP en base** : les empreintes d'IP (`BINARY(16)`) sont liées en `PDO::PARAM_LOB` pour éviter toute conversion de jeu de caractères sur des octets bruts.
- **`HEAD`** : traité comme `GET` par `Api::run()`, sans corps (point réglé de `docs/securite.md` §9).
- **Tests** : `tests/run.php` charge `tests/php/Doubles/*.php` et expose `realEnv()`, car chaque test part d'un environnement vide. Les scénarios de `AccountTest.php` tournent en mémoire puis sur MariaDB (`DB_*`), ce qui prouve que doubles et vrais dépôts se comportent pareil. Les attributs du cookie sont vérifiés dans un processus à part (`tests/php/Fixtures/session_probe.php`), car le SAPI CLI ne conserve pas les en-têtes.

### 17.14 Décisions de mise en œuvre (webhooks et messages enregistrés)

*Précisions de la tâche « webhooks chiffrés et messages enregistrés », côté serveur seulement. Rien ci-dessus n'est remis en cause.*

- **Clé** : `App\Security\AppKey` est **faite** (§17.6.1, §17.6.4). `Config::load()` lit `config.local.php`, puis `storage/app-key.php` si la clé est absente ou invalide. `AppKey::ensure(PDO, bool $compareBackup = false)` est appelée par la route `etat` (avec `true`) et par `Context::buildServices()` : elle écrit `settings.app_key_id` (`INSERT IGNORE`) et la copie de secours si elle est absente (0600, jamais écrasée). Seule la route `etat` relit une copie existante et signale au journal, sans la clé, une copie différente ; les requêtes de compte ne relisent pas le fichier. `Services::$keyStatus` vaut `ok`, `missing` ou `mismatch` ; `Services::usableCipher()` lève `503 encryption_key_missing` ou `503 encryption_key_mismatch`. L'API ne génère jamais de clé.
- **Empreinte absente** : sans webhook, la première clé valide devient la référence. S'il existe des webhooks mais pas d'empreinte, la clé n'est figée que si elle sait en ouvrir un ; sinon l'état est `mismatch` et rien n'est écrit.
- **Mismatch** : `webhooks_available` passe à `false` (comme pour `missing`), l'export sort avec `url: null` et `url_unavailable: true`, et `etat` donne `webhook_encryption`.
- **Contenu d'un message** : toute clé hors liste blanche est **refusée** (`422`), jamais retirée en silence, y compris dans les embeds, `author` et `fields`. Les types faux (nombre au lieu d'une chaîne, etc.) sont refusés de même. Rien n'est écrit en base dans ces cas.
- **Doublon de webhook** : détecté par `url_lookup` dans la transaction qui tient le verrou du compte (`lockOwner`), avant le quota ; la contrainte `UNIQUE (user_id, url_lookup)` reste le filet.
- **Copie d'un message** : le nom par défaut est « Nom (copie) ». Si le nom d'origine est trop long, c'est l'**original** qui est raccourci, pour que « (copie) » reste visible, et le tout fait 80 caractères au plus.
- **`message` en `GET`** : l'`id` vient de `?id=`, en chiffres seulement ; sinon `422 invalid_id`.
- **Identifiants JSON** : seuls les entiers positifs sont acceptés (`"12"` ou `1.5` donnent `422 invalid_id`).
- **Tri de la liste des webhooks** : fait par MariaDB (collation `utf8mb4_unicode_ci`) ; le double en mémoire utilise `strcasecmp`, ce qui suffit aux tests.
- **Tests** : `tests/php/WebhookMessageTest.php`. Les scénarios de routes tournent en mémoire puis sur MariaDB (`DB_*`) ; les tests du chiffrement, de `WebhookUrl`, de `Name` et de `MessageContent` n'ont pas besoin de base. Les dépôts PDO de webhooks et de messages n'ont pas pu être exécutés dans l'atelier sans MariaDB : ils le seront dès qu'`DB_*` est défini.

---

## 18. Lot 6 (v0.6) : messages suivis, modification seule

*Ajouté le 12 décembre 2026. Sources : cahier des charges v1.3 (§3 « Messages suivis — modification seule », §4 « Techniques », « Sécurité » et « RGPD », §6 critères 14 et 17 à 21, §7 risques), `docs/securite.md` §9 (lignes « 6 »), `docs/rapports/lot-0-tests-discord.md`, maquettes `suivis-mobile.html`, `suivis-ordinateur.html`, `modification-mobile.html`, `modification-ordinateur.html` et `bibliotheque-mobile.html` (validées par MilFister le 11 décembre 2026), `docs/maquettes/charte.md`, code de la v0.5.0.*

Cette section **fixe** les décisions du lot 6. Elle complète les chapitres 1 à 17 sans les remettre en cause, sauf quand elle le dit (§12 : emplacement des fonctions de lecture et de modification ; §17.1.6 : place réservée, réglée ici). Les règles générales s'appliquent sans être répétées : routes `GET` / `POST` et gardes (§17.8.1, §17.9.2), isolation par `user_id` et `404` pour autrui (§17.8.1), chiffrement des webhooks (§17.6), noms de 1 à 80 caractères (§17.7.2), conventions (§14).

**Principe directeur.** Un message suivi n'est qu'une **référence** : un nom, un webhook enregistré et deux identifiants Discord. Son contenu n'est **jamais** stocké par le site : il est relu depuis Discord à chaque ouverture et juste avant chaque modification. Le navigateur ne connaît, pour un message suivi, que deux opérations Discord : **lire** (`GET`) et **modifier** (`PATCH`). Le serveur ne contacte jamais Discord.

### 18.0 Résumé

| Sujet | Décision |
|---|---|
| Schéma | `-- schema_version: 3` : table `tracked_messages` ajoutée, rien d'autre ne change. `user_id` `ON DELETE CASCADE` ; `webhook_id` clé vers `webhooks`, `ON DELETE SET NULL`. Identifiants Discord en texte (chiffres). Aucun contenu de message. |
| Webhook supprimé du site | Le suivi reste dans la liste, sans webhook : il ne peut plus être modifié (texte de la maquette). Seule action : le retirer. |
| Webhook collé à la main | Il est **ajouté d'office aux webhooks enregistrés** (chiffré, quota de 50), dans la même transaction que le suivi. Un webhook déjà enregistré est réutilisé, sans doublon. |
| Routes | `GET suivis` ; `POST suivi-ajout`, `suivi-renommage`, `suivi-retrait`, `suivi-verification`, `suivi-lien`. Quota de **100** (`Quotas::TRACKED_MESSAGES`). Clé `tracked_messages` dans l'export (`format_version` 1 inchangé). |
| Discord | Lecture `GET` et modification `PATCH` directement depuis le navigateur, par le seul module `frontend/src/discord/suivi.js`, qui n'a **aucune** fonction `POST` ni `DELETE`. Plan B non activé, aucun relais serveur dans ce lot. |
| Corps du `PATCH` | Exactement `{ content, embeds, allowed_mentions: { parse: [] } }`. Jamais `attachments`, `files`, `username`, `avatar_url`, `flags`, `thread_name`, `components`. Les pièces jointes restent en place. |
| Lien de message | `https://discord.com/channels/<serveur>/<salon>/<message>` (variantes `ptb.`, `canary.`, `www.`, `discordapp.com`) ou identifiant seul. 17 à 20 chiffres. Le fil se déduit du lien en comparant le salon au salon du webhook. |
| Éditeur | État **séparé** (`state/modificationSuivi.js`), en mémoire seulement : le brouillon `dwm.brouillon`, `dwm.ouvert` et le message de l'éditeur normal ne sont jamais touchés. Nom et avatar en lecture seule, pièces jointes listées en lecture seule. |
| Interface | Onglet « Suivis » : `#/bibliotheque/suivis` (liste + déclaration) ; modification : `#/suivi/modification`. Ni lien, ni identifiant dans l'adresse. |
| Version | `0.6.0`. Mise à jour depuis la v0.5 sans perte : schéma v3 automatique, clé `app.key` inchangée. |

### 18.1 Schéma v3 (`database/schema.sql`)

#### 18.1.1 Ce qui change dans le fichier

1. La première ligne devient `-- schema_version: 3`.
2. Le bloc ci-dessous est **ajouté à la fin** du fichier, après `signup_attempts`. Rien d'autre n'est modifié : les tables de la v2 restent identiques.

```sql
-- Lot 6 : messages suivis (modification seule). Aucun contenu de message : il reste sur Discord et y est relu à chaque fois.
-- webhook_id passe à NULL si le webhook est supprimé du site : le suivi reste listé mais ne peut plus être modifié.
CREATE TABLE IF NOT EXISTS tracked_messages (
    id                 BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id            BIGINT UNSIGNED NOT NULL,
    webhook_id         BIGINT UNSIGNED NULL,
    name               VARCHAR(80)     NOT NULL,
    discord_message_id VARCHAR(20)     CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    discord_thread_id  VARCHAR(20)     CHARACTER SET ascii COLLATE ascii_bin NULL,
    last_checked_at    DATETIME        NULL,
    created_at         DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY tracked_messages_user_message (user_id, discord_message_id),
    KEY tracked_messages_webhook (webhook_id),
    CONSTRAINT tracked_messages_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT tracked_messages_webhook_fk FOREIGN KEY (webhook_id) REFERENCES webhooks (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX IF NOT EXISTS tracked_messages_user_name ON tracked_messages (user_id, name);
```

Le fichier reste au format du §7.1 : seulement `CREATE TABLE IF NOT EXISTS` et `CREATE INDEX IF NOT EXISTS`, une instruction par `;` en fin de ligne, commentaires sur des lignes entières, ni `DROP`, ni donnée. Rejoué deux fois de suite, il ne fait rien la seconde fois. Aucun `ALTER TABLE` n'est nécessaire : la v3 n'ajoute qu'une table.

#### 18.1.2 Colonnes

| Colonne | Règle |
|---|---|
| `user_id` | Propriétaire. `ON DELETE CASCADE` : la suppression du compte (`DELETE FROM users`, §17.8.3) efface les suivis **sans une ligne de code en plus**. L'index de la clé unique (`user_id` en tête) sert aussi à la clé étrangère. |
| `webhook_id` | Webhook enregistré qui a posté le message (§18.1.3). `NULL` = webhook supprimé du site. |
| `name` | 1 à 80 caractères, `App\Validation\Name::clean` (§17.7.2). Doublons de nom permis. |
| `discord_message_id` | Identifiant du message, **texte** de 17 à 20 chiffres (`^[0-9]{17,20}$`). Pas de `BIGINT` : un identifiant de 20 chiffres peut dépasser 2⁶⁴ − 1, et JavaScript perd la précision au-delà de 2⁵³. L'identifiant circule donc **toujours en chaîne**, en JSON comme en base, comme dans l'API Discord. |
| `discord_thread_id` | Identifiant du fil ou du post de forum, même règle, ou `NULL` (message hors fil). Il peut être égal à `discord_message_id` : c'est le cas du premier message d'un post de forum. |
| `last_checked_at` | « Dernière vérification » de la maquette : date UTC de la dernière lecture réussie du message depuis Discord, écrite par la route `suivi-verification` (§18.3). `NULL` = jamais vérifié (déclaration sans vérification, §18.6.4). |
| `created_at`, `updated_at` | UTC, écrites par le code (`UTC_TIMESTAMP()` ou l'horloge injectée), comme au §17.1.1. `updated_at` ne change qu'au renommage, **pas** à la vérification. Pas d'`ON UPDATE CURRENT_TIMESTAMP`. |
| Clé unique `(user_id, discord_message_id)` | Un même message ne peut être suivi qu'une fois par compte (`409 tracked_exists`). Les identifiants de message Discord sont uniques sur toute la plateforme : le fil n'entre pas dans la clé. |

**Aucun contenu de message** : ni texte, ni embed, ni nom affiché, ni avatar, ni pièce jointe, ni copie « de secours ». C'est l'exigence de minimisation du cahier (§4 RGPD) : on garde le nom, le webhook associé et les identifiants Discord du message et du fil, rien d'autre. Le serveur ne stocke pas non plus le salon ni le serveur Discord, qui ne servent qu'à la déclaration (§18.5).

#### 18.1.3 Lien avec le webhook : clé étrangère, `ON DELETE SET NULL`

**Décision** : `webhook_id` est une clé vers `webhooks (id)`, avec `ON DELETE SET NULL`. On ne garde **pas** de lien chiffré propre au suivi.

Pourquoi :
- un seul endroit contient des liens de webhook (`webhooks`), chiffrés une seule fois, avec un seul chemin de lecture (`WebhookCipher`), déjà audité au lot 5. Un second lien chiffré doublerait la surface (export, clé perdue, rotation) sans rien apporter ;
- la maquette `bibliotheque-mobile.html` annonce, à la suppression d'un webhook : « 1 message suivi (« Règlement ») ne pourra plus être modifié. » : c'est exactement `SET NULL`. Avec `CASCADE`, le suivi disparaîtrait ; avec un lien propre, il resterait modifiable, contrairement à ce que dit la maquette ;
- le webhook collé à la main est enregistré d'office (§18.2) : tout suivi a donc un `webhook_id` à sa création.

**Suivi sans webhook** (`webhook_id` `NULL`) :
- il reste dans `GET suivis`, avec `"webhook": null` ;
- l'interface affiche dans sa carte : « ✖ Webhook supprimé. Le webhook de ce message suivi a été supprimé de vos webhooks : il ne peut plus être modifié. Vous pouvez le retirer de la liste, puis le suivre de nouveau avec un webhook enregistré. », et « ✎ Modifier » est grisé (`aria-disabled`, décrit par cette note) ;
- `suivi-lien` répond `409 tracked_webhook_missing` (§18.3.3) ;
- renommer et retirer restent possibles. Il n'y a **pas** de « rattacher à un autre webhook » en v0.6 : retirer puis suivre de nouveau prend une minute et repasse par la vérification Discord, ce qui est plus sûr.

**Propriétaire du webhook.** MariaDB ne peut pas garantir que `webhook_id` appartient au même compte que `user_id` (une clé composite empêcherait `SET NULL`, `user_id` étant `NOT NULL`). C'est donc le code qui le garantit : `suivi-ajout` ne lit le webhook que par `WebhookRepository::find($userId, $id)` (`404` sinon), et **toute** lecture d'un suivi qui touche le webhook fait la jointure avec `w.user_id = t.user_id` (§18.3.4). Un test le vérifie (§18.9.2).

**Suppression du compte** : la cascade depuis `users` efface `webhooks` et `tracked_messages` dans la même instruction ; le `SET NULL` déclenché par l'effacement des webhooks porte sur des lignes effacées elles aussi. Le test MariaDB de suppression du compte (§17.9.3) est étendu à `tracked_messages`.

#### 18.1.4 Migration v2 → v3

- `SchemaMigrator::ensureUpToDate()` (§7.3, §17.11.1) voit 2 en base et 3 dans le fichier : verrou `dwm_schema`, rejeu complet (sans effet sur les tables v2, création de `tracked_messages`), écriture de `schema_version = 3`. Aucun code de migration particulier : **seule la première ligne du fichier et le bloc ajouté changent**.
- Déclenchement inchangé : premier appel de `etat`, ou de toute route du garde `DATABASE`. Une route de suivi ne peut donc jamais tourner sur un schéma v2.
- Une base v1 (v0.1 à v0.4 jamais mise à jour en v0.5) passe directement en v3 par le même rejeu.
- Aperçu MilForge : MilForge applique `schema.sql` (la table est créée), puis le premier appel écrit 3.
- Retour à la v0.5 (déconseillé) : le code v0.5 ignore `tracked_messages`, rien n'est perdu ; la clé étrangère `SET NULL` reste valable si la v0.5 supprime un webhook.

### 18.2 Webhook collé à la main à la déclaration

**Décision : un webhook collé à la main pour déclarer un message suivi est ajouté d'office aux webhooks enregistrés.** La maquette le dit sous le champ : « Il est chiffré avant d’être gardé : seuls les quatre derniers caractères (« …a1b2 ») s’affichent ensuite. »

Règles, appliquées par `suivi-ajout` dans **une seule transaction** qui tient le verrou du compte (`WebhookRepository::lockOwner`, §17.7.1) :
1. lien validé et normalisé par `App\Security\WebhookUrl::parse` (§17.6.5) ; sinon `422 invalid_webhook_url` ;
2. clé de chiffrement utilisable (`Services::usableCipher()`), sinon `503 encryption_key_missing` ou `encryption_key_mismatch`. Le texte du lot 5 dit « Vous pouvez toujours coller un lien à la main » : c'est vrai pour l'envoi, pas pour un suivi, qui exige un webhook enregistré. L'interface remplace donc cette phrase, pour la déclaration, par « Les messages suivis sont indisponibles tant que la clé n'est pas restaurée. » ;
3. si un webhook du compte a déjà la même empreinte (`url_lookup`), **il est réutilisé** : pas de doublon, pas de place prise dans le quota, son nom ne change pas ;
4. sinon, quota des webhooks : s'il y en a déjà 50, `409 quota_exceeded` avec le texte « Vous avez atteint 50 webhooks enregistrés : le webhook collé ne peut pas être gardé, donc ce message ne peut pas être suivi. Supprimez un webhook, ou choisissez un webhook déjà enregistré. », et **rien** n'est écrit (ni webhook, ni suivi) ;
5. sinon, le webhook est créé avec le nom envoyé dans `webhook_name` (le nom Discord du webhook, lu par le navigateur, §18.6.1), nettoyé par `Name::clean` ; si ce nom est absent ou invalide, « Webhook …a1b2 » (avec `url_hint`) ;
6. puis le suivi est créé avec ce `webhook_id`. Si une étape du suivi échoue (`tracked_exists`, quota de 100), toute la transaction est annulée : **aucun webhook orphelin**.

La réponse dit ce qui s'est passé (`webhook_created`), et l'interface l'annonce : « Le webhook « Forge Bot » a été ajouté à vos webhooks enregistrés. » ou, s'il existait déjà, « Ce webhook était déjà dans vos webhooks, sous le nom « Annonces ». ».

### 18.3 Routes de l'API

#### 18.3.1 Règles

- Les règles du §17.8.1 s'appliquent toutes : adresse `api/index.php?route=<nom>`, `GET` pour lire, `POST` JSON pour toute écriture (ni `PUT`, ni `PATCH`, ni `DELETE` vers notre API), `id` interne en **nombre** JSON (`422 invalid_id` sinon), dates ISO 8601 UTC, erreurs au format du §6.3.
- Gardes : **B** = base disponible, **O** = origine, **U** = utilisateur connecté, **J** = jeton `X-CSRF-Token`. Toutes les routes de ce lot sont `Guard::USER` : en `GET`, B U ; en `POST`, B O U J. Ordre des contrôles d'un `POST` : JSON (`415`), origine (`403`), base (`503`), utilisateur (`401`), jeton (`403`) (§17.13).
- **Identifiants Discord** (`message_id`, `thread_id`) : **chaînes** de 17 à 20 chiffres, contrôlées par `App\Validation\DiscordId::clean(mixed): ?string` (`is_string` et `^[0-9]{17,20}$`, aucun `trim`, aucun nombre JSON accepté). C'est la règle existante côté navigateur (`validerIdentifiant`, `LIMITES.identifiantMin` et `identifiantMax`). `thread_id` absent, `null` ou `""` = pas de fil. Sinon : `422 invalid_discord_id` avec `field`.
- **Propriétaire** : toute requête sur `tracked_messages` porte `AND user_id = ?`. Un suivi d'un autre compte et un suivi absent donnent la même réponse `404 not_found` : « Ce message suivi n'existe pas ou plus dans votre liste. ». Même règle pour un `webhook_id` d'autrui envoyé à `suivi-ajout` : `404 not_found` « Ce webhook n'existe pas ou plus. ».
- Piège du nombre de lignes (§17.8.1) : renommage et vérification font `SELECT … FOR UPDATE` puis `UPDATE` dans une transaction ; le retrait peut se fier à `rowCount()`.
- Le lien d'un webhook ne sort que par `suivi-lien` (et, comme avant, `webhook-lien` et `compte-export`). Aucune autre réponse de ce lot ne le contient.

#### 18.3.2 Forme d'un suivi dans les réponses

```json
{
  "id": 7,
  "name": "Règlement",
  "webhook": { "id": 3, "name": "Annonces", "hint": "a1b2" },
  "message_id": "1203947561820334821",
  "thread_id": null,
  "last_checked_at": "2026-12-12T08:12:00Z",
  "created_at": "2026-12-10T17:20:00Z",
  "updated_at": "2026-12-10T17:20:00Z"
}
```

`webhook` vaut `null` si le webhook a été supprimé du site. `last_checked_at` peut valoir `null`. Ni lien, ni contenu.

#### 18.3.3 Table des routes

| Route | Méthode, gardes | Corps / paramètres | Réponse (`data`) | Erreurs propres |
|---|---|---|---|---|
| `suivis` | `GET` · B U | — | `{ "suivis": [ suivi… ], "quota": { "used", "max": 100 } }`, triés par nom (collation `utf8mb4_unicode_ci`), puis `id` | — |
| `suivi-ajout` | `POST` · B O U J | `{ "name", "message_id", "thread_id"?, "verified": true \| false }` **et** soit `"webhook_id": 3`, soit `"webhook_url": "https://discord.com/api/webhooks/…", "webhook_name"?` | `201 { "suivi", "quota", "webhook": { "id", "name", "hint" }, "webhook_created": true \| false, "webhooks_quota": { "used", "max": 50 } }`. `last_checked_at` = maintenant si `verified` est vrai, `null` sinon. | `422 invalid_name` · `422 invalid_discord_id` (`field` : `message_id` ou `thread_id`) · `422 invalid_webhook_choice` · `422 invalid_webhook_url` · `404 not_found` (webhook) · `409 tracked_exists` (+ `existing: { id, name }`) · `409 quota_exceeded` (suivis, ou webhooks pour un lien collé, §18.2) · `503 encryption_key_missing` / `encryption_key_mismatch` (lien collé seulement) |
| `suivi-renommage` | `POST` · B O U J | `{ "id", "name" }` | `200 { "suivi" }`. `updated_at` est mis à jour. | `422 invalid_id`, `invalid_name` · `404 not_found` |
| `suivi-retrait` | `POST` · B O U J | `{ "id" }` | `200 { "removed": true, "quota" }`. Seule la ligne de `tracked_messages` est effacée ; le webhook et le message Discord ne sont pas touchés. | `422 invalid_id` · `404 not_found` |
| `suivi-verification` | `POST` · B O U J | `{ "id" }` | `200 { "suivi" }` avec `last_checked_at` = maintenant (horloge du serveur ; le client n'envoie jamais de date). `updated_at` ne change pas. | `422 invalid_id` · `404 not_found` |
| `suivi-lien` | `POST` · B O U J | `{ "id" }` | `200 { "url", "message_id", "thread_id" }`, avec `Cache-Control: no-store, private` et `Pragma: no-cache`, comme `webhook-lien` (§17.6.6) | `422 invalid_id` · `404 not_found` · `409 tracked_webhook_missing` · `503 encryption_key_missing` / `encryption_key_mismatch` · `500 webhook_unreadable` |

Textes des nouvelles erreurs (catalogue de `App\Http\ApiError`) :

| Code interne | Statut, code public | Message |
|---|---|---|
| `tracked_not_found` | `404 not_found` | « Ce message suivi n'existe pas ou plus dans votre liste. » |
| `tracked_exists` | `409 tracked_exists` | « Ce message est déjà suivi sous le nom « Règlement ». » (nom réel, comme `webhook_exists`) |
| `invalid_discord_id` | `422 invalid_discord_id` | « L'identifiant Discord doit contenir uniquement des chiffres, de 17 à 20. » |
| `invalid_webhook_choice` | `422 invalid_webhook_choice` | « Choisissez un webhook enregistré, ou collez le lien d'un webhook. » (aucun des deux, ou les deux à la fois) |
| `tracked_webhook_missing` | `409 tracked_webhook_missing` | « Le webhook de ce message suivi a été supprimé de vos webhooks : ce message ne peut plus être modifié. Retirez-le de la liste, puis suivez-le de nouveau avec un webhook enregistré. » |
| `quota_exceeded` (suivis) | `409 quota_exceeded` | « Vous suivez déjà 100 messages. Retirez-en un de la liste pour en suivre un nouveau : rien ne sera supprimé sur Discord. » |

**Ordre dans `suivi-ajout`** : corps (nom, identifiants, choix du webhook : `422`), puis clé de chiffrement si un lien est collé (`503`), puis transaction : verrou du compte ; `tracked_exists` ; quota de 100 ; webhook (`find($userId, $id)` → `404`, ou empreinte / quota de 50 / création, §18.2) ; insertion du suivi. `sodium_memzero` sur le lien en clair dès qu'il est chiffré.

#### 18.3.4 Routes existantes modifiées

| Route | Changement |
|---|---|
| `moi` | `quotas` gagne `"tracked_messages": { "used", "max": 100 }`. |
| `webhook-suppression` | Avant l'effacement, compte les suivis rattachés ; la réponse devient `{ "deleted": true, "quota", "detached_tracked": 1 }`. La cascade `SET NULL` fait le reste. |
| `compte-export` | Clé `tracked_messages` ajoutée (§18.3.5). |
| `compte-suppression` | Aucun changement de code : la cascade efface les suivis. |

Requête de liste (modèle, dans `PdoTrackedMessageRepository`) :

```sql
SELECT t.id, t.name, t.discord_message_id, t.discord_thread_id, t.last_checked_at, t.created_at, t.updated_at,
       w.id AS webhook_id, w.name AS webhook_name, w.url_hint
FROM tracked_messages t
LEFT JOIN webhooks w ON w.id = t.webhook_id AND w.user_id = t.user_id
WHERE t.user_id = :u
ORDER BY t.name, t.id
```

`suivi-lien` (`revealRow`) utilise la même jointure (`LEFT JOIN webhooks w ON w.id = t.webhook_id AND w.user_id = t.user_id`, plus `AND t.id = :i`) et lit `w.url_ciphertext`, `w.url_nonce`. Le `LEFT JOIN` est indispensable : un `INNER JOIN` ne renverrait rien pour un suivi dont le webhook a été supprimé, qu'on ne pourrait plus distinguer d'un suivi absent. Ainsi :

- aucune ligne (suivi inexistant ou d'un autre compte) → `404 not_found` ;
- une ligne dont `url_ciphertext` et `url_nonce` sont `NULL` (webhook supprimé, `webhook_id` remis à `NULL` par la cascade) → `409 tracked_webhook_missing`, renvoyé avant tout accès à la clé de chiffrement ;
- sinon, le lien est déchiffré.

#### 18.3.5 Export

L'export (§17.8.4) gagne une clé, **après** `messages`. `format_version` reste `1` : c'est un ajout, qu'un lecteur de la v0.5 ignore.

```json
"tracked_messages": [
  {
    "name": "Règlement",
    "webhook_name": "Annonces",
    "message_id": "1203947561820334821",
    "thread_id": null,
    "last_checked_at": "2026-12-12T08:12:00Z",
    "created_at": "…",
    "updated_at": "…"
  }
]
```

- `webhook_name` est `null` si le webhook a été supprimé. Le lien n'est pas répété : il figure déjà, en entier, dans `webhooks`.
- Aucun contenu de message : il n'est pas chez nous.
- La phrase `notice` ne change pas.

#### 18.3.6 Quota

`App\Quotas::TRACKED_MESSAGES = 100`, à côté des constantes existantes. Le contrôle suit la méthode du §17.7.1 (verrou de la ligne `users`, `COUNT(*)`, insertion, dans la même transaction). L'interface lit le maximum dans `quota.max` et ne le recopie pas.

### 18.4 Organisation du code PHP

```
src/
├── Quotas.php                              + TRACKED_MESSAGES = 100
├── Services.php                            + public readonly TrackedMessageRepository $trackedMessages
├── Repository/
│   ├── TrackedMessageRepository.php        Interface (int $userId toujours en premier)
│   └── Pdo/PdoTrackedMessageRepository.php Implémentation MariaDB, requêtes préparées
├── Validation/
│   └── DiscordId.php                       clean(mixed): ?string, ^[0-9]{17,20}$
└── Http/
    ├── Api.php                             + 6 routes (§18.3.3), toutes Guard::USER
    ├── ApiError.php                        + codes du §18.3.3
    ├── TrackedMessageController.php        list, add, rename, remove, markChecked, reveal
    ├── WebhookController.php               delete : + detached_tracked
    ├── AccountController.php               me : + quota tracked_messages
    └── ExportController.php                + tracked_messages
```

`TrackedMessageRepository` : `count(int $userId)`, `list(int $userId)`, `find(int $userId, int $id)`, `findByMessageId(int $userId, string $messageId)`, `create(int $userId, ?int $webhookId, string $name, string $messageId, ?string $threadId, ?\DateTimeImmutable $checkedAt, \DateTimeImmutable $now): int`, `rename(int $userId, int $id, string $name, \DateTimeImmutable $now): bool`, `markChecked(int $userId, int $id, \DateTimeImmutable $now): bool`, `remove(int $userId, int $id): bool`, `countByWebhook(int $userId, int $webhookId): int`, `revealRow(int $userId, int $id): ?array` (jointure, chiffré et nonce), `allForExport(int $userId): array`. **Aucune méthode « par id seul »** (§14). Aucune méthode ne s'appelle `send`, `post`, `execute`, `delete…Discord` ou approchant : le serveur ne parle pas à Discord.

`TrackedMessageController::reveal()` journalise seulement l'identifiant numérique en cas de webhook illisible (`error_log('Webhook illisible : suivi ' . $id)`), comme `WebhookController::reveal()`.

### 18.5 Analyse du lien de message et de l'identifiant

Module **pur** `frontend/src/discord/lienMessage.js` (aucun réseau, aucun DOM, aucun stockage), testé seul.

#### 18.5.1 `analyserLienMessage(saisie)`

1. Saisie convertie en chaîne, **tous** les blancs retirés (`/\s+/g`), puis un `<` initial et un `>` final retirés (lien copié depuis un message où il était entre chevrons).
2. Vide → `{ ok: false, raison: 'vide' }`.
3. **Identifiant seul** : `^[0-9]{17,20}$` → `{ ok: true, type: 'identifiant', messageId }`.
4. **Lien** (insensible à la casse) :
   ```
   ^(?:https?:\/\/)?(?:(?:www|ptb|canary)\.)?discord(?:app)?\.com\/channels\/(@me|[0-9]{17,20})\/([0-9]{17,20})\/([0-9]{17,20})\/?(?:[?#].*)?$
   ```
   Hôtes acceptés : `discord.com`, `www.discord.com`, `ptb.discord.com`, `canary.discord.com`, `discordapp.com` et les mêmes préfixes devant `discordapp.com`. Le schéma est facultatif ; `http://` est accepté (on n'ouvre jamais ce lien, on n'en lit que les chiffres). Une barre finale, une requête ou une ancre sont ignorées.
   → `{ ok: true, type: 'lien', serveurId, salonId, messageId }`.
5. Serveur `@me` (message privé) → `{ ok: false, raison: 'prive' }` : un webhook ne publie que dans un salon de serveur.
6. Tout le reste → `{ ok: false, raison: 'format' }`, en particulier un lien de salon (deux séries de chiffres), un identifiant de 16 ou 21 chiffres, un lien d'un autre domaine.

Le fil n'est **pas** décidé ici : dans un lien de message d'un fil ou d'un post de forum, Discord met **l'identifiant du fil à la place du salon** (`/channels/<serveur>/<fil>/<message>`), et rien dans le lien ne distingue un fil d'un salon. On le décide à la vérification, avec le salon du webhook (§18.5.2).

L'aperçu immédiat sous le champ (maquette) n'affiche que la fin des identifiants : « ✔ Lien reconnu. Message …6615 », « Identifiant reconnu : …6615. Pas de fil indiqué. ». Fonction `finIdentifiant(id)` = `'…' + id.slice(-4)`.

#### 18.5.2 Identifiant du fil : déduit, ou demandé

`deduireFil(analyse, webhook, filSaisi)` (pure, même module) renvoie `{ threadId, source }` :

| Saisie | Règle | Résultat |
|---|---|---|
| Lien, `salonId` = `channel_id` du webhook | Message dans le salon du webhook | `threadId = null`, `source: 'aucun'` |
| Lien, `salonId` ≠ `channel_id` du webhook | Le « salon » du lien est un fil ou un post de forum (ou un autre salon, que Discord refusera, §18.6.2) | `threadId = salonId`, `source: 'lien'` |
| Identifiant seul, champ « Identifiant du fil (facultatif) » vide | Message hors fil | `threadId = null` |
| Identifiant seul, champ rempli | `validerFil` (`options.js`, 17 à 20 chiffres) ; erreur affichée sous le champ sinon | `threadId = filSaisi`, `source: 'saisie'` |

- Le `channel_id` (et le `guild_id`) du webhook vient de la lecture du webhook (`lireWebhookSuivi`, §18.6.1), jamais d'une supposition.
- Le champ « Identifiant du fil (facultatif) » n'est affiché que pour un **identifiant seul** (maquette « État possible : identifiant seul, sans fil »). Avec un lien, il est masqué : la maquette dit « Avec un lien, ce champ se remplit tout seul ».
- Quand il faut **le demander** : seulement avec un identifiant seul, et l'interface le rappelle si Discord répond « introuvable » sans fil (texte `introuvable` du §18.6.3 : « … ou il se trouve dans un fil. Dans ce cas, collez le lien complet. »).
- Affichage : « dans un fil » si `threadId !== messageId`, « post de forum » si `threadId === messageId` (premier message d'un post de forum, qui porte l'identifiant du post). Cette règle ne demande aucune donnée en plus ; un message qui n'est pas le premier d'un post de forum s'affiche « dans un fil », ce qui reste juste.

Textes des erreurs d'analyse (sous le champ, `role="alert"`) :
- `vide` : « Collez le lien du message, ou son identifiant. »
- `format` : « **Ce lien n’est pas reconnu.** Un lien de message Discord contient trois séries de chiffres. Copiez-le avec « Copier le lien du message », ou collez seulement l’identifiant du message. » (maquette)
- `prive` : « **Ce lien mène à un message privé.** Un webhook ne publie que dans les salons d’un serveur : copiez le lien d’un message de salon. »

### 18.6 Lecture et modification depuis le navigateur

#### 18.6.1 Le module `frontend/src/discord/suivi.js`

Comme l'envoi (§5.7, §12), la lecture et la modification partent **directement du navigateur vers discord.com**. Le lot 0 a vérifié que Discord accepte le préliminaire CORS et la requête réelle pour `GET` et `PATCH`, avec et sans `thread_id` (`docs/rapports/lot-0-tests-discord.md`) ; la réponse `200` avec un vrai webhook reste **à confirmer par MilFister** sur son serveur de test (guide de test v0.6, §18.10.3).

`suivi.js` est le **seul** fichier qui parle à Discord pour un message suivi. Il exporte exactement :

| Fonction | Requête | Rôle |
|---|---|---|
| `lireWebhookSuivi(lien, { signal, fetch })` | `GET https://discord.com/api/v10/webhooks/{id}/{jeton}` | Nom, avatar, `channel_id`, `guild_id` du webhook. → `{ ok: true, id, nom, avatar, salonId, serveurId }` ou `{ ok: false, erreur }` |
| `lireMessageSuivi(lien, { messageId, threadId }, { signal, fetch })` | `GET https://discord.com/api/v10/webhooks/{id}/{jeton}/messages/{messageId}[?thread_id={threadId}]` | Message tel qu'il est sur Discord. → `{ ok: true, message }` ou `{ ok: false, erreur, … }` |
| `modifierMessageSuivi(lien, { messageId, threadId }, corps, { signal, fetch })` | `PATCH` même adresse, `Content-Type: application/json`, corps de `etatVersCorpsPatch` (§18.7.2) | Remplace texte et embeds à la même place. → `{ ok: true, message }` ou `{ ok: false, erreur, … }` |
| `messageSuivi(res, contexte)` | — | Texte d'interface d'un résultat (§18.6.3) |
| `ADRESSE_API` | — | `'https://discord.com/api/v10'` |

Règles du module :
- **Aucune fonction `POST` ni `DELETE`.** Les seules méthodes écrites dans le fichier sont `'GET'` et `'PATCH'`. Pas de `?wait=`, pas de `thread_name`, pas de `multipart`. Le fichier **n'importe pas** `transport.js` ni `state/envoi.js`, et ne réexporte rien qui envoie (test au §18.9.3).
- L'adresse est construite depuis `analyserLien(lien)` (`webhook.js`) : identifiant et jeton seulement, hôte **toujours** `discord.com` (la CSP n'autorise que lui, `docs/securite.md` §2), version `v10` explicite (champ `webhook_id` du message, `thread_id` sur la lecture et la modification). `messageId` et `threadId` sont revalidés (`^[0-9]{17,20}$`) avant de construire l'adresse, avec `URLSearchParams` pour `thread_id`.
- Options `fetch` : `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, `mode: 'cors'`, `cache: 'no-store'`, comme l'envoi.
- Le jeton n'apparaît dans aucun message d'erreur ni dans la console ; un détail renvoyé par Discord est expurgé du jeton (`premierMessageDiscord(corps, jeton)`).
- Les aides communes de `transport.js` dont `suivi.js` a besoin (`OPTIONS`, `lireJson`, `attenteDemandee`, `premierMessageDiscord`, `lieuErreurDiscord`) sont **déplacées** dans un nouveau module pur `frontend/src/discord/reponsesDiscord.js`. `transport.js` les importe de là et les **réexporte** sous les mêmes noms : les tests et composants existants ne changent pas.
- §12 est précisé : en cas de plan B, la bascule de la lecture et de la modification se fera dans `suivi.js` (et non dans `transport.js`, qui reste le module de l'envoi). La constante `DISCORD_TRANSPORT` n'est pas créée dans ce lot.

#### 18.6.2 Vérification à la déclaration

Déroulé (état `state/declarationSuivi.js`, §18.8.2), au bouton « Vérifier le message » :

1. **Lien du webhook** : webhook enregistré choisi → `POST webhook-lien` (§17.6.6) ; lien collé → `analyserLien` (sinon `MESSAGE_LIEN_INVALIDE`). Le lien reste dans une variable du module, jamais dans un champ affiché ni dans le stockage.
2. **`lireWebhookSuivi`**. Échec `supprime` (401, ou 404 / code 10015) → erreur `webhookSupprime`.
3. **Contrôles locaux** :
   - lien avec `serveurId` ≠ `guild_id` du webhook → erreur `autreServeur`, **sans** appeler Discord une deuxième fois ;
   - fil déduit (§18.5.2).
4. **`lireMessageSuivi`**, puis classement :

| Réponse de Discord | Erreur retenue |
|---|---|
| `200` et `message.webhook_id` === identifiant du webhook | **Trouvé** : aperçu « C’est bien celui-ci ? » |
| `200` et `message.webhook_id` absent ou différent | `autreAuteur` (garde-fou : Discord ne devrait pas renvoyer le message d'un autre auteur, mais on ne s'y fie pas) |
| `200` et `message.flags & 32768` (composants « v2 ») | `nonModifiable` |
| `401`, ou `404` avec code `10015` (Unknown Webhook) | `webhookSupprime` |
| `404` avec code `10008` (Unknown Message), sans fil, saisie « identifiant seul » | `introuvable` |
| `404` avec code `10008`, avec un lien ou avec un fil | `introuvablePourCeWebhook` : Discord ne montre à un webhook que ses propres messages ; un message d'une personne, d'un bot ou d'un autre webhook donne cette même réponse, qu'on ne peut pas distinguer d'un message supprimé |
| `404` avec code `10003` (Unknown Channel), `403` avec code `50001` (Missing Access), ou `400` sur `thread_id`, quand un fil est demandé | `fil` |
| `429` | `limite` (+ `attente`) |
| Erreur réseau, CORS ou réponse illisible | `reseau` |
| Autre | `autre` (+ statut) |

Le critère 19 (« un message posté par une personne ou par un autre webhook est refusé à la déclaration, avec une explication en français ») est donc tenu dans tous les cas : soit Discord renvoie le message et `webhook_id` diffère (`autreAuteur`), soit il répond `10008` et le texte `introuvablePourCeWebhook` donne les deux explications. La réponse exacte de Discord pour un message d'un autre auteur est à noter pendant le test avec un vrai webhook (§18.10.3) ; les deux cas sont déjà couverts.

5. **Trouvé** : bandeau « ✔ Message trouvé dans le fil …2216, posté par le webhook « Annonces ». » (sans « dans le fil … » hors fil ; « dans le post de forum … » si `threadId === messageId`), aperçu du message converti (§18.7.1) dans `ApercuDiscord` avec la mention « Aperçu indicatif », puis « Non, changer » (retour au formulaire, rien n'est écrit) et « Oui, le suivre » (`POST suivi-ajout`, `verified: true`). Phrase sous les boutons : « « Oui, le suivre » ajoute « Liste des rôles » à votre liste. Le message n’est pas modifié sur Discord. »
6. Après `suivi-ajout` réussi (ou abandon), le lien du webhook en mémoire est **effacé**.

#### 18.6.3 Textes des erreurs

Affichés dans une note `.note.er` (`role="alert"`), la première phrase en gras. `messageSuivi(res, { phase: 'declaration' | 'ouverture' | 'modification', nom })` les produit ; ce sont des textes fixes (aucune donnée de Discord sauf le détail expurgé d'un `400`).

| Clé | Phase | Texte exact |
|---|---|---|
| `autreAuteur` | déclaration | « **Ce message n’a pas été envoyé par ce webhook.** Discord ne permet de modifier que les messages postés par le webhook lui-même. Choisissez celui qui l’a posté, ou vérifiez le lien. » (maquette) |
| `autreServeur` | déclaration | « **Ce message n’a pas été envoyé par ce webhook.** Le lien mène à un autre serveur Discord que celui de ce webhook. Choisissez le webhook qui a posté le message, ou vérifiez le lien. » |
| `introuvable` | déclaration | « **Message introuvable ou supprimé.** Vérifiez le lien : le message a peut-être été supprimé dans Discord, ou il se trouve dans un fil. Dans ce cas, collez le lien complet. » (maquette) |
| `introuvablePourCeWebhook` | déclaration | « **Message introuvable pour ce webhook.** Il a peut-être été supprimé dans Discord, ou il n’a pas été posté par ce webhook : Discord ne laisse un webhook lire et modifier que ses propres messages. Choisissez le webhook qui l’a posté, ou vérifiez le lien. » |
| `fil` | déclaration, ouverture, modification | « **Fil introuvable.** Discord ne trouve pas ce fil ou ce post de forum, ou il n’est pas dans le salon de ce webhook. Vérifiez le lien du message, ou choisissez le webhook du bon salon. » |
| `webhookSupprime` | déclaration | « **Ce webhook n’existe plus.** Il a peut-être été supprimé dans Discord. Vérifiez le lien du webhook, ou choisissez-en un autre. » |
| `webhookSupprime` | ouverture, modification | « **Ce webhook n’existe plus sur Discord.** Le message « Règlement » ne peut plus être modifié. Vous pouvez le retirer de la liste : rien n’est supprimé sur Discord. » |
| `introuvable` / `introuvablePourCeWebhook` | ouverture | « **Message introuvable ou supprimé.** Le message « Règlement » n’existe plus sur Discord : on ne peut pas le modifier. Vous pouvez le retirer de la liste des messages suivis. Rien n’est supprimé sur Discord. » (maquette) |
| `introuvable` / `introuvablePourCeWebhook` / `autreAuteur` | modification | « **Modification impossible.** Ce message n’existe plus ou n’a pas été posté par ce webhook. Vos changements restent dans cet écran : copiez-les avant de quitter. » (maquette) |
| `nonModifiable` | toutes | « **Ce message ne peut pas être modifié ici.** Il utilise une mise en page Discord récente (composants) que l’éditeur ne sait pas reproduire. » |
| `refuse` (`400`) | modification | « **Modification refusée par Discord.** Vérifiez le texte et les embeds, puis réessayez. » + « Le problème se trouve dans l’embed 1, le titre. » (`lieuErreurDiscord`) + « Détail donné par Discord : … » |
| `filArchive` (code `50083`) | modification | « **Ce fil est archivé.** Discord n’y accepte plus de modification. Rouvrez le fil dans Discord, puis réessayez. Vos changements sont gardés dans cet écran. » |
| `limite` (`429`) | toutes | « **Discord demande de patienter.** Réessayez dans 5 secondes. » (`secondes()` de `webhook.js`) |
| `reseau` | déclaration | « **Discord ne répond pas.** Vérifiez votre connexion, puis réessayez. » |
| `reseau` | ouverture | Écran de repli (§18.6.4) |
| `reseau` | modification | « **Discord ne répond pas.** La modification n’a pas été faite et le message est resté tel quel. Vos changements sont gardés dans cet écran : réessayez dans un instant. » (maquette) + bouton « ↻ Réessayer » |
| `autre` | toutes | « **Discord a répondu par une erreur.** Code 500. Réessayez dans un instant. » |

Une erreur `introuvable…`, `webhookSupprime` ou `fil` reçue à l'**ouverture** est aussi gardée en mémoire pour la carte du suivi dans la liste (maquette : « ✖ Message introuvable ou supprimé. Il a peut-être été supprimé dans Discord. Vous pouvez le retirer de la liste. », « ✎ Modifier » grisé). Elle n'est **pas** écrite en base, et disparaît au rechargement de la page.

#### 18.6.4 Repli si la lecture échoue côté navigateur

Le cahier prévoit que la fonction reste disponible si le navigateur ne peut pas relire un message. **Décision : aucun relais serveur dans ce lot.**

Justification : le lot 0 montre que Discord autorise `GET` et `PATCH` en CORS ; l'envoi direct marche chez MilFister. Un relais demanderait des limites par IP et par compte, la vérification des hôtes côté serveur, une mise à jour de la politique de confidentialité (nos serveurs verraient les liens et les contenus), et contredirait la CSP actuelle. Si le test avec un vrai webhook (§18.10.3) montre un refus, c'est le plan B du §12 qui s'active pour **les trois** opérations ensemble, dans un lot à part, et le relais se branche dans `suivi.js`.

Ce qui est fait dans ce lot, côté interface seulement, quand `lireMessageSuivi` répond `reseau` à l'**ouverture** :
1. note `.note.wa` : « **Impossible de recharger le message depuis Discord.** Vérifiez votre connexion, puis réessayez. » et bouton « ↻ Réessayer le rechargement » ;
2. deux choix sous la note :
   - « Partir d’un message enregistré de ma bibliothèque » : liste des messages (`GET messages`), puis `GET message` ; seuls `content` et `embeds` sont repris dans l'état du suivi (jamais dans `message`). Note de la maquette : « ⚠ Impossible de recharger le message depuis Discord. Nous sommes partis de votre message enregistré « Règlement du serveur » (bibliothèque, dernière modification le 10 décembre à 18:20). Il peut différer de ce qui est publié : relisez-le avant d’enregistrer. Enregistrer remplacera le message sur Discord par ce contenu. » ;
   - « Partir d’un éditeur vide » : note de la maquette : « ⚠ Impossible de recharger le message depuis Discord. Ce site ne garde pas le contenu des messages suivis et aucun message enregistré de votre bibliothèque n’a été choisi : l’éditeur est vide. Si vous enregistrez ainsi, le message sur Discord sera remplacé par ce que vous écrivez. Seules les pièces jointes restent en place. » ;
3. en mode repli, nom et avatar affichés sont ceux du webhook (`lireWebhookSuivi` si elle répond, sinon « Webhook »), la liste des pièces jointes est remplacée par « Pièces jointes inconnues : elles restent en place sur Discord. », et la confirmation ajoute « Le contenu actuel n’a pas pu être relu : il sera remplacé sans comparaison. ». Le contrôle « modifié ailleurs » (§18.8.4) est impossible et n'est pas fait.

À la **déclaration**, après une erreur `reseau`, un second bouton apparaît : « Suivre sans vérification », avec la note « ⚠ Le site n’a pas pu demander ce message à Discord. Il sera suivi sans vérification : s’il n’a pas été posté par ce webhook, la modification échouera. » ; `suivi-ajout` est alors appelé avec `verified: false` (`last_checked_at` `NULL`, carte « Jamais vérifié »).

### 18.7 Conversion entre Discord et l'éditeur

Module **pur** `frontend/src/discord/conversionSuivi.js`. Il réutilise `embedVide`, `construireEmbed`, `adresseHttps` et `dateVersIso` d'`embeds.js`, sans les modifier.

#### 18.7.1 Message Discord → état : `messageVersEtatSuivi(message)`

Renvoie `{ etat: { content, embeds }, identite: { nom, avatar }, piecesJointes, conserves, ignores, horodatage, modifieLe }` :

| Donnée Discord | Dans l'éditeur |
|---|---|
| `content` | `etat.content`, tel quel (chaîne, sinon `''`). |
| `embeds[]` de `type` **`rich`** (ou sans `type`) | `etat.embeds`, dans l'ordre, au plus 10. Pour chacun : `title`, `url`, `description`, `color` (entier → `#rrggbb`, absent → `''`), `author.name` / `url` / `icon_url`, `fields[]` (`name`, `value`, `inline`, 25 au plus), `thumbnail.url`, `image.url`, `footer.text`, `timestamp`. Les champs `proxy_url`, `proxy_icon_url`, `width`, `height`, `provider`, `video`, `content_scan_version` sont ignorés : Discord les calcule. |
| `timestamp` d'un embed | `isoVersDateSuivi(iso)` : comme `isoVersDate` d'`embeds.js` (heure locale, format du champ `datetime-local`), **mais en gardant les secondes** quand elles ne sont pas nulles (`AAAA-MM-JJThh:mm:ss`), pour qu'un message non touché ne change pas d'heure. `dateVersIso` accepte déjà ce format. |
| `footer.icon_url` | Pas dans le modèle de l'éditeur : gardé dans `conserves[idEmbed].footer_icon_url` et remis au `PATCH` si l'embed existe toujours et a un pied de page. |
| `embeds[]` d'un autre `type` (`link`, `image`, `video`, `gifv`, `article`, `auto_moderation_message`, `poll_result`…) | **Ignorés** : ce sont des aperçus générés par Discord à partir des liens du texte. Ils ne sont ni dans l'éditeur ni dans le `PATCH` ; Discord les recrée lui-même à partir du texte. `ignores.apercus` = leur nombre ; s'il est > 0, note `.note.in` au-dessus des embeds : « Les aperçus de liens ajoutés par Discord ne sont pas modifiables ici : Discord les recrée lui-même à partir des liens du texte. » |
| `author.username` (nom affiché) et `author.avatar` | `identite` : `nom` = `author.username` ; `avatar` = `https://cdn.discordapp.com/avatars/{author.id}/{avatar}.png?size=128` si `author.id` est en chiffres et `avatar` correspond à `^[A-Za-z0-9_]+$`, sinon l'avatar par défaut (`urlAvatarWebhook`). **Lecture seule** : jamais dans l'état modifiable, jamais dans le `PATCH`. |
| `attachments[]` | `piecesJointes = [{ id, nom: filename, taille: size, type: content_type }]`, pour la liste « Pièces jointes 🔒 … conservée » et l'aperçu. Jamais renvoyées. |
| `timestamp`, `edited_timestamp` du message | `horodatage`, `modifieLe` : pour l'en-tête de l'aperçu (« 03/12/2026 à 19:05 (modifié) »). |
| `flags & 32768` | Conversion refusée (`nonModifiable`, §18.6.3). |
| `components`, `poll`, `sticker_items`, `mentions`, `reactions` | Ignorés et jamais renvoyés : le `PATCH` ne les mentionne pas, Discord les laisse en place. |

Tous les textes passent par `String` et sont bornés comme pour le brouillon (`nettoyerEmbeds`) ; il n'est produit **que du texte**, jamais de HTML.

**Images d'embed qui viennent d'une pièce jointe.** Un embed envoyé avec `attachment://photo.png` revient avec une adresse `https://cdn.discordapp.com/attachments/<salon>/<idPièce>/photo.png?ex=…&is=…&hm=…` (ou `media.discordapp.net`), **signée et temporaire**. Renvoyer cette adresse casserait l'image quelques heures plus tard. Règle, pour `image.url`, `thumbnail.url`, `author.icon_url` et `footer.icon_url` :
- si l'hôte est `cdn.discordapp.com` ou `media.discordapp.net`, que le chemin est `/attachments/<chiffres>/<idPièce>/<nom>` et que `<idPièce>` est l'`id` d'une pièce de `message.attachments`, l'adresse est notée dans `conserves[idEmbed].pieces[champ] = { affichee: <adresse reçue>, envoyee: 'attachment://' + filename }` ;
- l'éditeur affiche l'adresse reçue (l'aperçu marche, `img-src https:`), avec, au-dessus des embeds, la note « Une image d’embed vient d’une pièce jointe du message : elle est conservée tant que vous ne changez pas son adresse. » ;
- au `PATCH`, si le champ vaut toujours l'adresse reçue, on envoie `attachment://<filename>` ; s'il a été changé, on envoie la nouvelle valeur.
Que Discord accepte `attachment://` vers une pièce **déjà publiée** dans un `PATCH` sans `attachments` est à confirmer avec un vrai webhook (point M3 du lot 0, §18.10.3). S'il le refuse, l'erreur `400` s'affiche avec l'embed en cause, rien n'est modifié en silence, et l'architecture sera mise à jour.

#### 18.7.2 État → corps du `PATCH` : `etatVersCorpsPatch(etat, conserves)`

**Corps exact**, et rien d'autre :

```js
{
  content: etat.content,            // toujours présent, chaîne éventuellement vide (pour effacer le texte)
  embeds: [ … ],                    // toujours présent, éventuellement [] (pour retirer tous les embeds)
  allowed_mentions: { parse: [] },  // toujours : une modification ne notifie personne
}
```

- `embeds` = `construireEmbeds(etat.embeds)` (embeds vides ignorés, couleur en entier, date ISO UTC, champs incomplets omis), puis, pour chaque embed, application de `conserves` (pied de page avec icône, adresses `attachment://`).
- Le texte est envoyé **tel quel** : pas de chevrons (`masquerApercusLiens`), pas d'option « silencieux » ni de protection désactivable. La maquette le dit : « ni option de notification ».
- **Interdits** dans ce corps, vérifiés par test : `attachments`, `files`, `payload_json`, `username`, `avatar_url`, `flags`, `thread_name`, `thread_id` (il va dans l'adresse), `components`, `poll`, `tts`, `wait`. Sans `attachments`, Discord **garde** les pièces jointes existantes (critère 18) ; sans `username` ni `avatar_url`, le nom et l'avatar ne changent pas (ils ne peuvent de toute façon pas changer).
- Le `PATCH` est toujours en JSON (`Content-Type: application/json`), jamais en `multipart/form-data` : aucun fichier ne peut partir.
- Blocage avant l'envoi (`raisonSuivi`, §18.8.3) : mêmes limites que l'éditeur (`LIMITES` : texte 2 000, 10 embeds, 6 000 caractères, champs), plus « message vide » si `content` est vide, qu'il n'y a aucun embed **et** aucune pièce jointe : « Le message serait vide : ajoutez du texte ou un embed. ».

#### 18.7.3 Comparaison : « Ce qui change » et « modifié ailleurs »

- `empreinteSuivi(etat)` = `JSON.stringify(etatVersCorpsPatch(etat, conserves))` sans `allowed_mentions`. Elle sert à savoir si l'éditeur diffère de l'origine (pastille « Modifications non enregistrées », confirmation avant de quitter) et si Discord a changé depuis l'ouverture (§18.8.4).
- `resumerChangements(avant, apres)` (pure) produit les lignes de la confirmation (maquette « Ce qui change ») : « Texte du message modifié », « Titre de l’embed 1 : « Dernière mise à jour » → « Mise à jour du 10 décembre » », « Embed 2 ajouté », « Embed 3 retiré », « Champs de l’embed 1 modifiés », « Couleur de l’embed 1 modifiée »… au plus 6 lignes, puis « et 3 autres changements ». Textes rendus par interpolation.

#### 18.7.4 Brouillon : état séparé

Le message suivi n'utilise **jamais** l'état de l'éditeur normal :
- `frontend/src/state/modificationSuivi.js` crée son propre objet `etatSuivi = reactive({ content: '', embeds: [] })` ; il n'importe pas `message`, et n'appelle jamais `appliquer()`, `reinitialiser()`, `ecrireBrouillon()`, `demarrerSauvegarde()` ni `viderFichiers()` ;
- **rien n'est écrit dans le stockage local** : ni `dwm.brouillon`, ni `dwm.ouvert`, ni nouvelle clé. Les modifications en cours d'un suivi vivent en mémoire seulement : quitter l'écran ou recharger la page les perd, après une confirmation « Quitter sans enregistrer ? Vos changements sur « Règlement » seront perdus : ils ne sont gardés nulle part. » (navigation interne et `beforeunload`) ;
- le brouillon de l'éditeur, `bibliotheque.ouvert`, `destination` et les fichiers joints de l'éditeur sont intacts à l'entrée comme à la sortie de l'écran de modification (test, §18.9.3) ;
- les composants d'édition réutilisés reçoivent l'état en propriété (§18.8.1).

### 18.8 Interface

#### 18.8.1 Fichiers

| Fichier | Rôle |
|---|---|
| `frontend/src/discord/lienMessage.js` | Analyse du lien et de l'identifiant, déduction du fil (§18.5). Pur. |
| `frontend/src/discord/suivi.js` | `GET` webhook, `GET` message, `PATCH` message, textes d'erreur (§18.6). Seul accès réseau à Discord pour les suivis. |
| `frontend/src/discord/conversionSuivi.js` | Conversion aller et retour, empreinte, « Ce qui change » (§18.7). Pur. |
| `frontend/src/discord/reponsesDiscord.js` | Aides communes déplacées de `transport.js` (§18.6.1). Pur. |
| `frontend/src/state/suivis.js` | Liste, quota, appels `suivis`, `suivi-ajout`, `suivi-renommage`, `suivi-retrait`, `suivi-verification` ; erreurs d'ouverture en mémoire par suivi. |
| `frontend/src/state/declarationSuivi.js` | Formulaire de déclaration, vérification (§18.6.2), lien du webhook en mémoire. |
| `frontend/src/state/modificationSuivi.js` | Suivi ouvert, `etatSuivi`, origine, conserves, pièces jointes, lien en mémoire, rechargement, confirmation, `PATCH` (§18.8.4). |
| `frontend/src/components/OngletSuivis.vue` | Onglet « Suivis » de la bibliothèque : en-tête « Messages suivis 3 / 100 », jauge, note 🔒, liste, déclaration. |
| `frontend/src/components/CarteSuivi.vue` | Une carte : nom (+ puce « dans un fil » / « post de forum »), « Webhook « Annonces » », « Message …4821 · fil …2216 », « Dernière vérification : aujourd’hui à 09:12 », boutons « ✎ Modifier », « Renommer », « Retirer de la liste », la mention et les deux panneaux de la maquette. |
| `frontend/src/components/DeclarationSuivi.vue` | « Suivre un nouveau message » : nom, choix du webhook, lien collé, note ⚠ de la limite Discord, lien ou identifiant, identifiant du fil, aide, vérification, aperçu « C’est bien celui-ci ? ». |
| `frontend/src/components/AideLienMessage.vue` | Aide illustrée (§18.8.6). |
| `frontend/src/components/EcranModificationSuivi.vue` | Écran de modification (§18.8.3). |
| `frontend/src/components/ConfirmeModificationSuivi.vue` | Boîte de dialogue « Modifier le message « Règlement » ? » (sur la base de `DialogueConfirmation.vue`). |
| `frontend/src/components/PiecesJointesSuivi.vue` | Liste en lecture seule des pièces jointes (« 📄 reglement.pdf 0,3 Mo conservée »). |
| `frontend/src/styles/suivis.css` | Styles de ces écrans, avec les variables existantes de la charte. |

**Composants existants modifiés** :
- `EmbedsEditeur.vue` et `AssistantsEditeur.vue` importent aujourd'hui `message` : ils reçoivent une propriété facultative `etat` (par défaut `message`) et ne lisent plus que `props.etat`. L'éditeur normal ne change pas ; l'écran de modification passe `etatSuivi`. `BarreOutils.vue`, `EmbedCarte.vue`, `ChampEmbed.vue`, `ApercuDiscord.vue` et `Compteurs.vue` travaillent déjà par propriétés.
- `EcranBibliotheque.vue` : troisième onglet « Suivis » entre « Messages » et « Webhooks » (maquette : « Messages · Suivis · Webhooks · Compte ») ; dans l'onglet « Messages », un résumé « Messages suivis 3 / 100 » avec « Gérer les messages suivis › » (maquette `bibliotheque-mobile.html`) ; dans le panneau « Supprimer le webhook », la phrase de la maquette quand des suivis y sont rattachés : « 1 message suivi (« Règlement ») ne pourra plus être modifié. » (« 2 messages suivis (« Règlement », « Horaires ») ne pourront plus être modifiés. »), calculée depuis la liste des suivis, chargée avec celle des webhooks.
- `EcranCompte.vue` : le panneau « Supprimer mon compte » dit « … vos webhooks, vos messages et votre liste de messages suivis. » (maquette).
- `state/route.js`, `App.vue` : §18.8.2. `state/compte.js` : `quotas.tracked_messages` ; `oublierCompte()` appelle aussi l'oubli des suivis (§18.8.4).
- `state/formatBibliotheque.js` : `dateVerification(iso, maintenant)` → « aujourd’hui à 09:12 », « hier à 18:40 », « le 03/12/2026 à 19:05 », et « Jamais vérifié » pour `null` (heure locale).

#### 18.8.2 Écrans et routes par hash

| Hash | Nom (`HASHS`) | Écran | Accès |
|---|---|---|---|
| `#/bibliotheque/suivis` | `bibliotheque-suivis` | `EcranBibliotheque.vue`, onglet « Suivis » (`OngletSuivis.vue`) : liste et déclaration. Sous 768 px, la déclaration suit la liste ; dès 768 px, elles sont côte à côte (maquette `suivis-ordinateur.html`). | connecté |
| `#/suivi/modification` | `suivi-modification` | `EcranModificationSuivi.vue`, chargé à la demande (`defineAsyncComponent`). | connecté |

- Les deux noms s'ajoutent à `ECRANS_CONNECTES`. Retour (barre du haut) : `#/bibliotheque/suivis`. Sous-titre : « Messages suivis » et « Modifier « Règlement » » (nom du suivi ouvert).
- **L'adresse ne contient jamais** ni lien de webhook, ni identifiant de message ou de fil, ni identifiant interne. Le suivi ouvert est dans `state/modificationSuivi.js`, en mémoire. Arriver sur `#/suivi/modification` sans suivi ouvert (rechargement de la page, lien direct) mène à `#/bibliotheque/suivis` par `remplacer()`.
- « ✎ Modifier » d'une carte appelle `ouvrirSuivi(id)` **puis** `aller('suivi-modification')`.
- Une ancre « Aller à la déclaration » (lien d'évitement de la maquette ordinateur) cible `#declaration-suivi` **par `scrollIntoView` et focus**, sans changer le hash de routage.

#### 18.8.3 Écran de modification

Ordre et textes de `modification-mobile.html` et `modification-ordinateur.html` :
1. Bandeau ✎ : « Vous modifiez le message suivi « Règlement » · Webhook « Annonces » · message …4821. Il sera mis à jour à sa place sur Discord : aucun nouveau message n’apparaîtra. »
2. Note 🔒 : « Sur un message suivi, on peut seulement modifier. Il n’y a ni renvoi, ni suppression sur Discord, ni option de notification : c’est voulu. »
3. Onglets « ✏️ Éditer » / « 👁 Aperçu » sur téléphone ; deux colonnes dès 768 px, aperçu collant dès 1 200 px (comme l'éditeur).
4. « Contenu actuel » : « ✔ Contenu rechargé depuis Discord il y a quelques secondes (texte et embeds). », bouton « ↻ Recharger depuis Discord » et « Recharger efface vos modifications non enregistrées. » (confirmation si `modifie`).
5. « Nom et avatar affichés 🔒 » : avatar et nom en lecture seule (`readonly`, jamais `v-model` sur un état envoyé), avec « Lecture seule. Discord ne permet pas de changer le nom ni l’avatar d’un message déjà publié. Seuls le texte et les embeds peuvent être modifiés. »
6. « Texte du message » : `BarreOutils` + `AssistantsEditeur` (`etat = etatSuivi`), compteur 2 000.
7. « Embeds » : `EmbedsEditeur` (`etat = etatSuivi`), notes d'aperçus ignorés et d'images de pièces jointes (§18.7.1).
8. « Pièces jointes 🔒 » : `PiecesJointesSuivi` + « Les pièces jointes déjà publiées sont conservées telles quelles. Pour l’instant, on ne peut ni en ajouter ni en retirer ici. »
9. Aperçu (`ApercuDiscord`) : identité en lecture seule, embeds, pièces jointes en pastilles, « (modifié) », avec « ℹ Voici le message tel qu’il sera après la modification. Rien n’est écrit sur Discord avant votre confirmation. »
10. Barre collante : compteurs (Texte, Embeds) et **bouton principal « Enregistrer la modification »**, grisé avec la raison (`raisonSuivi`) si une limite est dépassée.

**Absents, par conception** (critère 20) : aucun bouton ni lien « Envoyer », « Renvoyer », « Dupliquer vers un envoi », « Ouvrir dans l’éditeur », « Enregistrer dans ma bibliothèque », « Supprimer sur Discord » ; pas de `ChoixWebhook`, `FichiersEditeur`, `OptionsEnvoi`, `EnregistrerMessage`, ni « ＋ Nouveau message » dans l'écran (le bouton global de la barre du haut demande la confirmation de sortie). Sur la liste, la seule action destructive est « Retirer de la liste », toujours suivie de « Retirer ne supprime rien sur Discord : le message reste en place. » et de sa confirmation : « Retirer « Règlement » de la liste ? Le message reste en place sur Discord : rien n’y est supprimé ni modifié. Vous pourrez le suivre de nouveau quand vous voulez. » (« Annuler » / « Oui, retirer de la liste »).

#### 18.8.4 Ouverture, rechargement et modification

`state/modificationSuivi.js` :
- **`ouvrirSuivi(id)`** : `POST suivi-lien` → lien gardé dans une variable du module (non réactive, non exportée, jamais affichée) ; `lireMessageSuivi` ; `messageVersEtatSuivi` ; `etatSuivi` rempli ; `origine` = empreinte ; `POST suivi-verification`. Erreurs : `409 tracked_webhook_missing` (texte de l'API), §18.6.3 sinon, repli §18.6.4 sur `reseau`.
- **`rechargerSuivi()`** : même lecture, confirmation si `modifie`.
- **`enregistrerModification()`**, au bouton « Enregistrer la modification » :
  1. ouvre `ConfirmeModificationSuivi` : « **Modifier le message « Règlement » ?** Vous allez remplacer le contenu du message suivi « Règlement » sur Discord (webhook « Annonces », message …4821). L’ancien texte et les anciens embeds seront écrasés. », puis « Ce qui change » (Avant / Après, §18.7.3), puis « Le nom, l’avatar et la pièce jointe ne changent pas. Aucun nouveau message n’est publié. », boutons « Annuler » et « Oui, modifier » ;
  2. « Oui, modifier » : **nouvelle lecture depuis Discord juste avant d'écrire** (`lireMessageSuivi`), conversion, comparaison de l'empreinte avec `origine` (risque « modifié ailleurs entre-temps », cahier §7) ;
  3. si elle diffère : rien n'est écrit, note `.note.wa` : « **Ce message a changé sur Discord depuis que vous l’avez ouvert** (dans Discord ou avec un autre outil). Rien n’a été modifié. Vous pouvez voir la version actuelle (vos changements seront perdus) ou la remplacer quand même par la vôtre. », boutons « Voir la version actuelle » (`rechargerSuivi` sans autre question) et « Remplacer quand même » (`origine` ← nouvelle empreinte, conserves et pièces jointes mises à jour, puis étape 4) ;
  4. sinon : `modifierMessageSuivi(lien, ids, etatVersCorpsPatch(etatSuivi, conserves))` ;
  5. réussite : le message renvoyé par Discord devient la nouvelle origine (conversion), `POST suivi-verification`, bandeau de la maquette : « ✔ **Message « Règlement » modifié sur Discord.** Il a été mis à jour à sa place : aucun nouveau message n’a été publié, et la pièce jointe est conservée. » (« et les 2 pièces jointes sont conservées » ; sans pièce jointe, la phrase s'arrête à « publié. »), boutons « ‹ Retour aux messages suivis » et « Continuer à modifier » ;
  6. échec : textes du §18.6.3 ; `etatSuivi` est **toujours** gardé.
- **`fermerSuivi()`** (sortie de l'écran, après confirmation si `modifie`) : vide `etatSuivi`, l'origine, les conserves, et **efface le lien**.
- **Fin de session** (`oublierCompte`) : le lien est toujours effacé. Volontaire (déconnexion, suppression du compte) : confirmation avant si `modifie`, puis tout est vidé. Involontaire (`401`, indisponibilité) : `etatSuivi` reste en mémoire tant que la page est ouverte, avec la note « Votre session a pris fin. Vos changements sur « Règlement » sont gardés dans cet écran tant que la page reste ouverte : reconnectez-vous pour enregistrer la modification. » ; après reconnexion **au même compte**, `suivi-lien` est redemandé à l'enregistrement. Un autre compte vide tout.

#### 18.8.5 Liste

- Chargée par `chargerSuivis()` à l'ouverture de l'onglet « Suivis », de l'onglet « Webhooks » (phrase du panneau de suppression) et après chaque écriture.
- Quota : « Messages suivis 3 / 100 », jauge `.lim`. À 100 : note de la maquette « ⚠ **100 / 100 messages suivis.** Retirez-en un de la liste pour en suivre un nouveau. Rien ne sera supprimé sur Discord. », bouton « Vérifier le message » grisé avec « Le bouton se réactive dès qu’une place se libère. ».
- Renommer : panneau « Nouveau nom » / « Annuler » / « Enregistrer le nom » → `suivi-renommage`.
- Retirer : panneau de confirmation → `suivi-retrait`. Si ce suivi est ouvert dans l'écran de modification (autre onglet), l'écran affiche à sa prochaine action la `404` de l'API.

#### 18.8.6 Aide illustrée

- Composant `AideLienMessage.vue`, utilisé par `DeclarationSuivi.vue` : `details.sub` ouvert, résumé « Comment copier le lien ou l’identifiant d’un message ? », grille `.how` (téléphone, ordinateur), puis les deux listes `ol.steps` de la maquette (« Pour copier le lien (le plus simple) », « Pour copier l’identifiant seul »).
- **Images** : les deux schémas sont des **SVG dessinés en ligne dans le gabarit du composant** (charte : « une seule icône dessinée… schémas SVG », « Aucune image externe »), repris de `suivis-mobile.html`, avec `role="img"` et un `aria-label` (« Schéma : sur téléphone, appui long sur le message, puis « Copier le lien du message » »). Ils ne reproduisent pas l'interface de Discord, seulement un téléphone, un écran et un menu schématiques. **Aucun fichier image** et **aucune demande de média payant** : rien à ajouter dans `public/` ni `frontend/static/`.
- **CSP** : `style-src 'self'` interdit les attributs `style="…"` en ligne. Les couleurs des SVG passent par des **classes** (`.svg-acc`, `.svg-accs`, `.svg-sf`, `.svg-trait`) définies dans `suivis.css` avec `fill: var(--acc)` etc. ; aucun attribut `style` dans le gabarit. Les attributs de présentation SVG (`fill="none"`, `stroke-width`) sont permis.

### 18.9 Sécurité et tests

#### 18.9.1 Règles de sécurité

| Sujet | Règle |
|---|---|
| **Modification seule** | Aucune fonction `POST` ni `DELETE` vers Discord pour un message suivi, ni côté navigateur (§18.6.1) ni côté serveur (le serveur ne contacte jamais Discord). Aucun bouton de renvoi ou de suppression (§18.8.3). Vérifié par test (§18.9.3) et par la revue de code. |
| **Isolation (critère 14)** | `AND user_id = ?` partout ; jointure `w.user_id = t.user_id` ; `webhook_id` d'autrui refusé à `suivi-ajout` (`404`). |
| **Lien de webhook** | Chiffré dans `webhooks` seulement. Sort par `suivi-lien` (`POST`, propriétaire, `no-store, private`, `Pragma: no-cache`). Jamais dans l'adresse (`#/suivi/modification` ne contient rien), jamais dans le stockage local, jamais dans un champ affiché ou le DOM, jamais dans un journal (serveur : identifiant numérique seulement ; navigateur : aucune écriture dans la console, détail Discord expurgé du jeton). Effacé de la mémoire à la fermeture de l'écran, à la fin de la déclaration et à `oublierCompte()`. |
| **Contenu relu depuis Discord (critère 30)** | Toujours rendu **comme du texte** : `v-model` dans les champs, interpolation `{{ }}` pour le nom affiché, les noms de pièces jointes et les textes d'erreur, rendu Markdown de l'aperçu (seul `v-html` permis, qui échappe tout avant de construire son HTML, §14). Aucune adresse reçue n'est placée dans un `href` ; les images ne passent que par `adresseHttps` ; l'avatar est reconstruit depuis des identifiants contrôlés. |
| **CSP** | **Inchangée.** `connect-src 'self' https://discord.com` couvre déjà `GET` et `PATCH` vers `https://discord.com/api/v10/…` (le lien est toujours normalisé vers `discord.com`). `img-src 'self' data: blob: https:` couvre avatars, images d'embed et adresses de pièces jointes de `cdn.discordapp.com` / `media.discordapp.net`. Aucun `style` en ligne (SVG par classes). |
| **CSRF** | Les 5 nouvelles routes `POST` sont `Guard::USER` : JSON, origine, jeton. Le test `SecuriteComptesTest` les prend automatiquement dans la table du routeur. |
| **Quotas** | 100 suivis, 50 webhooks (lien collé compris), comptés sous verrou du compte. |

#### 18.9.2 Tests PHP (`tests/php/TrackedMessageTest.php`)

Scénarios par `Api::dispatch()` sur les doubles en mémoire, puis sur MariaDB si `DB_*` est défini (§17.9.3). Nouveau double `tests/php/Doubles/MemoryTrackedMessageRepository.php`, qui reproduit l'unicité `(user_id, discord_message_id)`, la cascade depuis `users` et le `SET NULL` à la suppression d'un webhook (le double des webhooks le prévient).
- `suivis` vide, puis `suivi-ajout` avec `webhook_id` → `201`, `last_checked_at` présent ; avec `verified: false` → `null`.
- Identifiants : `"123"`, `"1234567890123456"` (16), `"123456789012345678901"` (21), `"12345678901234567a"`, nombre JSON `1203947561820334821`, `" 1203…"` → `422 invalid_discord_id` ; 17 et 20 chiffres acceptés ; `thread_id` `null`, `""` et absent = pas de fil.
- `invalid_webhook_choice` (aucun ou les deux) ; `tracked_exists` avec `existing`.
- Quota : le 101ᵉ → `409`, rien d'écrit.
- **Lien collé** : webhook créé (base sans lien ni jeton en clair), `webhook_created: true`, quota de 50 compté ; même lien une seconde fois (autre message) → webhook réutilisé, `webhook_created: false` ; 50 webhooks atteints → `409`, **ni webhook ni suivi** ; `tracked_exists` avec un lien nouveau → aucun webhook créé (transaction annulée) ; clé absente ou différente → `503`.
- Renommage (`updated_at` change), vérification (`last_checked_at` change, `updated_at` non), retrait (`404` ensuite ; le webhook existe toujours).
- `suivi-lien` : lien complet, en-têtes `no-store, private` et `Pragma` ; après `webhook-suppression` → `409 tracked_webhook_missing`, le suivi est toujours listé avec `webhook: null`, et `webhook-suppression` a répondu `detached_tracked: 1`.
- **Isolation** : le compte B reçoit `404` sur `suivi-renommage`, `suivi-retrait`, `suivi-verification` et `suivi-lien` des suivis de A, sa liste ne les contient pas, et `suivi-ajout` avec le `webhook_id` de A → `404` sans rien créer.
- `moi` : `quotas.tracked_messages`. Export : clé `tracked_messages`, sans lien ni contenu, `webhook_name` `null` après suppression du webhook, `format_version` 1.
- Suppression du compte : plus aucune ligne `tracked_messages` (MariaDB : vérifié par `SELECT COUNT(*)`).
- Routes sans session → `401` ; en `GET` → `405` pour les routes `POST` (table du routeur).
- **Aucun contact de Discord par le serveur** : un test parcourt `src/` et échoue s'il trouve `curl_init`, `curl_exec`, `fsockopen`, `stream_socket_client` ou `file_get_contents('http` (le plan B n'existe pas).
- `SchemaMigratorTest` : `schema.sql` annonce la version 3, se découpe sans erreur et ne contient que des instructions permises (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `ALTER TABLE … ADD COLUMN IF NOT EXISTS`), aucun `DROP` ni `TRUNCATE`. Avec MariaDB : rejeu deux fois de suite ; base v2 avec un compte, un webhook et un message → `ensureUpToDate()` → version 3, table créée, **données v2 intactes** ; base v1 → v3.

#### 18.9.3 Tests de l'interface (Vitest, `frontend/tests/unit/`)

- **`lien-message.test.js`** : `discord.com`, `ptb.`, `canary.`, `www.`, `discordapp.com`, sans schéma, `http://`, barre finale, `?…` et `#…`, chevrons, blancs, identifiant seul (17 et 20), refus de 16 et 21 chiffres, de lettres, d'un lien de salon (deux séries), d'un autre domaine (`discord.com.exemple.fr`, `exemple.fr/discord.com/channels/…`), `@me` → `prive` ; `deduireFil` dans les quatre cas du §18.5.2 ; puce « post de forum » quand `threadId === messageId`.
- **`conversion-suivi.test.js`** (aller-retour) : un message Discord de référence (texte, 2 embeds `rich` complets avec auteur, 3 champs dont un `inline`, couleur, date avec secondes, miniature, image, pied avec icône, plus un embed `link` d'aperçu et une pièce jointe dont l'adresse sert d'image d'embed) → `messageVersEtatSuivi` → `etatVersCorpsPatch` **sans rien toucher** : le corps vaut exactement `{ content, embeds: [les 2 embeds rich, réduits aux champs envoyables, icône de pied conservée, image en attachment://…], allowed_mentions: { parse: [] } }` ; un second aller-retour donne le même corps ; la modification d'un titre ne change que ce titre ; l'embed d'aperçu n'apparaît jamais ; le corps n'a **aucune** des clés interdites (§18.7.2), quelle que soit l'entrée (message piégé contenant `username`, `attachments`, `flags`, `components`…) ; un nom affiché ou un texte contenant `<img src=x onerror=…>` reste une chaîne ; `flags & 32768` → `nonModifiable` ; `resumerChangements`.
- **`suivi.test.js`** (`fetch` simulé) : adresse `https://discord.com/api/v10/webhooks/{id}/{jeton}/messages/{msg}` (+ `?thread_id=` encodé), même pour un lien `discordapp.com` ; méthodes `GET` et `PATCH` seulement ; `Content-Type: application/json`, pas de `FormData` ; classement de chaque cas du tableau du §18.6.2 (`webhook_id` différent, 10008 avec et sans lien, 10015, 401, 10003, 50001, 50083, 429 avec `retry_after`, erreur réseau) ; jeton absent des textes d'erreur ; textes exacts du §18.6.3.
- **`suivi-modification-seule.test.js`** (le test « aucun POST ni DELETE ») :
  - lit le **texte source** de `src/discord/suivi.js`, `src/discord/conversionSuivi.js` et `src/discord/lienMessage.js`, et échoue s'il y trouve `POST` ou `DELETE` (expression `/\b(POST|DELETE)\b/i`), `wait=`, `FormData`, `thread_name`, une importation de `transport.js` ou de `state/envoi.js`, ou `envoyerMessage` ;
  - vérifie que les exports de `suivi.js` sont exactement ceux du §18.6.1 ;
  - lit le texte de `src/state/suivis.js`, `declarationSuivi.js`, `modificationSuivi.js` et des composants `OngletSuivis`, `CarteSuivi`, `DeclarationSuivi`, `AideLienMessage`, `EcranModificationSuivi`, `ConfirmeModificationSuivi`, `PiecesJointesSuivi` : aucun `DELETE`, aucun `fetch(` direct (Discord passe par `suivi.js`, notre API par `appelApi`), aucune importation de `transport.js` ni `state/envoi.js`, aucun `envoyer(` ;
  - **dynamique** : avec un `fetch` qui enregistre tout, déroule déclaration (webhook enregistré et lien collé), ouverture, rechargement, modification réussie, « modifié ailleurs » puis « Remplacer quand même », renommage et retrait ; toute requête vers `discord.com` est un `GET` ou un `PATCH` sur `/api/v10/webhooks/…`, toute requête vers `api/index.php` est un `GET` ou un `POST` de notre API, aucune n'est un `DELETE`, aucun `PATCH` n'a d'autre clé que `content`, `embeds`, `allowed_mentions`.
- **`ecran-modification-suivi.test.js`** : le rendu de l'écran ne contient aucun bouton dont le texte contient « Envoyer », « Renvoyer », « Dupliquer », « Supprimer sur Discord » ou « Nouveau message » ; le nom et l'avatar ne sont pas modifiables ; « Enregistrer la modification » ouvre la confirmation qui rappelle le nom ; la carte d'un suivi affiche « Retirer ne supprime rien sur Discord : le message reste en place. ».
- **Brouillon intact** : avec un brouillon `dwm.brouillon`, un `dwm.ouvert` et un webhook choisi dans `destination`, ouvrir un suivi, le modifier, l'enregistrer puis quitter laisse `localStorage`, `message`, `bibliotheque.ouvert` et `destination` identiques ; aucune clé de stockage nouvelle.
- **Adresse** : après chaque étape, `location.hash` vaut `#/bibliotheque/suivis` ou `#/suivi/modification`, sans chiffres ni `discord`.
- **Accessibilité** (`suivis-a11y.test.js`, sur le modèle de `bibliotheque-a11y.test.js`) : étiquettes, `role="alert"` des erreurs, cibles de 44 px, SVG `role="img"` avec `aria-label`, aucun attribut `style` dans les gabarits des nouveaux composants.

#### 18.9.4 Scripts contre un site installé

Nouvelles routes à ajouter, **sans en retirer** :
- `tests/securite/verifier-exposition.sh` :
  - `refus_sans_session "GET suivis" "$(api GET suivis)"` après la boucle `for route in webhooks messages` ;
  - `ECRITURES_COMPTE` += `suivi-ajout suivi-renommage suivi-retrait suivi-verification suivi-lien` (contrôlées sans session → `401`, et depuis un autre site → `403 csrf_failed`).
- `tests/e2e/apercu.sh` :
  - boucle `for r in webhooks messages 'message&id=1'` += `suivis` ;
  - première boucle `POST` (sans session ni jeton) += `suivi-ajout suivi-lien` ;
  - seconde boucle `POST` (autre site → `403`) += `suivi-ajout suivi-renommage suivi-retrait suivi-verification suivi-lien` ;
  - contrôle `no-store` d'un `POST` refusé : ajouter `suivi-lien` à côté de `webhook-lien`.

### 18.10 Version 0.6.0 et mise à jour depuis la v0.5

#### 18.10.1 Version

`VERSION` passe à `0.6.0` (lu par PHP, injecté dans l'interface au build, repris par `etat` et par l'export `site_version`).

#### 18.10.2 Mise à jour sans perte

- **Base** : schéma v3 automatique (§18.1.4). Les tables `users`, `webhooks`, `messages` et leurs données ne changent pas.
- **Clé** : `app.key` de `config/config.local.php` et sa copie `storage/app-key.php` sont conservées et ne sont pas réécrites. Les webhooks enregistrés en v0.5 restent lisibles et servent tels quels aux suivis. `settings.app_key_id` ne change pas.
- **Navigateur** : `dwm.brouillon` (v3), `dwm.ouvert` et `dwm.theme` sont inchangés ; le lot n'ajoute **aucune** clé de stockage local.
- **Archives** : comme pour la v0.5 (§17.11.4). L'archive « mise à jour » `…-v0.6.0-mise-a-jour.zip` contient `database/schema.sql` (v3), sans `public/install.php`, `config/config.local.php` ni `storage/`. Aucune nouvelle dépendance PHP ni npm.
- **Critère 28** : v0.5 → v0.6 sur le même site de test, sans perte ; le guide de test le fait vérifier (compte, webhooks et messages de la v0.5 retrouvés).

#### 18.10.3 Guide de test v0.6 : ce que MilFister vérifie avec un vrai webhook

Sur son serveur Discord de test (cahier §5, lot 6) :
1. Envoyer depuis le site un message avec texte, un embed avec image **par pièce jointe** (`attachment://`) et un fichier PDF ; copier son lien ; le déclarer en suivi (téléphone) : aperçu affiché (critère 17). → confirme `GET` en CORS avec un vrai webhook (point « Lecture » du lot 0).
2. Ouvrir le suivi, changer un titre d'embed et le texte, confirmer : message modifié **à la même place**, aucun nouveau message, PDF et image toujours présents (critère 18). → confirme `PATCH`, la conservation des pièces jointes et `attachment://` sur une pièce déjà publiée (point M3).
3. Déclarer un message écrit à la main dans le salon, puis un message d'un autre webhook : refus avec explication (critère 19) ; noter le texte affiché (`autreAuteur` ou `introuvablePourCeWebhook`).
4. Supprimer un message suivi dans Discord, puis l'ouvrir : « Message introuvable ou supprimé » (critère 19).
5. Un message dans un fil, et le premier message d'un post de forum : déclarer par le lien, modifier (critère 21).
6. Vérifier qu'aucun bouton ne permet de renvoyer ou supprimer, et que « Retirer de la liste » laisse le message en place (critère 20).
7. Modifier le message dans Discord (ou avec un autre outil) pendant que l'écran de modification est ouvert, puis enregistrer : avertissement « Ce message a changé sur Discord… ».

Si l'étape 1 ou 2 échoue pour une raison de CORS, le résultat est signalé tel quel et le plan B (§12) est proposé à MilFister pour l'envoi, la lecture et la modification ensemble ; rien n'est activé sans son accord.

### 18.11 Décisions de mise en œuvre (serveur des messages suivis)

Précisions apportées en écrivant le serveur du lot 6 ; elles ne changent aucune décision du §18.

- **Ordre des contrôles de `suivi-ajout`** : nom, `message_id`, `thread_id`, choix du webhook (`webhook_id` entier ≥ 1 **ou** `webhook_url`, jamais les deux ni aucun : `invalid_webhook_choice` ; un `webhook_id` qui n'est pas un entier JSON positif donne `invalid_id`), lien collé (`invalid_webhook_url`), clé de chiffrement (`503`), puis la transaction (§18.3.3). Un `webhook_url` vide ou `null` compte comme absent.
- **`SchemaMigrator`** n'a pas changé : le passage v2 → v3 est celui du rejeu complet (§18.1.4). Seuls son test et `schema.sql` changent.
- **`suivi-lien` et suivi sans webhook** : `revealRow` renvoie `null` si le suivi n'existe pas (ou est à un autre compte) → `404` ; chiffré et nonce à `null` si le webhook a été supprimé → `409 tracked_webhook_missing`, avant tout accès à la clé de chiffrement.
- **Suppression d'un webhook** : le nombre de suivis rattachés est compté juste avant l'effacement (`detached_tracked`) ; le détachement lui-même est fait par `ON DELETE SET NULL`. Le double en mémoire reproduit ce `SET NULL` et la cascade de `users`.
- **Tests** : `tests/php/TrackedMessageTest.php`. Les scénarios tournent en mémoire (vrai routeur, vrais gardes) et, si `DB_*` est défini, sur MariaDB ; le rejeu du schéma et la migration d'une base v2 (table supprimée, version remise à 2) ne tournent que sur MariaDB, et sont ignorés dans l'atelier.

### 18.12 Décisions de mise en œuvre (logique de l'interface, sans écran)

Précisions apportées en écrivant la logique du lot 6 côté navigateur ; elles ne changent aucune décision du §18.

- **Fichiers** : `discord/reponsesDiscord.js` (aides déplacées de `transport.js`, qui les réexporte), `discord/lienMessage.js` (`analyserLienMessage`, `deduireFil`, `finIdentifiant`, `identifiantValide`, `MESSAGES_ANALYSE`), `discord/suivi.js`, `discord/conversionSuivi.js` (`messageVersEtatSuivi`, `etatVersCorpsPatch`, `empreinteSuivi`, `raisonSuivi`, `isoVersDateSuivi`), `state/suivis.js` (routes) et `state/modificationSuivi.js` (édition). `resumerChangements`, `declarationSuivi.js` et les écrans viennent avec l'interface.
- **Résultats d'analyse** : un refus porte aussi `message` (texte français du §18.5.2), en plus de `raison`.
- **`suivi.js`** : `corpsModification` est appliqué à **tout** corps avant le `PATCH` ; il ne garde que `content`, `embeds` et `allowed_mentions: { parse: [] }`, même si l'appelant en passe davantage (défense en profondeur). Le fichier source ne contient ni le mot `POST` ni `DELETE` : un test le vérifie, avec les méthodes réellement écrites (`GET`, `PATCH`). `lireMessageSuivi` accepte `saisie: 'lien' | 'identifiant'` pour choisir entre `introuvable` et `introuvablePourCeWebhook` (§18.6.2) ; `modifierMessageSuivi` accepte `etatEmbeds` pour situer un `400` (« l'embed 1, le titre »).
- **Classement des erreurs** (`classer`) : `429` → `limite` ; `401` ou `404`/`10015` → `webhookSupprime` ; `50083` → `filArchive` ; `50005` (modification d'un message d'un autre auteur) → `autreAuteur` ; `404`/`10008` → `introuvable…` ; `10003`, `404` ou `403`/`50001` avec fil, `400` portant sur `thread_id` → `fil` ; autre `400` → `refuse` (détail expurgé du jeton) ; le reste → `autre`. Le code exact de Discord pour « message d'un autre auteur » reste à confirmer avec un vrai webhook (§18.10.3) ; `webhook_id` différent est de toute façon refusé à la lecture.
- **Conversion** : `messageVersEtatSuivi` renvoie en plus `ok` (`{ ok: false, erreur: 'nonModifiable' }` pour les composants v2). L'état ne contient que `content` et `embeds` (jamais `username` ni `avatar_url`). `conserves[idEmbed] = { footer_icon_url?, pieces?: { image_url | thumbnail_url | 'author.icon_url': { affichee, envoyee } } }`. Les `fields[].inline` à `false` ne sont pas renvoyés (Discord les considère absents). Les textes ne sont pas tronqués à la conversion (un aller-retour ne doit rien perdre) ; les limites sont contrôlées par `raisonSuivi`.
- **État** : `state/suivis.js` ne garde jamais le lien du webhook (`lienDuSuivi` le renvoie à l'appelant) et ne touche pas au stockage local ; `state/modificationSuivi.js` n'importe ni `message.js`, ni `brouillon.js`, ni `fichiers.js`. Les deux sont vidés par `oublierCompte()`.

### 18.13 Décisions de mise en œuvre (écrans des messages suivis)

Précisions apportées en écrivant les écrans du lot 6 ; elles ne changent aucune décision du §18.

- **Écran de modification** : `EcranModificationSuivi.vue` réutilise `BarreOutils`, `AssistantsEditeur`, `EmbedsEditeur`, `ApercuDiscord`, `Compteurs` et `DialogueConfirmation`, mais **pas** `EditeurMessage` (qui restaure et sauvegarde le brouillon à son montage). `EmbedsEditeur` et `AssistantsEditeur` reçoivent `etat`, `prefixe` et, pour `AssistantsEditeur`, `suivi` (sans la case « protection » : un `PATCH` a toujours `allowed_mentions: { parse: [] }`). L'éditeur normal reste monté sous les autres écrans : les identifiants de l'écran de modification portent le préfixe `suivi-` (test : aucun identifiant en double).
- **Ouverture** : « ✎ Modifier » lance `ouvrirSuivi(id)` sans l'attendre, puis ouvre `#/suivi/modification` : l'écran affiche « Lecture du message sur Discord… », puis le contenu, l'erreur de la maquette ou le repli. Un suivi dont l'ouverture a échoué (message supprimé, webhook disparu) garde son erreur dans `suivis.erreursOuverture` : sa carte grise « ✎ Modifier » (`aria-disabled`). Un suivi sans webhook est grisé d'office, avec le texte de `tracked_webhook_missing`.
- **« Modifié ailleurs »** : deux empreintes. `edition.origine` (contenu de l'éditeur à l'ouverture ou au dernier enregistrement : pastille « modifications non enregistrées ») et `dernierDiscord` (dernière lecture de Discord : comparée à la relecture juste avant le `PATCH`). Après un `PATCH`, la réponse de Discord devient `dernierDiscord`, sans réécrire l'éditeur. « Remplacer quand même » garde les `conserves` de l'éditeur (`attachment://…` ne dépend pas de la signature de l'adresse).
- **Repli** : voir §18.6.4. Après un choix de départ (message enregistré ou éditeur vide), le contrôle « modifié ailleurs » n'est pas fait ; un message vide reste permis (les pièces jointes sont inconnues). Seuls `content` et `embeds` d'un message enregistré sont repris.
- **Sortie** : clic sur un lien `#/…` (capture), bouton « Retour » et fermeture de la page (`beforeunload`) demandent « Quitter sans enregistrer ? » s'il y a des changements. Le retour arrière du navigateur ne peut pas être intercepté sans risquer de brouiller l'historique : l'écran se vide alors sans question (les changements ne sont gardés nulle part, comme annoncé). Fin de session involontaire : l'écran garde ses changements avec la note du §18.8.4 ; volontaire (déconnexion) : tout est vidé, sans confirmation préalable.
- **Déclaration** : le lien d'un webhook enregistré (`webhook-lien`) n'existe que le temps de la vérification, dans une variable locale ; `suivi-ajout` reçoit `webhook_id`. « Suivre sans vérification » n'est proposé que si la lecture du **message** échoue par le réseau (le salon du webhook est alors connu). Le formulaire est vidé quand on quitte l'onglet.
- **Mise en page** : sous 768 px, la déclaration suit la liste ; dès 768 px, deux colonnes (`main.page.large`). Aperçu : `ApercuMessage` accepte `horodatage` et `modifie` (« 03/12/2026 à 19:05 (modifié) »).

---

## 19. Lot 7 (v1.0) : pages légales, pied de page et purge des comptes inactifs

Aucune table nouvelle : `database/schema.sql` et `SchemaMigrator` ne changent pas (l'index `users_last_seen_at` existe depuis le lot 5, et la purge ne garde son horodatage que dans `settings`).

### 19.1 Route publique `GET api/?route=legal`

- **Contrôleur** : `App\Http\LegalController::show()`, garde `PUBLIC` (comme `etat`), lecture seule (`POST` → 405).
- **Réponse** : `{ "ok": true, "data": { "publisher_name": "…", "contact_email": "…" } }`, lue dans `settings` (écrite par `install.php`, `Installer::postLegal`).
- **Jamais d'erreur** : base non configurée, injoignable, table absente (avant l'installation) ou réglage manquant → chaînes vides, toujours `200`. Aucun identifiant de base ne sort.
- Ajoutée à `tests/securite/verifier-exposition.sh` (200, `no-store`, ni CORS ni cookie) et à `tests/e2e/apercu.sh`.

### 19.2 Écran « Pages légales » et pied de page

- **Adresses** (`state/route.js`) : `#/legal` (haut de page), `#/legal/mentions`, `#/legal/confidentialite`, `#/legal/cgu`, `#/legal/contact`. Publiques (hors `ECRANS_CONNECTES`). On n'utilise pas d'ancre nue (`#mentions`) : le hash est celui du routeur, et une adresse inconnue mène à l'éditeur. L'écran fait défiler jusqu'à la section demandée (`id="mentions"`…) et lui donne le focus ; le bouton Retour du navigateur marche.
- **Fichiers** : `components/EcranLegal.vue` (sommaire, quatre `article.sec.doc`, tableaux dans un cadre défilant), `components/TexteLegal.vue` (rendu récursif), `legal/textes.js` (texte), `legal/inline.js` (analyse de `**gras**`, `*italique*`, `` `code` ``, `{{editeur}}`, `{{contact}}`), `state/legal.js` (lecture de la route `legal`), `styles/legal.css`.
- **Texte** : `legal/textes.js` reprend `docs/legal/textes-legaux.md` mot pour mot, sauf la note « Coordonnées à vérifier… », qui s'adresse à l'éditeur. Le test `legal-ecran.test.js` compare le rendu au document source : si le document change, le test échoue tant que `textes.js` n'est pas mis à jour.
- **Valeurs de la base rendues en texte** : jamais de HTML brut (le test `garde-fous-suivis.test.js` l'interdit). `{{editeur}}` → `publisher_name` (repli : « l’éditeur du site »). `{{contact}}` → lien `mailto:` **seulement** si l'adresse a une forme d'e-mail sans caractère douteux (`adresseValide`) ; sinon un texte de repli, jamais un lien. Le paragraphe `**{{contact}}**` de la section 4 devient le bouton « ✉ adresse » de la maquette.
- **Liens ajoutés** : « Exporter mes données » (`#/compte/export`, qui demande de se connecter si besoin) dans la confidentialité ; « Licences des bibliothèques et polices (licences.txt) » dans les mentions (lien relatif vers `public/licences.txt`).
- **Pied de page** (`App.vue`) : `<nav aria-label="Informations légales">` avec Mentions légales, Confidentialité, CGU et Contact, au-dessus de « Service non affilié à Discord · Réservé aux 15 ans et plus » et de la version. Il est dans le gabarit unique de l'application, donc sur **chaque** écran. Tous les liens sont relatifs (`#/legal/…`, `licences.txt`) : racine d'un domaine comme sous-dossier (`MILFORGE_BASE_PATH`). Zones tactiles de 44 px au moins ; contrastes AA contrôlés par test dans les deux thèmes (`--mut` sur `--bg`, `--sf`, `--sf2`, `--ink`, `--acci`).
- **Liens vers l'adresse en cours** : un clic sur un lien dont le `href` égale déjà `location.hash` ne déclenche pas `hashchange`. `EcranLegal.vue` écoute donc `click` sur le document (sommaire `.toc a`, « ↑ Haut de la page », `nav.foot-liens a`), et, si le `href` égale `location.hash`, appelle `preventDefault()` puis `aller()` (défilement et focus). Clics avec Ctrl, Cmd, Maj, Alt ou bouton du milieu ignorés (nouvel onglet). Hrefs toujours relatifs ; test dans `legal-ecran.test.js`.
- **Inscription** : l'emplacement provisoire (« seront publiées dans une prochaine version ») est remplacé par deux liens vers `#/legal/cgu` et `#/legal/confidentialite`, dans un nouvel onglet.

### 19.3 Purge RGPD des comptes inactifs

- **Règle** : un compte dont `users.last_seen_at` est **strictement plus ancien** que « maintenant − 24 mois » est supprimé avec toutes ses données. Mêmes effets que « Supprimer mon compte » : la cascade `ON DELETE CASCADE` efface webhooks, messages et messages suivis ; les sessions deviennent invalides (`currentUser()` ne retrouve plus le compte → `session_ended`). Un compte à 24 mois moins un jour est gardé, un compte à 24 mois plus un jour est supprimé.
- **Déclenchement paresseux** (pas de cron chez o2switch) : `AccountController::me()`, appelée au chargement de chaque page, juste après `limiter()->purgeExpired()`, appelle `Services::inactivePurger()->runIfDue()`.
- **Une fois par 24 h** : `InactiveAccountPurger` réserve un créneau avec `SettingsRepository::claim('inactive_purge_at', now, 86400)`. Dans `PdoSettingsRepository`, c'est un `UPDATE … WHERE value <= seuil` (une seule requête gagne, même en parallèle), puis un `INSERT IGNORE` la toute première fois. La valeur est la date `Y-m-d H:i:s` (UTC) de la dernière réservation. Le créneau est pris **avant** la suppression : une panne ne fait pas réessayer à chaque requête.
- **Jamais d'échec de requête** : `runIfDue()` attrape `\Throwable` et n'écrit dans `error_log` que la classe de l'exception (ni message, ni identifiant, ni donnée personnelle).
- **Dépôt** : `UserRepository::deleteInactiveBefore(\DateTimeImmutable $cutoff): int`, requête préparée `DELETE FROM users WHERE last_seen_at < :cutoff`. L'horloge est celle de `Services` (`Clock`), donc `FixedClock` dans les tests.
- **Ce qui n'est pas fait** : pas de message préalable à l'utilisateur (il n'y a pas d'e-mail ; le texte légal l'annonce). Les journaux techniques sont purgés à 90 jours par `App\LogPurger`, appelé au début de `AccountController::me()` (ajout de la revue de sécurité v1.0, `docs/securite.md` §12).

### 19.4 Tests

- `tests/php/PagesLegalesTest.php` : route `legal` (sans base, base injoignable sans fuite, `POST` refusé, valeurs de `settings` sur MariaDB) ; purge (24 mois ± 1 jour avec cascade, une seule fois par 24 h puis de nouveau à 24 h pile, déclenchement par `moi`, compte actif intact, panne du dépôt journalisée sans message). Les scénarios de purge tournent en mémoire et sur MariaDB (ignorés dans l'atelier, qui n'a pas de MariaDB).
- `frontend/tests/unit/legal-ecran.test.js` : valeurs échappées, fidélité au document source, sommaire et ancres, pied de page sur chaque écran (déconnecté et connecté), liens relatifs, liens de l'inscription, contrastes et zones de 44 px.
