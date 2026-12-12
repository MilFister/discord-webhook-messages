# Audit de sécurité : lot 5, « Lot 4 — Fichiers, mentions, dates et options d'envoi (v0.4) »

**Conclusion : aucun problème grave ni moyen. Je n'ai rien à faire corriger.**

## Ce que j'ai examiné

- J'ai lu tout le `git diff main...HEAD`, soit 61 fichiers. Les changements sont dans `frontend/src` (composants, `discord/`, `state/`), dans `public/.htaccess` (CSP), dans le bundle compilé et dans la documentation.
- **Le PHP ne change pas** : `src/`, `public/api/`, `install.php`, `database/`, `config/`, `composer.json` et `composer.lock` sont identiques à `main`. Il n'y a donc dans ce lot aucune nouvelle surface pour les injections SQL, le CSRF, les sessions ou les mots de passe.
- J'ai lancé `npm audit` (dépendances de production et complètes), `composer audit` et une recherche de secrets dans le diff, `public/` et `docs/`. J'ai aussi lancé les tests unitaires du lot (fichiers, options, assistants, Markdown) et la suite PHP, dont `SecuriteTest`.

## Résultats par thème

### XSS (critère 30 du cahier)
- **Aucun `v-html`, `innerHTML`, `eval` ni `new Function`** dans `frontend/src`.
- **Mentions et dates** (`markdown.js`, `TexteDiscord.js`) :
  - les nouveaux jetons `mention` et `date` sont rendus par `h('span', …, texte)`, donc toujours comme du texte ;
  - les identifiants sont contrôlés par une expression régulière (17 à 20 chiffres), avec les bornes de `limits.js) ;
  - une date invalide retombe en texte brut, rendu lui aussi en nœud texte ;
  - les mentions ne sont reconnues ni dans le code ni dans les titres ou noms de champs.
- **Noms de fichiers** : ils sont affichés par interpolation Vue (`{{ f.nom }}`) ou dans des attributs liés (`:alt`, `:aria-label`), donc échappés.
- **Aperçu des images** :
  - seuls PNG, JPEG, GIF et WebP donnent une URL `blob:`, et le SVG est exclu ;
  - l'affichage passe par `<img>`, qui n'exécute aucun script ;
  - les URL sont libérées (`revokeObjectURL`) quand on retire un fichier et à « Nouveau message ».
- **Messages d'erreur d'envoi** : ce sont des textes fixes en français. Le détail renvoyé par Discord reste expurgé du jeton, comme avant.

### CSP
- Seul `blob:` est ajouté, et **uniquement à `img-src`**. `script-src`, `style-src`, `connect-src` et `media-src` ne changent pas, et il n'y a toujours ni `unsafe-inline` ni `unsafe-eval`.
- `SecuriteTest` vérifie la nouvelle valeur.
- Le risque est faible : une URL `blob:` vient de la même origine, et elle ne peut être créée que par notre propre script.

### Requêtes vers Discord (`transport.js`)
- `thread_id` n'est ajouté que s'il passe `validerFil` (chiffres seulement), et il est encodé par `URLSearchParams`. On ne peut donc pas injecter de paramètre dans l'URL.
- `thread_name` est validé (1 à 100 caractères) et sérialisé en JSON. Les fichiers partent en `FormData` (`payload_json` et `files[i]`).
- **`allowed_mentions` vaut `{ parse: [] }` par défaut.** Il ne s'ouvre que si `proteger === false`, une comparaison stricte. Le drapeau « silencieux » est la constante 4096 ; le bit 4 (SUPPRESS_EMBEDS) n'est jamais utilisé.
- L'envoi se fait toujours avec `credentials: 'omit'` et `referrerPolicy: 'no-referrer'`, et le lien du webhook est toujours analysé avant l'envoi.
- `masquerApercusLiens` et les nouvelles expressions régulières ne présentent pas de risque de lenteur catastrophique (ReDoS) sur des textes bornés à 2 000 caractères.

### Données et vie privée
- Les fichiers restent **en mémoire uniquement**. Ils ne vont ni dans le brouillon, ni dans `localStorage`, ni chez notre serveur. Rien n'est écrit dans `storage/` ni dans `public/uploads/`.
- Le brouillon v3 n'enregistre que les champs de `CHAMPS_BROUILLON`. **Le lien du webhook (le jeton) n'y figure toujours pas.**
- À la relecture, le brouillon est nettoyé : les options sont converties en booléens stricts et `proteger` vaut vrai par défaut (y compris pour un brouillon v1 ou v2).

### Secrets et fichiers exposés
- Il n'y a ni secret ni vrai lien de webhook dans le diff, le bundle ou la documentation.
- `dist/`, `.vite/`, `vendor/` et `config.local.php` sont bien ignorés par git.
- La liste des fichiers publics est inchangée, hormis le nouveau bundle `assets/`.

### Dépendances
- `npm audit` : **0 vulnérabilité**. Seul le numéro de version de `package.json` change (0.4.0).
- `composer.lock` ne contient aucun paquet, et `composer audit` n'a rien à signaler.

### Tests
- Vitest sur `fichiers`, `options-envoi`, `assistants` et `markdown` : 123 tests réussis.
- `php tests/run.php` : 31 réussis, 0 échec, 2 ignorés.

## Observation (pas une anomalie)
Si l'utilisateur décoche la protection des notifications, ce choix est gardé dans le brouillon du même message, et il est donc toujours décoché quand on recharge la page. La revue croisée l'a jugé conforme : la protection est cochée par défaut pour tout nouveau message et pour les anciens brouillons.

Le risque d'oubli est couvert par deux garde-fous :
- l'écran d'envoi affiche clairement que la protection est désactivée ;
- un avertissement apparaît si le texte contient `@everyone` ou `@here`.

Rien à corriger.

## Points hors de ce lot, à garder en tête
- **Lot 5 (comptes)** : cookies de session, jeton CSRF, Argon2id, limitation des tentatives de connexion, chiffrement des webhooks (voir `docs/securite.md` §10).
- **Lot 7** : la politique de confidentialité devra signaler que les images données par lien (`img-src https:`) révèlent l'adresse IP du visiteur au site qui les héberge. Les URL `blob:`, elles, ne font aucune requête réseau.
