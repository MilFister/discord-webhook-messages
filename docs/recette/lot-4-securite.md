# Audit de sécurité : lot 4, « Lot 3 — Embeds complets et aperçu fidèle (v0.3) »

**Périmètre** : `git diff main...HEAD` (60 fichiers). Il touche le front-end Vue (`frontend/src`), le build `public/assets`, `public/index.html`, l'outil de comparaison `tests/navigateur/`, `vite.navigateur.config.js`, la documentation, `.gitignore` et `INSTALLATION.md`. **Aucun fichier PHP, aucun schéma SQL et aucun `.htaccess` ne change** dans ce lot.

**Verdict : sûr.** Aucun problème grave ni moyen. Il reste un problème faible, qui ne concerne que l'outil de développement.

---

## 1. XSS (le risque principal de ce lot)

L'aperçu des embeds affiche du texte saisi par la personne, et peut-être un jour un brouillon modifié par un tiers. Voici ce que j'ai vérifié :

- **Aucun `v-html`, `innerHTML`, `insertAdjacentHTML`, `eval` ni `new Function`** dans `frontend/src` (recherche faite sur tout le dossier).
- **Mise en forme Discord** (`discord/markdown.js` → `components/TexteDiscord.js`) : l'analyseur produit un arbre de jetons, rendu par `h()`. Les textes deviennent des nœuds texte de Vue, donc `<script>` reste du texte. Le nouveau mode « en ligne seulement » (`analyserEnLigne`, pour le titre et les noms de champ) désactive les liens et les spoilers.
- **Liens** (`href`) : seulement après `adresseHttp()`. Cette fonction exige `^https?://hôte` et refuse les espaces, les caractères de contrôle, `<`, `>` et `"`. Donc ni `javascript:` ni `data:`. Tous les liens ont `target="_blank" rel="noopener noreferrer nofollow"`.
- **Images** (`src`) : seulement en `https://`, via `adresseHttps()` / `imageSure()`, avec `referrerpolicy="no-referrer"` et `loading="lazy"`. Une image qui ne charge pas est masquée.
- **Couleur** injectée en variable CSS (`:style="{ '--ec': … }"`) : contrôlée par `/^#[0-9a-f]{6}$/i`. On ne peut donc pas injecter de CSS.
- **Date** : `formaterDate` produit un texte fixe. `datetime` vient de `toISOString()`, appelé seulement si la date est valide.
- **Erreurs Discord** : `lieuErreurDiscord` n'emploie que des indices numériques et des libellés pris dans une table fixe (`NOMS_CHAMPS`). `premierMessageDiscord` retire le jeton du texte et le limite à 300 caractères. Le tout est affiché par interpolation de texte.
- **CSP du site** (`public/.htaccess`, inchangée) : `script-src 'self'; style-src 'self'; img-src 'self' data: https:; connect-src 'self' https://discord.com; object-src 'none'; frame-ancestors 'none'`. Le bundle ne contient ni script ni style en ligne.

## 2. Brouillon (localStorage) et secret du webhook

- `CHAMPS_BROUILLON` ajoute `embeds`, mais **`webhookUrl` reste exclu**. `donneesBrouillon` passe par `embedsEnregistrables`, qui ne garde que les champs connus, sans identifiant.
- **Relecture** (`lireBrouillon` → `nettoyerEmbeds`) : types vérifiés, au plus 10 embeds et 25 champs, longueurs bornées (deux fois la limite au maximum). Une couleur ou une date hors format est vidée, et les identifiants sont régénérés. Un JSON illisible ou d'une version inconnue est ignoré. La migration v1 → v2 est propre. Un brouillon falsifié ne peut ni injecter de code ni gonfler la mémoire sans limite.
- **Corps envoyé à Discord** (`construireEmbed`) : les adresses sont filtrées une seconde fois avant l'envoi, et `allowed_mentions: { parse: [] }` est conservé. `fetch` est appelé avec `credentials: 'omit'`, `referrerPolicy: 'no-referrer'` et `cache: 'no-store'`.

## 3. Secrets et fichiers exposés

- Aucun secret dans le diff. Les seuls jetons sont des valeurs factices de test (`SECRET-TOKEN`, `SecretTokenAbc123_-xyz`), et les fixtures ne contiennent aucun vrai webhook.
- `public/` ne contient que `index.html`, `theme-init.js`, `robots.txt`, `api/`, `install.php` et les deux fichiers de `assets/`. L'ancien bundle a bien été supprimé, et il n'y a **pas de source map**.
- `.gitignore` ajoute `/.vite/`. Restent exclus : `config/config.local.php`, `.env*`, `storage/*` et `vendor/`.
- `scripts/construire-archive.sh` retire `docs`, `tests`, `frontend` et `scripts` de l'archive. `tests/navigateur/` et `frontend/demo-styles.html` ne partent donc pas chez l'hébergeur.

## 4. Injections SQL, CSRF, sessions, mots de passe

Ce lot ne touche aucun fichier PHP ni SQL : il n'ajoute pas de requête, de formulaire serveur, de session ni de mot de passe. La politique `form-action 'self'` et les en-têtes du serveur sont inchangés.

## 5. Dépendances

- `package.json` : seuls la version et un script `navigateur` changent. **Aucune nouvelle dépendance** (vue 3.5.47, vite 8.4.2).
- `npm audit` (production et complet) : **0 vulnérabilité**. Composer n'a pas changé.

## 6. Point relevé

### [Faible] L'outil de comparaison sert tout le dépôt sur le réseau local
`frontend/vite.navigateur.config.js` prend la racine du dépôt comme racine du serveur Vite, avec `fs.allow` sur tout le dépôt. Or `docs/apercu-fidelite.md` (ligne 270) conseille de le lancer avec `npm run navigateur -- --host` pour tester sur un téléphone.

**Vérifié** : avec le serveur lancé, `GET /config/config.example.php` renvoie **200 avec le code PHP en clair**. Un `config/config.local.php` présent sur le poste (accès à la base, clé de chiffrement) serait donc servi de la même façon à n'importe qui sur le même Wi-Fi. Il en va de même pour le contenu de `storage/` (journaux, verrous). `.git/` est bien refusé (403).

Ce point ne concerne que le poste de développement, jamais le serveur o2switch. C'est pourquoi il est classé faible.

## 7. Remarque (sans correction demandée)

Les images des embeds sont chargées directement depuis l'adresse saisie. Le serveur de l'image voit donc l'adresse IP de la personne, mais pas le référent. C'est voulu, autorisé par la CSP (`img-src https:`, réserve R1) et déjà écrit dans la politique de confidentialité.
