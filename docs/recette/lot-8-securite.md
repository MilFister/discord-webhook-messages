# Audit de sécurité — Lot 8 « Lot 7 — Légal, sécurité, version finale et recette (v1.0) »

**Conclusion : pas de problème de sécurité (ni grave, ni moyen, ni mineur).**

J'ai lu `git diff main...HEAD` (48 commits, 83 fichiers), puis vérifié les parties du dépôt qui y sont liées : le routeur, l'installeur, le schéma, les fichiers `.htaccess`, les scripts de livraison et les archives `dist/…v1.0.0*.zip`.

## 1. Injections SQL
- `PdoUserRepository::deleteInactiveBefore()` et `PdoSettingsRepository::claim()` utilisent des **requêtes préparées**, avec des paramètres nommés. Aucune concaténation de valeur externe dans le SQL.
- Dans `claim()`, la seule valeur ajoutée par concaténation est `'-' . $seconds . ' seconds'`. Elle passe dans `DateTimeImmutable::modify()`, pas dans le SQL, et `$seconds` est une constante entière.
- `INSERT IGNORE INTO settings` s'appuie sur la clé primaire `settings.name` du schéma. La réservation d'un créneau est donc atomique, même avec deux requêtes simultanées.
- `LegalController` passe par `Installation::getSetting()`, qui existait déjà et utilise une requête préparée.

## 2. XSS
- **Pages légales** (`EcranLegal.vue`, `TexteLegal.vue`, `legal/inline.js`) : le texte est découpé en segments, puis affiché avec les balises de Vue. Il n'y a **aucun `v-html` ni `innerHTML`** dans `frontend/src` (vérifié par recherche). Le nom de l'éditeur et l'adresse de contact, qui viennent de la base, sont affichés comme du texte.
- **Liens `mailto:`** : ils ne sont créés que si `adresseValide()` accepte l'adresse : caractères `[A-Za-z0-9._+-]`, un nom de domaine strict et 254 caractères au plus. Le serveur applique la même règle à la saisie (`Installer::CONTACT_PATTERN`). Il est donc impossible d'ajouter `?bcc=`, un `javascript:` ou un objet imposé. Une adresse plus ancienne, enregistrée avant cette règle, s'affiche comme simple texte.
- Dans l'installeur, la saisie est toujours échappée par `$e()`. Le nom de l'éditeur doit faire de 1 à 120 caractères, sans caractère de contrôle.
- Les liens qui s'ouvrent dans un nouvel onglet ont `rel="noopener"`.

## 3. CSRF
- La seule nouvelle route est `GET legal` (`Guard::PUBLIC`). Elle ne fait que lire, sans cookie ni CORS.
- Les deux purges sont lancées par `GET moi`. Elles n'acceptent **aucun paramètre** du visiteur et ne font qu'appliquer la durée de conservation prévue (24 mois pour les comptes, 90 jours pour les journaux). Elles tournent au plus une fois par 24 h (réservation atomique dans `settings`, fichier témoin pour les journaux). Un tiers peut seulement déclencher, un peu plus tôt, une purge qui aurait eu lieu de toute façon. Ce n'est pas une écriture forgée.
- Les protections des `POST` n'ont pas changé (JSON obligatoire, `Origin` et `Sec-Fetch-Site`, jeton `X-CSRF-Token`). `SecuriteComptesTest` vérifie automatiquement toutes les routes du routeur.

## 4. Secrets
- Recherche dans les lignes ajoutées : aucun vrai lien de webhook, mot de passe ou clé. On n'y trouve que des valeurs factices de test (`mdp_secret_xyz`, `tok`…).
- `.gitignore` exclut toujours `config/config.local.php`, `.env*`, `storage/*` et `vendor/`.
- Les tests vérifient que les journaux ne contiennent ni le message d'une exception PDO ni les accès à la base. Les nouvelles purges journalisent seulement `get_class($e)`, sans donnée personnelle.

## 5. Dépendances
- `composer audit` : aucun paquet de production (le `composer.lock` est vide de paquets).
- `npm audit` (dans `frontend/`, avec et sans les dépendances de développement) : **0 vulnérabilité**.
- `public/licences.txt` cite Vue 3.5.47 : c'est l'attribution exigée par la licence MIT, et cette version n'a pas de vulnérabilité connue.

## 6. Fichiers exposés et droits
- **Archives v1.0.0** : elles sont maintenant construites d'après une liste unique, `scripts/fichiers-livres.txt`. J'ai vérifié leur contenu : elles ne contiennent ni `docs/`, ni `tests/`, ni `frontend/`, ni `scripts/`, ni `config.local.php`, ni `.env`. `install.php` et `storage/` ne sont que dans l'archive d'installation complète. `controle-livraison.sh` refuse toute archive qui contient un fichier « en trop » par rapport au commit livré (HEAD).
- `INSTALLATION.md` est livré à la racine. Il est bloqué par le `FilesMatch` `.md` du `.htaccess` racine, et la réécriture vers `public/` aboutit à une 404.
- Les nouveaux journaux quotidiens `storage/logs/php-AAAA-MM-JJ.log` et le fichier témoin `.derniere-purge` sont dans `storage/`, que deux protections empêchent de servir : le `.htaccess` racine et `storage/.htaccess` (`Require all denied`). Le dossier est créé en `0750`.
- `LogPurger` n'efface que les fichiers dont le nom correspond strictement à `php-AAAA-MM(-JJ).log`. Aucun chemin ne vient du visiteur.
- **Fin du `noindex`** : l'en-tête `X-Robots-Tag` a été retiré de `public/.htaccess`, et PHP ne le pose plus en version 1.x. `robots.txt` exclut `api/` et `install.php`. L'installeur reste verrouillé une fois l'installation faite (`isInstalled` → page « locked »). Tous les autres en-têtes de sécurité restent en place (CSP, `X-Frame-Options`, `nosniff`, HSTS en HTTPS…).

## 7. Sessions et mots de passe
- Rien n'a changé dans `Authenticator`, `PasswordHasher` ou `PhpSessionStore`.
- La purge des comptes inactifs s'appuie sur la suppression en cascade (`ON DELETE CASCADE` sur `webhooks`, `messages` et `tracked_messages`). La session d'un compte supprimé n'est plus valable, puisque l'utilisateur n'est plus trouvé.
- `public/.user.ini` garde les réglages de session : `use_strict_mode`, `httponly` et `SameSite=Strict`.

## 8. Vérifications faites
- `php tests/run.php` (PHP 8.5.4) : **157 réussis, 0 échec, 61 ignorés**. Les tests ignorés demandent MariaDB, absente de l'atelier. Ils devront être confirmés sur l'aperçu.
- Le nouveau test `PagesLegalesTest` couvre la règle sur l'adresse de contact, les purges et la route `legal` sans base.

## Remarques sans gravité (aucune correction demandée)
- À chaque appel de `GET moi`, `claim()` lance un `UPDATE` qui ne modifie rien, puis un `INSERT IGNORE` qui échoue en silence, même quand la purge n'est pas due. C'est peu coûteux et sans effet sur la sécurité. On pourrait d'abord lire la valeur pour éviter ces deux écritures.
- Si l'horloge du serveur avançait brutalement de plusieurs années, la purge RGPD supprimerait des comptes à tort. C'est théorique chez o2switch, qui synchronise ses horloges (NTP), et cela ne demande pas de correction.
