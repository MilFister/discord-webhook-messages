# Audit de sécurité : lot 3, « Lot 2 — Thèmes, éditeur de texte et envoi (v0.2) »

**Périmètre** : `git diff main...HEAD` (64 fichiers). Le lot change l'interface Vue (`frontend/src`), les fichiers compilés (`public/assets/`, `public/index.html`), `frontend/package.json` et son verrou, `scripts/controle-livraison.sh`, `INSTALLATION.md` et la documentation. **Aucun fichier PHP ni `database/schema.sql` n'a changé.** J'ai aussi relu les deux `.htaccess` (racine et `public/`), `public/theme-init.js` et le contenu des archives `dist/…-v0.2.0*.zip`, et j'ai relancé `npm audit`.

**Verdict : sûr.** Je n'ai trouvé aucun problème, qu'il soit grave, moyen ou faible.

---

## 1. XSS

| Point contrôlé | Résultat |
|---|---|
| Mise en forme Discord (`discord/markdown.js` → `components/TexteDiscord.js`) | ✔ L'analyseur produit un arbre de jetons, que l'aperçu affiche avec `h()`. Le texte passe toujours par des nœuds texte de Vue. `frontend/src` et `theme-init.js` ne contiennent aucun `v-html`, `innerHTML`, `insertAdjacentHTML`, `document.write`, `eval` ni `new Function`. |
| Liens `[texte](url)` et liens bruts | ✔ `adresseHttp()` n'accepte que `http(s)://` suivi d'un hôte, sans espace, caractère de contrôle, `<`, `>` ni `"`. Les liens `javascript:`, `data:` et `vbscript:` sont donc impossibles. Chaque lien porte `target="_blank" rel="noopener noreferrer"`. |
| Avatars (`Pastille.vue`, `ApercuDiscord.vue`) | ✔ L'avatar personnalisé doit être en `https:` (`validerAvatar`) ou passer `adresseHttp`. L'adresse de l'avatar du webhook est construite par le site, avec un identifiant tout en chiffres et un hash qui doit respecter `^[A-Za-z0-9_]+$`. L'image se charge avec `referrerpolicy="no-referrer"`. |
| Nom du webhook et erreurs renvoyées par Discord | ✔ Ils s'affichent par interpolation `{{ }}`, donc comme du texte. Le détail de l'erreur Discord est tronqué à 300 caractères, et le jeton en est retiré. |
| Attributs dynamiques | ✔ `data-langage` doit respecter `^[\w+#.-]{0,20}$`. `data-d-theme` provient d'une liste fermée (`THEMES_APERCU`), même s'il est lu dans `localStorage`. Le `:href` de `BarreHaute` est une constante interne (`#/editeur`). |
| CSP des fichiers statiques (`public/.htaccess`) | ✔ `script-src 'self'` sans `unsafe-inline` ni `unsafe-eval`, avec `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'` et `connect-src 'self' https://discord.com`. |

**Déni de service par texte piégé** : les expressions régulières (`LIEN_MASQUE`, `LIEN_BRUT`, `RE_LISTE`…) n'ont pas d'alternatives qui se chevauchent, donc pas de retour arrière catastrophique. Le coût quadratique de `s.slice(i)` ne pèse que sur le navigateur de l'auteur, avec son propre texte : ce n'est pas exploitable.

## 2. Secrets : le jeton du webhook

- **En mémoire seulement** : `message.webhookUrl` n'est jamais écrit dans le stockage. Le brouillon (`dwm.brouillon`) passe par une liste blanche figée (`CHAMPS_BROUILLON` : `content`, `username`, `avatar_url`). Les autres clés de `localStorage` (`dwm.theme`, `dwm.apercu`) ne contiennent que des valeurs d'une liste fermée. ✔
- **Champ du lien** : `type="url"` avec `autocomplete="off"`. Il n'est dans aucun `<form>` envoyé (le seul formulaire, dans `BarreOutils`, utilise `@submit.prevent`), donc le lien ne peut pas fuiter dans une adresse en GET. L'écran d'envoi n'affiche que « …» suivi des 4 derniers caractères du jeton. ✔
- **Transport** (`discord/transport.js`) : les appels utilisent `credentials: 'omit'`, `referrerPolicy: 'no-referrer'` et `cache: 'no-store'`. L'adresse est toujours reconstruite en `https://discord.com/api/webhooks/{id}/{jeton}`, après un contrôle strict du format (identifiant de 17 à 20 chiffres, jeton `[A-Za-z0-9_-]+`) et une liste fermée d'hôtes Discord. Le jeton ne peut donc pas partir vers un tiers. ✔
- **Mentions** : `allowed_mentions: { parse: [] }` est toujours envoyé, donc @everyone, @here et les mentions ne notifient personne. ✔
- **Routage** : le `#` ne prend que deux valeurs fixes (`#/envoi`, `#/editeur`) et ne contient jamais le lien. ✔
- **Fichier compilé** : il n'y a aucun `console.*` dans les sources, ni de `sourceMappingURL` dans `public/assets/*.js`. Le seul lien de webhook présent dans le fichier compilé est un modèle (`${a}/${o}`). ✔
- **Dépôt** : aucun lien de webhook réel, mot de passe ni clé. Les tests n'utilisent que des jetons factices (`SecretTokenAbc123_-xyz`, `EXEMPLE-a1b2`, `JETON_BIDON_POUR_TEST`). `.env` et `config/config.local.php` restent ignorés. ✔

## 3. Injections SQL, CSRF, sessions, mots de passe, droits

Ce lot n'apporte aucun code serveur, aucune requête SQL, aucune session et aucun formulaire envoyé à notre serveur. L'envoi part du navigateur directement vers Discord, sans cookie. Ces risques ne s'appliquent donc pas ici. Les protections du lot 1 (`SecurityHeaders`, installeur verrouillé, `.htaccess` qui refusent `src/`, `config/`, `database/`, `storage/` et `vendor/`) n'ont pas changé.

## 4. Fichiers exposés et livraison

- **Build** : `vite.config.js` garde `sourcemap: false`. Le build n'écrit que `public/assets/index-*.js|css`, `index.html` et `theme-init.js`. `frontend/demo-styles.*` reste hors de `public/`, et `.htaccess` refuse de toute façon `frontend/`. ✔
- **Archives v0.2.0** (complète et mise à jour) : elles ne contiennent ni `docs/`, ni `tests/`, ni `frontend/`, ni `scripts/`, ni `.git`, ni `.env`, ni `config.local.php`. L'archive de mise à jour ne contient ni `install.php` ni `storage/`. `INSTALLATION.md`, `composer.*` et `VERSION` sont refusés par les `FilesMatch` du `.htaccess` racine. ✔
- **`scripts/controle-livraison.sh`** : c'est un outil de l'atelier, absent des archives, qui ne lit que des chemins internes au dépôt. ✔

## 5. Dépendances

- **Production** : `npm audit --omit=dev` ne trouve **aucune vulnérabilité**. `vue` (^3.5.47) est la seule dépendance livrée, et Composer n'a pas changé.
- **Développement** : `npm audit` complet ne trouve **aucune vulnérabilité**. Les `overrides` de `package.json` (`glob` ^15.0.3, `minimatch` ^11.0.12) règlent les 5 vulnérabilités modérées que l'audit précédent avait signalées dans la chaîne `@vue/test-utils` → `js-beautify`. Le point faible n° 1 de la version précédente est donc **corrigé**. ✔

## 6. Observations (aucune correction demandée)

- **Avatars externes** : la CSP accepte `img-src https:` (réserve R1, voulue). L'hôte de l'avatar saisi par l'utilisateur voit donc son adresse IP. Le risque est accepté, et il ne touche que l'utilisateur lui-même.
- **Ancien fichier compilé** : l'archive de mise à jour ne supprime pas, sur le serveur, `public/assets/index-BES6sfbU.js` de la v0.1. Ce fichier statique est inoffensif.
- **Antérieur au lot (lot 1)** : `api/index.php?route=etat`, que `INSTALLATION.md` cite maintenant, est public. Il donne la version et l'état de la base. Ce n'est pas une faille, mais il faudra le revoir avec l'arrivée des comptes (lot 5).

## Bilan

| Gravité | Nombre |
|---|---|
| Grave | 0 |
| Moyenne | 0 |
| Faible | 0 |
