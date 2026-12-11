# Revue du lot 1 — « Lot 0 — Tests navigateur, socle et install.php (v0.1) »

Branche `lot-1-lot-0-tests-navigateur-socle-et-install` : 8 commits, 65 fichiers. Tout a été vérifié hors du dépôt, dans un clone placé sous `/tmp` ; aucun fichier du dépôt n'a été modifié.

## Ce que j'ai vérifié moi-même

| Critère | Résultat |
|---|---|
| `composer validate`, `composer.lock` présent | ✅ |
| `php -l` sur tous les fichiers PHP suivis (PHP 8.5.4) | ✅ aucune erreur |
| `php tests/run.php` | ✅ 29 réussis, 0 échec ; 1 ignoré (rejeu du schéma sur une vraie base, faute de base dans l'atelier) |
| `npm ci && npm run build` (dans le clone) | ✅ `public/` identique au commit : build reproductible, `public/api/index.php` intact |
| `public/index.html` | ✅ aucun script en ligne, aucun chemin absolu, aucune URL externe ; `theme-init.js` chargé avant la feuille de style |
| `GET api/index.php?route=etat` (racine et sous-dossier `/projet/`) | ✅ HTTP 200, `version` 0.1.0, `base` « non configurée » ; route inconnue → 404 JSON ; CSP fermée et `no-store` |
| Config : `DB_*` prioritaires sur `config.local.php` | ✅ prouvé par `ConfigTest` |
| `schema.sql` | ✅ idempotent, crée `settings` |
| `install.php` | ✅ textes et styles conformes à la maquette ; CSP à nonce ; cookie limité au chemin `/projet/`. Étape 1 complète. De faux accès à la base donnent un message clair en français, sans trace PHP ; le mot de passe n'apparaît ni à l'écran ni dans le journal. Jeton CSRF sur chaque formulaire. Verrou : 403 sans formulaire (testé) |
| `bash scripts/construire-archive.sh` | ✅ deux ZIP et leurs `.sha256`. Contenu conforme : ni `docs/`, ni `tests/`, ni `frontend/`, ni `.git`, ni configuration locale. L'archive de mise à jour ne contient ni `install.php` ni `storage/` |
| Archive décompressée puis servie par `php -S` | ✅ page d'accueil servie, API en 0.1.0 |
| Page de test Discord | ✅ aucune requête `DELETE`, pas de `localStorage`, jeton masqué partout (compte rendu compris), `thread_id` géré, 5 étapes présentes |
| `verifier-cors.sh` | ✅ exécutable ; affiche le code HTTP et les `Access-Control-*`. J'ai aussi testé l'origine `null` (page ouverte depuis un fichier) : Discord répond `Access-Control-Allow-Origin: null`, l'ouverture en fichier local fonctionne donc |
| Secrets | ✅ aucun lien de webhook, aucune clé ni longue chaîne base64 dans les fichiers suivis ; `config.example.php` ne contient que des valeurs factices |
| Contrastes (calculés) | ✅ textes ≥ 4,9:1 dans les deux thèmes ; bordures de champs ≥ 3:1 |
| Cibles tactiles | ✅ 44 px (sélecteur de thème, boutons, lien) |

Limite : je n'ai pas pu lancer de navigateur sans interface dans l'atelier (bibliothèques système manquantes). L'absence de flash de thème et l'absence de violation de CSP n'ont donc été vérifiées qu'en lisant le code. Le code est correct : le script anti-flash est bloquant dans le `<head>`, et le build ne contient ni script en ligne ni `eval`. `docs/securite.md` §7 indique un essai Chromium sur un banc Apache.

## Points bloquants

1. **install.php : l'état de chaque vérification n'est donné que par la couleur (accessibilité).** Les pastilles ✔ / ! / ✖ portent `aria-hidden="true"` et rien ne les remplace dans le texte. L'alerte dit « Un point est rouge : corrigez-le », ce qui est inutilisable sans la vue des couleurs (WCAG 1.4.1 et 1.1.1). Même problème pour l'auto-test d'exposition. De plus, l'indicateur d'étapes est un `div` avec `aria-label` mais sans rôle : l'étiquette n'est pas annoncée.
2. **Les consignes du test Discord ne sont pas réalisables telles quelles.** `docs/rapports/lot-0-tests-discord.md` propose trois façons d'ouvrir la page de test :
   - « via l'aperçu de MilForge » : faux, l'aperçu ne sert que `public/` et `tests/` n'y est pas ;
   - « directement depuis le fichier sur votre téléphone » : irréaliste ;
   - `php -S` : demande d'installer PHP, ce que le cahier des charges exclut pour MilFister.

   La seule voie qui marche (télécharger le fichier et l'ouvrir sur un ordinateur ; origine `null` acceptée par Discord, vérifié) n'est pas décrite. Or la confirmation de la décision sur le plan B dépend de ce test.

## Points mineurs

- Les statuts « Accepté côté CORS ; à confirmer » mélangent deux statuts. Le point d'avancement dit « accepté côté navigateur » : les deux formulations ne sont pas identiques.
- `INSTALLATION.md` (« si la base doit évoluer, elle est mise à jour automatiquement ») et `architecture.md` §7.3 (`SchemaRunner::ensureUpToDate()`) annoncent une mise à jour automatique du schéma qui n'existe pas. L'architecture cite aussi `App\Config\Config` et `App\Database\SchemaRunner`, deux classes absentes.
- La page verrouillée renvoie au mode d'emploi « pour réinstaller volontairement », mais `INSTALLATION.md` ne l'explique pas. La rubrique « Recommencer » oublie aussi de vider `settings`.
- Le point d'avancement renvoie à `dist/…zip`, un dossier de l'atelier que MilFister ne voit pas.
- `verifier-exposition.sh` signale à tort comme « exposés » des chemins qu'un serveur renvoie vers la page d'accueil (`php -S`, comme sur l'aperçu). `ExposureCheck` gère ce cas, le script non.
- L'API publique renvoie la version de PHP (`"php":"8.5"`) : information inutile pour l'interface. Avant l'installation, l'étape 2 montre à tout visiteur le serveur et le nom de la base.
- Config : si `DB_NAME` est défini sans `DB_USER`, la configuration revient en silence à `config.local.php`, alors que `architecture.md` §3.2 annonce « non configurée ».

## Bilan

Le travail est de bonne qualité : défense en profondeur (`.htaccess`, en-têtes émis par PHP, auto-test d'exposition, anti-SSRF), verrou double, base locale imposée et configuration écrite avec `var_export`. Restent les deux corrections bloquantes ci-dessus, toutes deux courtes.
