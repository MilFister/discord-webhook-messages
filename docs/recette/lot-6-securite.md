# Audit de sécurité — lot 6 « Lot 5 — Comptes, webhooks et messages enregistrés (v0.5) »

**Ce que j'ai audité** : `git diff main...HEAD` (112 fichiers) et les fichiers voisins utiles : `.htaccess` racine et `public/`, `storage/`, `config/config.example.php`, `Config`, `Services`.
**Ce que j'ai lancé** : `php tests/run.php` sous PHP 8.5.4 donne **131 réussis, 0 échec, 41 ignorés**. Les tests ignorés demandent MariaDB, absente de l'atelier. `npm audit --omit=dev` donne **0 vulnérabilité**.

**Verdict : sûr.** Je n'ai trouvé aucun problème grave, moyen ou faible.

---

## 1. Injections SQL — rien à signaler
- Toutes les requêtes des dépôts PDO sont **préparées et paramétrées** : `PdoUserRepository`, `PdoWebhookRepository`, `PdoMessageRepository` et `PdoAttemptRepository`. Seule exception, `SELECT ... FROM webhooks LIMIT 1` dans `AppKey::ensure`, une requête fixe sans aucune entrée.
- La seule concaténation est `self::COLUMNS`, une constante.
- Les données binaires (texte chiffré, nonce, lookup, IP hachée) sont liées en `PDO::PARAM_LOB`.
- Toutes les requêtes sur des ressources filtrent sur `user_id = :u` : on ne peut pas lire la ressource d'un autre compte. Une ressource d'autrui répond 404.
- Les identifiants doivent être des entiers JSON strictement positifs (`Ids::from`). Dans une URL, seuls les chiffres sont acceptés (`Ids::fromQuery`).
- Le nom de route est filtré par `^[a-z0-9-]{1,40}$` puis comparé à une liste fermée.

## 2. XSS — rien à signaler
- Aucun `v-html`, `innerHTML` ni `document.write` dans `frontend/src`.
- Les liens d'embed passent par `lienSur()`, qui n'accepte que `http(s)`, avec `rel="noopener noreferrer nofollow"`.
- Le contenu d'un message enregistré est filtré par une **liste blanche stricte** (`MessageContent::normalize`) : clés connues, types vérifiés, UTF-8 valide, 64 Ko au plus. Les clés `webhookUrl` et fichiers sont refusées.
- Les noms sont nettoyés : caractères de contrôle retirés, 1 à 80 caractères.
- La CSP des fichiers statiques n'autorise ni `unsafe-inline` ni `unsafe-eval`. Les réponses d'API portent leurs propres en-têtes (`SecurityHeaders::sendForApi`).
- L'export est envoyé en `Content-Disposition: attachment`. Le nom du fichier vient de l'identifiant, limité à l'ASCII `[A-Za-z0-9-]` : impossible d'y injecter un en-tête.

## 3. CSRF — rien à signaler
- Tout POST protégé doit être en **`application/json`**, sinon 415. Un formulaire d'un autre site ne peut donc pas l'envoyer sans requête préalable CORS, et aucune CORS n'est ouverte.
- **Contrôle d'origine** (`Csrf::originAllowed`) : `Sec-Fetch-Site`, quand il est présent, doit valoir `same-origin`, et `Origin` doit correspondre à l'hôte. `X-Forwarded-Host` est pris en compte pour le proxy de l'aperçu. Un navigateur ne peut pas forger cet en-tête vers un autre site sans requête préalable.
- **Jeton de session** `X-CSRF-Token` (64 caractères hexadécimaux, comparé avec `hash_equals`) exigé sur tous les POST connectés. La déconnexion l'exige aussi quand une session existe. Il est renouvelé à la connexion et au changement de mot de passe.
- Côté client, le jeton n'est gardé qu'**en mémoire**, jamais dans `localStorage`.
- Cookie `SameSite=Strict`.

## 4. Sessions — rien à signaler
- Cookie `dwm_session` : `HttpOnly`, `SameSite=Strict`, `Secure` en HTTPS. Son chemin vient du chemin de base, ou de `/` si le site a été déplacé.
- `session.use_strict_mode=1`, cookies seuls (`use_only_cookies=1`), pas d'identifiant de session dans l'URL (`use_trans_sid=0`). L'identifiant du cookie est vérifié par une expression régulière avant `session_start()`.
- **Pas de fixation de session** : l'identifiant est régénéré (`session_regenerate_id(true)`) à la connexion, à l'inscription et au changement de mot de passe.
- Expiration après 30 jours d'inactivité et après 90 jours au total.
- `auth_version` augmente quand le mot de passe change : toutes les autres sessions tombent. Après la suppression du compte, les sessions restantes répondent « session finie ».
- Les fichiers de session sont dans `storage/sessions/`, en 0700, avec un `.htaccess` qui refuse tout accès. Aucune session n'est créée pour un visiteur anonyme.

## 5. Mots de passe et limites d'abus — rien à signaler
- Hachage **Argon2id** (64 Mio, t=4), avec repli bcrypt coût 12 et pré-hachage HMAC (pas de troncature à 72 octets). Les anciens hachages sont refaits à la connexion.
- 10 à 128 caractères, aucune coupure des espaces, différent de l'identifiant. Au-delà de 1 024 octets, le mot de passe est refusé sans calcul.
- **Pas d'énumération à la connexion** : un identifiant inconnu et un mauvais mot de passe donnent la même réponse. Pour un identifiant inconnu, un **hachage factice du même algorithme** est vérifié, pour que la durée soit la même.
- **Limites** : 5 échecs par quart d'heure, comptés par identifiant **et** par IP. L'essai est noté avant la vérification, ce qui empêche de dépasser la limite avec des requêtes simultanées. 5 inscriptions par IP sur 24 h, plus un champ piège.
- Les IP sont hachées avec une sous-clé dérivée (IPv6 en /64) et purgées après 24 à 48 h. `X-Forwarded-For` est ignoré.
- Le changement de mot de passe et la suppression du compte exigent le mot de passe actuel, soumis aux mêmes limites.
- Aucun mot de passe, jeton ni lien n'est journalisé : seuls la classe de l'exception et sa position le sont.

## 6. Webhooks et secrets — rien à signaler
- Les liens sont chiffrés avec `sodium_crypto_secretbox`, avec un nonce aléatoire. Les doublons sont détectés par un BLAKE2b à clé dérivée, sans déchiffrer. Seuls les 4 derniers caractères du lien sont affichés.
- La liste ne renvoie **jamais** le lien. `webhook-lien` est une route POST, réservée au propriétaire, en `no-store`.
- Le serveur ne contacte jamais Discord (pas de SSRF). Les liens sont validés sur une liste fermée d'hôtes Discord.
- La clé de chiffrement n'est jamais générée par l'API. Sa copie de secours `storage/app-key.php` est écrite en 0600, sans jamais écraser une copie existante, et est protégée par `.htaccess` et `.gitignore`.
- **Aucun secret dans le dépôt** :
  - `config.example.php` ne contient que des valeurs vides ou factices ;
  - `config.local.php`, `.env*` et `storage/*` sont ignorés par git ;
  - les seuls mots de passe et liens de webhook trouvés dans le diff sont des valeurs de test factices, dans `tests/`.
- La base est lue par `getenv()` (DB_HOST, DB_NAME, DB_USER, DB_PASSWORD), conformément au cadre.

## 7. Fichiers exposés et droits — rien à signaler
- `public/.htaccess` refuse les fichiers cachés et les extensions sensibles (`sql`, `md`, `lock`, `json`, `map`, `sh`…). Seuls `index.php` et `install.php` sont des scripts PHP publics.
- Le `.htaccess` racine (montage de repli) refuse `src`, `config`, `database`, `storage`, `vendor`, `frontend`, `tests` et `docs`. Sans `mod_rewrite`, il refuse tout.
- `storage/`, `config/` et `database/` ont chacun leur `.htaccess` qui refuse tout accès.
- Les nouvelles sondes `tests/php/Fixtures/*.php` restent dans `tests/`, qui ne part pas chez l'hébergeur.
- Les écritures du lot (sessions, contrôle de la clé) ne touchent ni `storage/` des visiteurs, ni `public/uploads/`.

## 8. Dépendances — rien à signaler
- PHP : aucune bibliothèque tierce (seulement des extensions : json, pdo, pdo_mysql, sodium). `composer.lock` est suivi et `vendor/` ignoré.
- Interface : `npm audit --omit=dev` donne **0 vulnérabilité**. Le lot ne change que le numéro de version dans `package.json`.

## 9. Remarques sans correction demandée
Ces trois points sont des choix documentés et assumés ; je ne les compte pas comme problèmes :
- **Blocage par identifiant** : n'importe qui peut bloquer la connexion d'un compte pendant 15 minutes en tapant 5 mauvais mots de passe. C'est le prix du critère 15 du cahier des charges, documenté au § 17.5. Les données ne sont pas touchées.
- **Énumération par l'inscription** : la route d'inscription dit si un identifiant est pris, avant de compter l'inscription dans la limite. C'est une exception assumée (`docs/securite.md`, § 10.4) : le message le dit de toute façon, et cela évite un calcul Argon2id à chaque essai.
- **Aperçu MilForge** : les projets de l'aperçu partagent la même origine, chacun sous son sous-dossier. Le chemin du cookie les sépare, mais pas le contrôle d'origine. Cela ne concerne que l'environnement d'aperçu, contrôlé par MilForge, et pas la production o2switch.
