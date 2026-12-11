# Audit de sécurité — lot 2 « Lot 1 — Validation des maquettes (carte blanche design) »

**Verdict : aucun problème grave, moyen ou faible.** Le lot peut passer.

## 1. Ce que contient le lot

`git diff main...HEAD` porte sur 19 fichiers, tous dans `docs/` ou `tests/` :

- `docs/maquettes/*.html` : 13 maquettes statiques, dont 4 nouvelles (`index.html`, `pages-legales.html`, `suivis-ordinateur.html`, `modification-ordinateur.html`) ;
- `docs/maquettes/charte.md`, `docs/maquettes/validation.md`, `docs/avancement/lot-1.md`, `docs/recette/lot-2-revue.md` ;
- `tests/maquettes/coherence.mjs` et `tests/maquettes/contrastes.mjs`.

**Aucun fichier de `public/`, `src/`, `config/`, `database/`, `frontend/`, ni `composer.*` ou `package*.json` n'est modifié.** Rien de ce lot ne part chez l'hébergeur : `docs/` et `tests/` sont exclus de la livraison.

## 2. Points vérifiés

| Point | Résultat |
|---|---|
| **Injections SQL** | Sans objet : aucun code PHP ni SQL modifié. |
| **XSS** | Les maquettes ne contiennent **aucune balise `<script>`**, aucun `<link>`, `<iframe>`, `@import`, `javascript:` ni ressource externe. Seul code actif : `onsubmit='return false'` sur les formulaires de démonstration de `compte-mobile.html`, sans risque (page statique non publiée). Le test `coherence.mjs` bloque désormais tout `<script>` et toute ressource externe dans les maquettes. |
| **CSRF / sessions** | Sans objet dans ce lot. Les exigences pour les lots suivants sont déjà écrites dans `docs/securite.md` §… (point 5) : cookie de session `HttpOnly`/`Secure`/`SameSite`, `session_regenerate_id`, jeton CSRF, Argon2id. |
| **Secrets** | Aucun. Les liens de webhook sont des exemples (`…/webhooks/123456789012345678/EXEMPLE-a1b2`) ou tronqués (`https://discord.com/api/webhooks/…`, `1184…`). Adresses de contact d'exemple uniquement (`contact@exemple.invalid`, `exemple.fr`). Les mots de passe des maquettes (`abcdefghij`, `motdepasse1`) sont des valeurs de démonstration. Les coordonnées d'o2switch sont des informations publiques, signalées comme « à reprendre avant le lancement ». Le nom de l'éditeur n'est pas écrit en dur : il est « saisi à l'installation ». |
| **Dépendances** | Aucune ajoutée. Les scripts de test n'utilisent que `node:fs`, `node:path` et `node:url`. `composer.lock` et `frontend/package-lock.json` ne changent pas. |
| **Fichiers exposés** | Le site est servi depuis `public/`. Dans le montage de repli, le `.htaccess` à la racine refuse `docs/` et `tests/` (règle `RewriteRule ^(…|tests|docs|…)(/|$) - [F,L]`) et les extensions `.md`. `.gitignore` ignore toujours `config.local.php`, `.env` et `storage/*`. |
| **Scripts de test** | Lecture seule de `docs/maquettes/`, chemins calculés depuis l'emplacement du script : aucune écriture, aucun `child_process`, aucune entrée extérieure. Lancés à l'audit : `coherence.mjs` réussit (13 maquettes) ; `contrastes.mjs --strict` donne 0 échec et 0 écart (code de sortie 0). |
| **Droits** | Aucun changement de droits sur des fichiers servis. |

## 3. Choix de sécurité visibles dans les maquettes (conformes au cahier des charges)

- **Mots de passe** : 10 caractères au minimum, champs `type="password"` avec le bon `autocomplete` (`new-password` à la création, `current-password` à la connexion), avertissement « aucune récupération possible ». Le mot de passe est redemandé pour supprimer le compte.
- **Connexion** : message d'erreur neutre (« Identifiant ou mot de passe incorrect »), blocage pendant 15 minutes après 5 essais. C'est conforme au cahier des charges (critère 15) et à `docs/cadrage/technique.md` (limite par adresse IP **et** par identifiant).
- **Webhooks** : affichage tronqué (« …a1b2 ») partout, mention du chiffrement. L'export prévient que le fichier contient les liens en entier.
- **Confidentialité** : la politique prévient que les images chargées par adresse dans l'aperçu révèlent l'adresse IP. Le mode de repli ne garde pas le contenu des messages suivis.

## 4. À garder en tête pour les lots suivants (rien à faire dans ce lot)

- Lot 5 (comptes) : si le message « il vous reste N essais » est gardé, il doit s'afficher **aussi pour un identifiant qui n'existe pas**. Sinon il révèle quels comptes existent. Le compteur doit être tenu par IP et par identifiant, comme le prévoit `technique.md`.
- Pages légales définitives : y mettre les vraies coordonnées de l'hébergeur, et le nom et l'adresse de contact de l'éditeur, par la configuration (saisie à l'installation), jamais en clair dans le dépôt.

## 5. Conclusion

Aucun problème relevé. Ce lot ne change rien à la surface d'attaque du site.
