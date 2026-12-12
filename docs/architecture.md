# Architecture — Discord Webhook Messages

*Version 1.0 — 11 décembre 2026 — lot 0 (v0.1). Rédigée par l'architecte de l'équipe.*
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
│   ├── Http/                       Api (routeur, table des routes), JsonResponse, Request,
│   │                               SecurityHeaders, StatusController (route « etat »)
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
│   └── sessions/                   [exécution] Sessions de l'installeur uniquement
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
│   │   ├── api/client.js           Appels relatifs « api/index.php?route=… »
│   │   ├── components/  views/     Composants (PascalCase.vue), écrans
│   │   ├── discord/                limits.js (fichier unique des limites Discord), transport.js…
│   │   ├── styles/                 CSS maison, thèmes par variables
│   │   └── assets/fonts/           Polices libres en woff2, hébergées chez nous
│   └── tests/unit/                 Tests Vitest de l'interface
│
├── tests/                          Ne part pas chez l'hébergeur
│   ├── run.php                     Lanceur de tests PHP sans dépendance
│   ├── php/                        Tests PHP (*Test.php)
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
| `app.key` (clé de chiffrement des webhooks, 32 octets en base64) | — | `config.local.php` | aucune : les fonctions de chiffrement refusent de travailler |
| `app.base_path` (§4) | `MILFORGE_BASE_PATH` | `config.local.php` | `/` |

La clé n'est **jamais** dans l'environnement ni dans git : elle est générée par `install.php` (`sodium_crypto_secretbox_keygen()`) et vit uniquement dans `config.local.php`.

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
- le **chemin des cookies** (session des comptes, lot 5 ; session de l'installeur) ;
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
2. `error_reporting(E_ALL)`, `display_errors = 0`, `log_errors = 1`, `error_log` dans `storage/logs/php-AAAA-MM.log` si le dossier est inscriptible.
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
- Corps des requêtes `POST`/`PATCH` : **JSON uniquement**, `Content-Type: application/json` exigé, 128 Ko au plus. Jamais de secret (lien de webhook) dans l'URL : il finirait dans les journaux du serveur.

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
- Noms : tables au pluriel, en anglais, `snake_case` (`users`, `webhooks`, `messages`, `tracked_messages`, `login_attempts` viendront aux lots suivants) ; dates en `DATETIME` UTC, colonnes suffixées `_at`.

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

- **Ce qui part chez l'hébergeur** : `public/`, `src/`, `config/config.example.php`, `database/`, `vendor/` (installé par `composer install --no-dev --optimize-autoloader`), `storage/.gitkeep`, `VERSION`, `composer.json`, `composer.lock`, `.htaccess`.
- **Ce qui ne part jamais** : `docs/`, `tests/`, `frontend/`, `node_modules/`, fichiers cachés du dépôt (`.git`, `.editorconfig`…). `.gitattributes` les marque `export-ignore` pour `git archive`.
- **Jamais touchés par une livraison** : `storage/` (verrou, journaux), `public/uploads/`, `config/config.local.php`. Une livraison ajoute et remplace des fichiers ; elle n'efface pas ces emplacements.
- **Archives pour MilFister** (à partir de v0.2) : `discord-webhook-messages-vX.Y.Z.zip` pour une première installation ; `…-vX.Y.Z-mise-a-jour.zip` pour une mise à jour, **sans `public/install.php`** (N3). Le schéma se met à jour tout seul (§7.3). Le mode d'emploi conseille un export phpMyAdmin avant chaque mise à jour.
- **Ordre de livraison d'un lot** (à suivre tel quel, sans le modifier ; les empreintes changent à chaque construction, donc tout ce qui cite des chiffres vient **après** les archives) :
  1. **Dernières corrections de code** (et leurs tests), enregistrées dans git.
  2. **Compilation de l'interface** (`cd frontend && npm ci && npm run build`), `public/` enregistré dans git.
  3. **Tous les tests** : `php tests/run.php` et `cd frontend && npm test`. On note les chiffres réels.
  4. **Archives ZIP et empreintes** : `bash scripts/construire-archive.sh` (c'est la dernière étape qui touche au code ou aux archives).
  5. **Point d'avancement et guide de test** : `docs/avancement/lot-N.md` et `docs/livraisons/vX.Y-guide-de-test.md`, avec les chiffres des étapes 3 et 4.
  6. **Contrôle final** : `bash scripts/controle-livraison.sh docs/avancement/lot-N.md`. Il compare le document aux archives réelles : empreintes, fichiers compilés présents dans les deux ZIP, nombre de tests, dépôt propre. S'il échoue, on corrige le document (ou on reprend à l'étape 1 si le code a bougé), on enregistre, et on **relance le contrôle**. Un lot n'est livré que si ce contrôle réussit.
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

**JavaScript / Vue**
- Vue 3, `<script setup>`, JavaScript (pas de TypeScript). Composants `PascalCase.vue` ; composables `useQuelqueChose.js` ; autres modules `camelCase.js`.
- Indentation 2 espaces, guillemets simples, sans point-virgule final obligatoire (cohérent dans tout le dossier).
- Stockage local préfixé `dwm.` (`dwm.theme`, `dwm.draft`).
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

1. **Conservation de `config/config.local.php` par les livraisons MilForge.** Les consignes garantissent que `storage/` et `public/uploads/` ne sont jamais touchés ; ce document exige la même chose pour `config/config.local.php` (fichier non suivi). Si une livraison vidait `config/`, la clé de chiffrement serait perdue (webhooks enregistrés illisibles à partir du lot 5). **À confirmer avec MilForge avant le lot 5.**
2. **Réserve R1** (images par lien dans l'aperçu) : décision de MilFister attendue ; elle ne change que la ligne `img-src` de la CSP (§10.3).
3. **Maquette d'installation** : elle affiche « PHP 8.1 ou plus » ; l'installeur dira « 8.2 ou plus ».
4. **Webhook de test Discord** (faisabilité P1) : nécessaire pour la page `tests/navigateur/` ; le socle n'en dépend pas.
