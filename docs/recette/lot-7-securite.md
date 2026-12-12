# Audit de sécurité du lot 7 : « Lot 6 — Messages suivis, modification seule (v0.6) »

**Ce que j'ai examiné** : `git diff main...HEAD` (96 fichiers), plus les fichiers du dépôt dont dépend ce code : routeur `Api.php` et ses gardes, `Csrf`, `WebhookUrl`, `Name`, `Ids`, `SecurityHeaders` et `public/.htaccess` (CSP).

**Verdict : rien de grave, de moyen ni de faible.** Le lot peut passer.

---

## 1. Injections SQL : rien à signaler
- `PdoTrackedMessageRepository` n'utilise que des requêtes préparées avec paramètres nommés. Les types sont explicites (`PARAM_INT`, `PARAM_NULL`) et rien n'est concaténé : la constante `SELECT` est fixe, l'ordre de tri aussi.
- Les identifiants Discord sont validés deux fois. `DiscordId::clean` n'accepte qu'une chaîne de 17 à 20 chiffres (`\A…\z`, jamais un nombre JSON). En base, les colonnes sont en `ascii_bin`.
- `Ids::from` exige un entier positif. `Name::clean` vérifie l'UTF-8, retire les caractères de contrôle et limite le nom à 80 caractères.
- `database/schema.sql` reste rejouable : `CREATE TABLE IF NOT EXISTS` et `CREATE INDEX IF NOT EXISTS`. Les clés étrangères posent `ON DELETE CASCADE` sur l'utilisateur et `SET NULL` sur le webhook.

## 2. Contrôle d'accès (IDOR) : rien à signaler
- Les six nouvelles routes (`suivis`, `suivi-ajout`, `suivi-renommage`, `suivi-retrait`, `suivi-verification`, `suivi-lien`) passent toutes par `Guard::USER`.
- Chaque requête filtre sur `user_id`, celui de la session. Un suivi appartenant à quelqu'un d'autre renvoie le même 404 qu'un suivi absent.
- Les jointures vers `webhooks` ajoutent `w.user_id = t.user_id` : même avec une ligne incohérente en base, on ne peut pas lire le webhook d'un autre compte.
- À l'ajout avec un webhook enregistré, `webhooks->find($userId, …)` vérifie qu'il appartient bien à l'utilisateur. Un lien collé est cherché par `findByLookup($userId, …)`, puis enregistré au nom de l'utilisateur, dans la limite du quota.
- Les quotas (100 suivis, 50 webhooks) sont vérifiés dans une transaction, sous verrou `lockOwner`. Pas de course possible pour les dépasser.

## 3. CSRF : rien à signaler
- Toutes les nouvelles écritures sont en POST. Elles passent par `applyGuard` : contenu JSON obligatoire et contrôle `Csrf::originAllowed`.
- `tests/e2e/apercu.sh` ajoute `suivis` aux vérifications « refus sans session » et `no-store`.

## 4. XSS : rien à signaler
- Aucun `v-html`, `innerHTML`, `eval` ni `new Function` dans `frontend/src`.
- Le contenu lu sur Discord (texte, embeds, noms de pièces jointes, nom du webhook) est rendu par interpolation Vue ou par `TexteDiscord`, sans HTML brut.
- Les liens des embeds passent par `adresseHttp`/`adresseHttps` avant d'aller dans un `:href`.
- L'avatar n'est accepté que s'il correspond à `^[A-Za-z0-9_]+$`. Les identifiants de salon et de serveur doivent être des chiffres.
- Côté serveur, les réponses sont en JSON avec `CSP_API` (`default-src 'none'`). Le nom repris dans le message `tracked_exists` est celui de l'utilisateur lui-même, encodé en JSON.

## 5. Secrets et lien du webhook : rien à signaler
- Le lien collé est chiffré (`usableCipher()->encrypt`), puis effacé de la mémoire (`sodium_memzero`). La taille du chiffré est bornée à 512 octets.
- Le lien ne sort que par `suivi-lien` (POST, propriétaire seulement), avec `Cache-Control: no-store, private` et `Pragma: no-cache`. Il est relu par `WebhookUrl::parse` avant d'être renvoyé.
- En cas d'échec, `error_log` n'écrit que l'identifiant du suivi. Le routeur ne journalise que la classe et la ligne de l'exception.
- Côté client, le lien ne vit que dans une variable de module : non réactive, jamais exportée, jamais en `localStorage`. Elle est vidée en quittant l'écran, à la déconnexion et sur un 401.
- Le jeton est retiré des messages d'erreur de Discord (`premierMessageDiscord`). Les requêtes vers Discord partent en `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, `cache: 'no-store'`.
- Le PATCH n'envoie que `content`, `embeds` (liste blanche des champs) et `allowed_mentions: { parse: [] }`. Aucun champ inattendu ne peut partir. La méthode DELETE n'existe pas dans le module.
- L'export ajoute `tracked_messages` sans lien ni jeton.
- Aucun vrai secret dans le diff. Les liens présents dans les tests sont factices (`jeton-factice_…`, `OtherTOKEN-…`).

## 6. Dépendances : rien à signaler
- `composer audit --locked` : aucun paquet de production à auditer.
- `npm audit` (dans `frontend/`) : 0 vulnérabilité, en production comme en développement. Seule la version de `package.json` change (0.6.0).

## 7. Fichiers exposés, archives et scripts : rien à signaler
- Rien de nouveau dans `public/` en dehors des fichiers compilés (`assets/`, `index.html`).
- `construire-archive.sh` retire désormais `.githooks` des archives, et la vérification des ZIP le refuse.
- `livrer.sh` et `.githooks/pre-commit` ne servent qu'à l'atelier : ils ne partent pas chez l'hébergeur et ne manipulent aucun secret.
- `INSTALLATION.md` rappelle de garder `config/config.local.php`. La mise à jour ne contient ni `install.php`, ni `storage/`, ni la configuration.

## 8. Sessions et mots de passe
- Ce lot n'y touche pas. Les changements dans `AccountController` se limitent à l'ajout du quota des suivis dans `moi`.

---

## Remarques sans conséquence de sécurité (pas de correction demandée)
- `verified` (à l'ajout) et `suivi-verification` permettent au client de déclarer lui-même la date de dernière vérification. C'est une simple indication d'interface, limitée au compte de l'utilisateur, sans impact sur la sécurité.
- Dans `WebhookController::delete`, le comptage des suivis détachés se fait hors transaction. Au pire, le nombre affiché peut être faux d'une unité si deux requêtes se croisent. Aucune donnée n'est exposée.

## Vérifications lancées
- `php tests/run.php` : 143 réussis, 0 échec, 56 ignorés. Les tests ignorés demandent MariaDB, absent de l'atelier.
- `composer audit --locked` et `npm audit` : rien à signaler.
- Recherche de secrets dans le diff : seulement des liens factices.
- `tests/securite/verifier-exposition.sh` n'a pas été lancé : il demande l'adresse d'un site en ligne.
