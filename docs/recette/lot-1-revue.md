# Revue du lot 1 — « Lot 0 — Tests navigateur, socle et install.php (v0.1) »

Branche `lot-1-lot-0-tests-navigateur-socle-et-install` : 17 commits, 66 fichiers. J'ai tout vérifié dans un clone placé sous `/tmp`, avec PHP 8.5.4. Je n'ai modifié aucun fichier du dépôt.

## Vérifications faites

| Critère | Résultat |
|---|---|
| `composer validate`, `composer.lock` | ✅ |
| `php -l` sur tous les fichiers PHP suivis, `config.example.php` compris | ✅ aucune erreur |
| `php tests/run.php` | ✅ **30 réussis, 0 échec, 2 ignorés** (rejeu du schéma et `ensureUpToDate` sur une vraie base : aucune base dans l'atelier) |
| `npm ci && npm run build` | ✅ build identique au commit, `public/api/index.php` intact |
| `public/index.html` | ✅ aucun script en ligne, aucun chemin absolu, aucune URL externe ; `theme-init.js` chargé dans le `<head>` avant la feuille de style |
| `GET api/index.php?route=etat`, à la racine et sous `/projet/` | ✅ HTTP 200, version 0.1.0, `base` « non configurée » ; la version de PHP n'est plus exposée ; route inconnue → 404 JSON ; CSP `default-src 'none'` et `no-store` |
| `Config` : `DB_*` prioritaires ; `DB_NAME` sans `DB_USER` → « non configurée » | ✅ prouvé par `ConfigTest` |
| `schema.sql` | ✅ idempotent, `schema_version: 1`, crée `settings` |
| install.php : étape 1 | ✅ PHP, pdo_mysql, sodium, droits d'écriture, HTTPS, avec une explication chacun ; l'état est aussi donné en texte masqué (« Correct », « Avertissement », « Bloquant ») ; l'indicateur d'étapes a `role="img"` |
| install.php : faux accès à la base | ✅ message clair en français (« Le serveur de base de données ne répond pas… ») ; aucun identifiant ni trace PHP ; journal expurgé ; hôte distant refusé |
| install.php : verrou | ✅ GET et POST → 403 « Installation déjà effectuée », sans formulaire |
| Jeton CSRF | ✅ sur chaque formulaire, vérifié par `hash_equals` |
| `bash scripts/construire-archive.sh` | ✅ deux ZIP et deux `.sha256`, empreintes valides |
| Contenu de l'archive complète | ✅ conforme : ni `docs/`, ni `tests/`, ni `frontend/`, ni `.git`, ni configuration locale, ni verrou |
| Archive de mise à jour | ✅ ni `install.php`, ni configuration locale, ni `storage/` |
| Archive décompressée et servie par `php -S` | ✅ accueil en 200, API en 0.1.0 |
| `verifier-exposition.sh` | ✅ exécutable ; avec `php -S`, les chemins renvoyés vers l'accueil sont signalés « non exposé » (les échecs restants sont normaux sans Apache) |
| Page de test Discord | ✅ JavaScript sans erreur de syntaxe ; aucun `DELETE` ni `localStorage` ; lien en champ mot de passe, jeton masqué ; `thread_id` géré ; 5 étapes |
| `verifier-cors.sh` | ✅ exécutable ; affiche le code HTTP et les `Access-Control-*` |
| Rapport Discord et point d'avancement | ✅ un seul statut, « À confirmer », pour chaque opération ; même décision sur le plan B dans les deux documents ; marche à suivre réalisable (ordinateur, fichier ouvert d'un double-clic, origine `null` vérifiée) ; chaque demande dit si elle est bloquante ; la réception de l'archive est expliquée |
| Réinstallation, mise à jour automatique du schéma | ✅ rubrique « Réinstaller un site de test » dans `INSTALLATION.md` ; `SchemaMigrator::ensureUpToDate()` appelé par la route « etat », sous verrou MariaDB |
| Secrets | ✅ aucun lien de webhook réel, aucune clé ni mot de passe dans les fichiers suivis |

Limite : sans navigateur sans interface ni MariaDB dans l'atelier, deux points n'ont été vérifiés qu'en lisant le code :
- l'installation complète, des étapes 3 à 6 ;
- l'absence de flash de thème et de violation de CSP.

Le code est cohérent sur ces deux points.

## Points bloquants

Aucun.

## Points mineurs

1. **Point d'avancement : nombre de tests périmé.** `docs/avancement/lot-0.md` annonce « 29 réussis, 0 échec. Un test est sauté ». Le résultat réel est 30 réussis et 2 ignorés : deux tests ont été ajoutés depuis.
2. **`docs/architecture.md` cite encore des éléments qui n'existent pas** :
   - `App\Version` / `Version.php`, `App\Http\Kernel::handleApi()`, `App\Http\Routes` (§2, §6.2) ;
   - `App\Database\Connection` (§6.5) ;
   - `Requirements` et `InstallState` (§2), et §8.4 qui présente `InstallState::isInstalled()` comme « la seule fonction qui décide » ;
   - `frontend/static/assets/theme-init.js` (le fichier réel est `frontend/static/theme-init.js`, copié dans `public/theme-init.js`, pas dans `assets/`) ;
   - `fetch('api/?route=etat')` (le code appelle `api/index.php?route=etat`) ;
   - « Droits 0640 » (§3.4 ; le code applique 0600).

   §3 affirme aussi qu'« aucun autre code ne lit `getenv()` » que `Config`. Or `Installer::dbFromEnv()`, `Installer::readDbForm()` et `views/layout.php` lisent `DB_NAME` et `DB_HOST`.
3. **Étape 2 en mode environnement : serveur et nom de la base visibles par tous.** Avant l'installation, n'importe quel visiteur passe l'étape 1 et voit « Serveur : … — base : … » (`layout.php`, ligne 110). L'enjeu est faible, mais ces informations ne servent à rien à l'écran.
4. **Page de test Discord : résultats non annoncés.** Les zones `.res` apparaissent sans `aria-live` : un lecteur d'écran n'annonce pas le résultat d'une étape.
5. **Mise à jour : `.htaccess` écrasés.** L'archive de mise à jour remplace `public/.htaccess`. Une redirection HTTPS activée à la main (lignes à décommenter) est alors perdue sans avertissement, et `INSTALLATION.md` ne le signale pas.

## Bilan

Le lot est complet et soigné : défense en profondeur (`.htaccess`, en-têtes émis par PHP, auto-test d'exposition protégé contre le SSRF), verrou double, configuration écrite avec `var_export`, aucun secret. Les corrections de la revue précédente sont toutes faites. Je recommande de livrer, puis de traiter les cinq points mineurs ci-dessus.
