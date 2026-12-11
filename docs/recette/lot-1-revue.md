# Revue du lot 1 — « Lot 0 — Tests navigateur, socle et install.php (v0.1) »

Branche `lot-1-lot-0-tests-navigateur-socle-et-install` : 23 commits, 66 fichiers. J'ai fait toutes les vérifications dans un clone placé sous `/tmp`, avec PHP 8.5.4, sans rien modifier dans `/work`.

## Vérifications refaites

| Critère | Résultat |
|---|---|
| `composer validate`, `composer.lock`, `php -l` sur tous les fichiers PHP suivis | ✅ |
| `php tests/run.php` | ✅ **31 réussis**, 0 échec, 2 ignorés (pas de MariaDB dans l'atelier) |
| `npm ci && npm run build` | ✅ build identique au commit ; `public/api/index.php` et `install.php` intacts |
| `public/index.html` | ✅ aucun script en ligne, aucun chemin absolu ni URL externe ; `theme-init.js` est chargé avant le CSS |
| API `etat` à la racine et sous `/projet/` (archive décompressée) | ✅ HTTP 200, version 0.1.0, base « non configurée » ; une route inconnue renvoie un 404 JSON ; en-têtes CSP `default-src 'none'` et `no-store` |
| install.php | ✅ étape 1 complète, avec l'état aussi en texte ; un faux accès donne un message clair en français, sans mot de passe ni trace ; cookie limité à `/projet/` en sous-dossier ; CSP à nonce, `no-store` ; verrou avant toute session (relu dans le code) ; jeton CSRF vérifié par `hash_equals` |
| `.htaccess` racine et `public/` | ✅ CSP sans `unsafe-eval` ; seul `https://discord.com` en `connect-src` ; `https:` en `img-src` ; dossiers internes refusés |
| `scripts/construire-archive.sh` | ✅ deux ZIP et deux `.sha256` valides ; contenus conformes (ni `docs/`, ni `tests/`, ni `frontend/`, ni config locale, ni verrou ; l'archive de mise à jour n'a ni `install.php` ni `storage/`) |
| Page de test Discord | ✅ 5 étapes, `thread_id` géré ; aucun `DELETE` ni `localStorage` ; jeton masqué |
| `verifier-cors.sh`, `verifier-exposition.sh` | ✅ exécutables ; le second ne compte plus comme exposée une adresse renvoyée vers l'accueil |
| Rapport Discord et point d'avancement | ✅ statut « À confirmer » partout, même décision sur le plan B ; chaque demande dit si elle est bloquante |
| Secrets | ✅ aucun lien de webhook réel, aucun mot de passe ni clé |

Limite : faute de MariaDB et de navigateur dans l'atelier, je n'ai vérifié qu'en lisant le code :
- l'installation complète, étapes 3 à 6 ;
- l'absence de flash de thème.

## Points bloquants

Aucun.

## Points mineurs

1. **Le nombre de tests est de nouveau périmé.** `docs/avancement/lot-0.md` annonce 30 tests réussis ; le résultat réel est 31. Le commit 785e0cd a ajouté le test « étape 2 : accès DB_* non affichés » après la mise à jour du chiffre.
2. **`docs/architecture.md` cite encore des choses qui n'existent pas.**
   - §13 annonce `tests/navigateur/discord.html` + `discord.js` (et l'adresse `…/discord.html`). Le seul fichier réel est `discord-webhook.html`.
   - §13 annonce aussi `frontend/tests/unit`, Vitest et `npm test`. Ils n'existent pas, et `package.json` n'a pas de script `test`.
   - §2 (arborescence) liste `router.js`, `api/client.js`, `components/`, `views/`, `discord/`, `assets/fonts/` et `frontend/tests/unit/` sans dire qu'ils viendront plus tard.
   - §2 marque `storage/.htaccess` « [exécution] ». Ce fichier est pourtant suivi par git.
   - §3.2 dit qu'install.php « affiche les accès comme fournis par l'hébergement ». Il ne les affiche plus du tout.
3. **Page de test Discord : annonces aux lecteurs d'écran peu fiables.** Les zones `.res` portent bien `role="status"`, mais elles sont `hidden` au départ. Elles sont rendues visibles au moment même où leur contenu est écrit. Une région « live » absente de l'arbre d'accessibilité n'est souvent pas annoncée à sa première apparition. Autre problème : `b.disabled = true` retire le focus du bouton pendant la requête, et l'utilisateur au clavier perd sa position.
4. **Renvois vers des fichiers que MilFister ne reçoit pas.**
   - `INSTALLATION.md` renvoie à `docs/securite.md` §3.1, absent de l'archive.
   - Le guide de test demande de « noter le résultat selon `docs/rapports/lot-0-tests-discord.md` ». Ce fichier n'est pas fourni, et la consigne ne correspond pas à celle du point d'avancement (étapes 1 à 5, puis « Copier le compte rendu »).
5. **install.php, étape 2 en mode formulaire.**
   - `layout.php` préremplit les champs avec `getenv('DB_HOST')`, `getenv('DB_NAME')` et `getenv('DB_USER')`. Dans ce mode, `DB_NAME` est vide par définition. Un `DB_USER` présent dans l'environnement serait donc montré à tout visiteur. C'est contraire à l'esprit de la correction « ne pas afficher les accès fournis par l'environnement ».
   - La page n'a pas de repère `<main>` (la page d'accueil Vue en a un).

## Bilan

Le lot est complet et solide. La sécurité est assurée par plusieurs couches qui se complètent : `.htaccess`, en-têtes émis par PHP, verrou double, auto-test d'exposition protégé contre le SSRF, configuration écrite avec `var_export`, journaux expurgés. Les treize tâches de correction sont faites sur le fond ; il ne reste que les finitions ci-dessus. Je recommande de livrer.
