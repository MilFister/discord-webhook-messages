# Audit de sécurité — Lot 3 « Lot 2 — Thèmes, éditeur de texte et envoi (v0.2) »

**Périmètre** : `git diff main...HEAD` (59 fichiers). Le lot touche l'interface Vue (`frontend/`), le fichier compilé (`public/assets/`, `public/index.html`), la documentation, `INSTALLATION.md` et `scripts/controle-livraison.sh`. **Aucun fichier PHP (`src/`, `public/api/`, `install.php`) ni le schéma de la base n'ont changé.** J'ai aussi relu les `.htaccess`, la CSP, le contenu des archives `dist/` et les dépendances npm.

**Verdict : sûr.** Aucun problème grave ni moyen. Un seul point faible, sur les outils de test.

---

## 1. XSS (critère de recette n° 30)

| Point contrôlé | Résultat |
|---|---|
| Rendu de la mise en forme Discord (`discord/markdown.js` → `components/TexteDiscord.js`) | ✔ L'analyseur produit un arbre de jetons, que l'aperçu affiche avec `h()`. Le texte passe toujours par des nœuds texte de Vue. Il n'y a **aucun** `v-html`, `innerHTML`, `eval` ni `new Function` dans `frontend/src`. |
| Liens dans le message (`[texte](url)` et liens bruts) | ✔ `adresseHttp()` n'accepte que `http://` ou `https://` suivi d'un hôte, sans caractère de contrôle, `<`, `>` ni `"`. Les liens `javascript:`, `data:` et `vbscript:` sont impossibles. Chaque lien porte `target="_blank" rel="noopener noreferrer"`. |
| Avatar personnalisé (`validerAvatar`) et avatar du webhook (`urlAvatarWebhook`) | ✔ L'avatar personnalisé doit être en `https:`. L'adresse de l'avatar du webhook est construite par le site, avec un identifiant tout en chiffres et un hash contrôlé (`^[A-Za-z0-9_]+$`). L'image se charge avec `referrerpolicy="no-referrer"`. |
| Nom du webhook et erreurs renvoyées par Discord | ✔ Affichés par interpolation `{{ }}` (du texte, jamais du HTML). Le message d'erreur de Discord est tronqué à 300 caractères et le jeton en est retiré. |
| Langage d'un bloc de code (`data-langage`) | ✔ Limité par `^[\w+#.-]{0,20}$`, et posé comme attribut par Vue. |
| CSP (`public/.htaccess`) | ✔ `script-src 'self'`, sans `unsafe-inline` ni `unsafe-eval`, `object-src 'none'`, `frame-ancestors 'none'`, `connect-src 'self' https://discord.com`. C'est conforme au cahier des charges. |

**Textes piégés** : j'ai mesuré `analyser()` sur des entrées hostiles (milliers de `*`, de `[`, de `` ` ``, liens et listes imbriqués). Le pire cas prend environ 110 ms pour 9 000 caractères ; il n'y a ni boucle infinie ni regex catastrophique. Ce coût ne pèserait que sur l'utilisateur, avec son propre texte : ce n'est pas exploitable.

## 2. Secrets : le jeton du webhook

- `state/message.js` : `webhookUrl` reste **en mémoire seulement**. Le brouillon (`localStorage`, clé `dwm.brouillon`) n'enregistre que `content`, `username` et `avatar_url`, une liste blanche figée (`CHAMPS_BROUILLON`). ✔
- Le champ du lien porte `autocomplete="off"` et `spellcheck="false"` ; l'écran d'envoi n'affiche que les 4 derniers caractères du jeton (« …a1b2 »). ✔
- Les appels à Discord (`transport.js`) se font en `credentials: 'omit'`, `referrerPolicy: 'no-referrer'` et `cache: 'no-store'`. L'adresse est toujours remise sous la forme `https://discord.com/api/webhooks/{id}/{jeton}`, avec un format strict et une liste fermée d'hôtes Discord. Une adresse arbitraire ne peut donc pas recevoir le jeton (pas de SSRF ni de fuite vers un tiers). ✔
- Le routage par `#` ne contient jamais le lien. Il n'y a aucun `console.*` dans les sources, ni de sourcemap dans le fichier compilé. ✔
- L'envoi pose `allowed_mentions: { parse: [] }` : @everyone, @here et les mentions ne notifient personne. ✔
- **Dépôt et historique** : je n'ai trouvé ni lien de webhook réel ni mot de passe. Le seul lien présent est un faux (`123456789012345678/JETON_BIDON_POUR_TEST`). `.env` et `config/config.local.php` sont ignorés par git. ✔

## 3. Injections SQL, CSRF, sessions, mots de passe

Ce lot n'apporte **aucun code serveur, aucune requête SQL, aucun formulaire envoyé à notre serveur et aucune session**. L'envoi part du navigateur directement vers Discord, sans cookie. Ces risques ne s'appliquent donc pas ici. Les protections du lot 1 (`SecurityHeaders`, installeur verrouillé) sont inchangées.

## 4. Fichiers exposés et livraison

- Le build Vite écrit seulement `public/assets/index-*.js|css`, `index.html` et `theme-init.js` (`sourcemap: false`). Les pages de démonstration (`frontend/demo-styles.html` et `.js`) restent hors du build. ✔
- Les archives `dist/…-v0.2.0.zip` et `…-mise-a-jour.zip` ne contiennent ni `docs/`, ni `tests/`, ni `frontend/`, ni `.git`, ni `.env`, ni `config.local.php`. L'archive de mise à jour n'inclut pas `install.php`. ✔
- Les `.htaccess` (racine et `public/`) refusent toujours `frontend/`, `docs/`, `tests/`, les fichiers cachés, `.json`, `.map`, `.sql` et `.md`. ✔
- `scripts/controle-livraison.sh` est un outil de l'atelier : il ne part pas chez l'hébergeur et ne lit que des chemins internes. ✔

## 5. Dépendances

- **En production** (`npm audit --omit=dev`) : **0 vulnérabilité**. `vue` 3.5.47 est la seule dépendance livrée, et Composer n'a pas changé.
- **En développement** : ce lot ajoute `vitest`, `happy-dom` et `@vue/test-utils`. `npm audit` signale **5 vulnérabilités modérées**, toutes par la chaîne `@vue/test-utils` → `js-beautify` → `editorconfig` / `glob` / `minimatch`. Ce sont des dénis de service par motif (ReDoS, CWE-400). Ces paquets servent seulement aux tests sur le poste de l'atelier : ils ne sont jamais compilés dans `public/` ni livrés. → **Point faible n° 1.**

## 6. Observations (sans correction demandée)

- **Images d'avatar externes** : la CSP accepte `img-src https:` (réserve R1, voulue). L'aperçu charge donc l'avatar depuis l'hôte que l'utilisateur saisit lui-même, et cet hôte voit son adresse IP. Le risque est accepté et ne touche que l'utilisateur.
- **Anciens fichiers compilés** : l'archive de mise à jour ne supprime pas `assets/index-BES6sfbU.js` de la v0.1 sur le serveur. Ce fichier statique est inoffensif, ce n'est pas un problème de sécurité.
- **Antérieur au lot (lot 1, inchangé)** : `api/index.php?route=etat`, désormais cité dans `INSTALLATION.md`, est public. Il donne la version et l'état de la base, et lance `SchemaMigrator::ensureUpToDate`. Ce n'est pas une faille, mais il faudra la revoir avec les comptes (lot 5).

## Bilan

| Gravité | Nombre |
|---|---|
| Grave | 0 |
| Moyenne | 0 |
| Faible | 1 (dépendances de développement) |
