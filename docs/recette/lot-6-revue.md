# Revue du lot 6 : « Lot 5 — Comptes, webhooks et messages enregistrés (v0.5) »

## Verdict

**Approuvé.** Il ne reste aucun point bloquant. Il reste deux points mineurs (m1 et m2, plus bas).

## Ce que j'ai vérifié moi-même

### Historique

- 61 commits dans `main..HEAD`, 112 fichiers modifiés.
- Depuis la revue précédente sont arrivés :
  - `6d0df2a` : `dwm.ouvert` gardé lors d'une indisponibilité passagère ;
  - `e69a932` : note de session finie réalisable, et retirée après la reconnexion ;
  - `7f0de91` et `3bc02c2` : §17.10.2 et commentaire de l'écouteur d'oubli ;
  - `50b11bc` : empreintes et chiffres des tests.

### Tests (PHP 8.5.4)

- `php tests/run.php` : **131 réussis, 0 échec, 41 ignorés**. Les ignorés sont les scénarios MariaDB : l'atelier n'a pas de base.
- Les mêmes scénarios tournent aussi avec les doubles en mémoire et le vrai routeur.
- `npm test` : **683 réussis** dans 31 fichiers.

### Compilation et livraison

- **Compilation** : `vite build` dans un dossier temporaire donne un résultat identique à `public/`. Seuls `.htaccess`, `.user.ini`, `api/`, `install.php` et `robots.txt` sont propres à `public/`, ce qui est normal.
- **Contrôle de livraison** : `scripts/controle-livraison.sh docs/avancement/lot-5.md` affiche **CONTRÔLE FINAL RÉUSSI**.
- **Contenu des archives v0.5.0**, comparé fichier par fichier au dépôt :
  - les seules différences sont dans `vendor/composer/*` : c'est l'installation sans les outils de développement, ce qui est normal ;
  - l'archive de mise à jour ne contient ni `install.php`, ni `config.local.php`, ni `storage/`, ni `docs/`, ni `tests/` ;
  - l'archive complète contient `storage/.htaccess` et `storage/.gitkeep` seulement.

### Secrets

- Aucun secret dans le diff.
- `config.local.php`, `storage/*` et `dist/` sont ignorés par git.

### Schéma

- `schema_version: 2`.
- Uniquement des `CREATE TABLE IF NOT EXISTS` et `CREATE INDEX IF NOT EXISTS`, avec `ON DELETE CASCADE` depuis `users`.
- Ni `DROP` ni `TRUNCATE`.
- J'ai relu à la main tout le SQL des dépôts PDO, qui n'a jamais tourné sur une vraie base :
  - pas de paramètre nommé réutilisé (indispensable avec `EMULATE_PREPARES=false`) ;
  - binaires liés en `PARAM_LOB` ;
  - entiers convertis à la lecture ;
  - `FOR UPDATE` placé dans une transaction.

### Serveur

- **Garde** : contrôle `Content-Type` puis origine, puis session et jeton CSRF. Sur une lecture, la session est fermée tout de suite pour libérer son verrou.
- **Codes de réponse** : 401 sans session, 403 sans jeton, réponse `{ok, data|error}` avec des messages en français.
- **Limites** : l'essai de connexion est réservé avant de vérifier le mot de passe, donc des requêtes simultanées ne contournent pas la limite. Le 5ᵉ échec répond déjà 429, et la 6ᵉ tentative aussi.
- **Inscription** : limitée par IP, et le champ piège est compté dans la limite.
- **Mots de passe** : Argon2id 64 Mio (repli bcrypt avec pré-hachage). Le changement exige l'ancien mot de passe, régénère la session et incrémente `auth_version`.
- **Cookie de session** : `HttpOnly`, `SameSite=Strict`, chemin de base, `Secure` en HTTPS.
- **Webhooks** :
  - stockés avec `secretbox`, un nonce par lien et un `url_lookup` (sous-clé 1) ;
  - la liste ne renvoie que `hint` ;
  - le lien complet ne sort que par `webhook-lien` (POST, CSRF, `no-store`, `Pragma`), avec 404 pour un autre compte ;
  - quota vérifié sous verrou.
- **Sans clé de chiffrement** : 503 en français (`missing` ou `mismatch`), et aucune clé n'est générée.
- **Messages** : liste blanche du brouillon v3 (aucun `webhookUrl` ni fichier), 64 Ko au plus, quota 200, isolation par `user_id` sur chaque requête.
- **Export** : JSON lisible en pièce jointe, avec `url_unavailable` quand la clé manque.

### Interface

- **Lien complet** : il ne vit que dans `destination.js` (`shallowRef` du module). L'écran d'envoi n'affiche que `…indice`, et le champ d'ajout est vidé après usage.
- **Client API** : adresses relatives `api/index.php?route=…`, `X-CSRF-Token` envoyé, rejeu unique après « 403 puis moi », et aucun rejeu si le compte a changé.
- **Routes** : `#/editeur` et `#/envoi` sont intacts, et toute adresse inconnue mène à l'éditeur.
- **Ressources** : aucun `v-html`, aucune ressource tierce dans `index.html`.
- **Corrections récentes** : la logique d'oubli (volontaire, session finie, indisponibilité passagère) correspond maintenant mot pour mot au §17.10.2, et les trois mineurs de la revue précédente sont corrigés et testés.

### Documents

- `INSTALLATION.md` : mise à jour depuis la v0.4 (export phpMyAdmin, copie de `config.local.php`, passage 1 → 2 automatique).
- `docs/securite.md` : §10 consacré au lot 5, et tableau §9.
- `docs/avancement/lot-5.md` : la migration MariaDB y est signalée explicitement « NON VÉRIFIÉE » dans l'atelier.
- Guide v0.5 : 23 étapes, qui couvrent les critères 12, 14, 15 et 16 avec les résultats attendus. Le critère 13 n'y est vérifié qu'à l'écran (voir m2).

## Conformité aux tâches

| Tâche | Verdict |
|---|---|
| Architecture du lot 5 | Conforme (§17, 12 points tranchés, SQL rejouable, table des routes, §16-1 réglé) |
| Serveur : comptes, sessions, CSRF, limites | Conforme (scénarios MariaDB non joués dans l'atelier, et c'est signalé) |
| Serveur : webhooks chiffrés, messages, quotas | Conforme |
| Interface : comptes et thème | Conforme |
| Interface : bibliothèque et choix du webhook | Conforme |
| Durcissement et documentation de la sécurité | Conforme |
| Livraison v0.5.0 | Conforme (contrôle réussi, archives identiques au dépôt) |
| Tâches sans critère écrit (AppKey, oublis involontaires, critère 14, accessibilité, courses, relecture au retour, notes, archives…) | Faites et testées |

## Points mineurs

### m1. Commentaire périmé dans `WebhookCipher`

- **Où** : `src/Security/WebhookCipher.php:8`.
- **Ce qu'il dit** : « Seul le déchiffrement sert au lot courant (export) ; le chiffrement est là pour que la tâche suivante n'ait qu'à l'utiliser. »
- **Pourquoi c'est faux** : `encrypt()` est utilisé par `webhook-ajout`, et `decrypt()` par `webhook-lien` comme par l'export. Le commentaire induit en erreur sur ce qui manipule le lien en clair.

### m2. Le guide ne vérifie pas le critère 13 « en base »

- **Ce que dit le critère 13** : le lien ne doit apparaître ni en entier à l'écran, ni **en clair dans la base de données**.
- **Ce que vérifie le guide** : l'étape 6 contrôle l'écran seulement. Aucune étape ne fait regarder la table `webhooks` dans phpMyAdmin.
- **Pourquoi c'est utile** : c'est la seule preuve sur une vraie base, puisque les scénarios MariaDB n'ont pas tourné dans l'atelier.

## Remarque sans correction demandée

`docs/recette/lot-6-revue.md` porte le titre « version 6 », alors que le commit `ecbac59` annonce une « version 7 ». Il liste encore m1 à m3 comme ouverts, alors qu'ils sont corrigés. C'est un instantané de revue : MilForge le remplacera.
