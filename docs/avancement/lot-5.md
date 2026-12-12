# Point d'avancement — lot 5 (v0.5)

*12 décembre 2026*

## Ce qui est fait

- **Les comptes** : on crée un compte avec un identifiant et un mot de passe (pas d'e-mail), on se connecte, on se déconnecte. L'écran de création prévient qu'il n'y a **aucune récupération possible**. Le compte reste **facultatif** : l'éditeur marche toujours sans.
- **Les webhooks enregistrés** (50 au plus) : leur lien est **chiffré** sur le serveur et n'apparaît jamais en entier à l'écran (seulement le nom et « …a1b2 »). Le lien complet n'est rendu qu'à son propriétaire, au moment d'envoyer.
- **Les messages enregistrés** (200 au plus) : enregistrer, ouvrir, dupliquer, renommer, supprimer. Les fichiers joints ne sont pas enregistrés (c'est écrit à l'écran).
- **Envoyer un message enregistré vers un webhook choisi** dans la liste, ou vers un lien collé à la main (avec la case « Enregistrer ce webhook dans mes webhooks »).
- **Le thème suit le compte** : retrouvé sur tous les appareils.
- **La sécurité** : blocage de la connexion après 5 mauvais mots de passe (15 minutes), limite de 5 inscriptions par adresse et par jour, champ piège, protection contre la falsification des requêtes, un compte ne voit jamais les données d'un autre (testé).
- **Changer le mot de passe, exporter ses données** (fichier lisible, avec les liens en entier et un avertissement), **supprimer le compte** (tout est effacé ici, les messages déjà publiés sur Discord restent en place).
- **Version 0.5.0** affichée en bas de page.
- **Les deux archives v0.5.0**, construites et contrôlées (voir plus bas).
- **La mise à jour depuis la v0.4** : décrite en français simple dans `INSTALLATION.md`, avec un export phpMyAdmin conseillé avant.
- **Les documents** : `INSTALLATION.md`, `docs/livraisons/v0.5-guide-de-test.md`, et `docs/securite.md` (déjà à jour).

### Mise à jour depuis la v0.4 : ce qui a été vérifié

- **Contenu de l'archive de mise à jour** (liste du ZIP relue) : ni `public/install.php`, ni `config/config.local.php`, ni `storage/`, ni `docs/`, `tests/`, `frontend/`, `scripts/`. `VERSION` y vaut `0.5.0` et `database/schema.sql` y est en version 2. L'archive complète contient `install.php` et seulement les fichiers de protection de `storage/`.
- **Clé de chiffrement conservée** : l'archive ne contient pas `config.local.php`, donc elle ne peut pas l'écraser. Le site garde aussi une copie de secours de la clé dans `storage/app-key.php` (classe `App\Security\AppKey`, écrite au premier passage sur la route `etat` ou sur les comptes, droits 0600, jamais écrasée), que l'archive ne touche pas. Si `config.local.php` disparaît, `Config::load()` reprend cette copie ; si la clé change, le site répond `503 encryption_key_mismatch` au lieu de produire des liens illisibles. Vérifié par `tests/php/AppKeyTest.php` (sans base).
- **Schéma** : `database/schema.sql` ne contient que des `CREATE TABLE IF NOT EXISTS` et `CREATE INDEX IF NOT EXISTS` : aucune instruction ne modifie ni ne supprime `settings` (relu). Le passage de la version 1 à la version 2 se fait seul au premier appel de l'API (architecture §17.11).
- **Brouillon** : format inchangé depuis la v0.3, couvert par les tests de l'interface.
- **⚠ NON VÉRIFIÉ sur une vraie base** : l'atelier n'a **ni MariaDB ni variables `DB_*`**. Je n'ai donc pas pu rejouer `schema.sql` sur une base en version 1 contenant des réglages, ni constater que `schema_version` passe à 2 (le test `AccountTest : schéma v2 : rejoué deux fois, puis migration d'une base v1` est ignoré faute de base). À constater sur l'aperçu MilForge ou sur le site de test : étape 1 du guide.

### Tests automatiques (résultats réels, après la dernière construction)

- **Site (PHP 8.5.4)** : 119 réussis, 0 échec, 41 ignorés. Les 41 ignorés sont les scénarios qui demandent une vraie base MariaDB (comptes, webhooks, messages, schéma) : l'atelier n'en a pas.
- **Interface (tests automatiques)** : 603 réussis, 0 échec, 0 ignoré (29 fichiers de tests).

### Empreintes des archives (SHA-256)

- Installation complète : `discord-webhook-messages-v0.5.0.zip` (190 880 octets)
  - `07be07d57ba38fda8bbfae663e53e4805b508d6498a8acb4719736975a0cac0a`
- Mise à jour depuis la v0.4 : `discord-webhook-messages-v0.5.0-mise-a-jour.zip` (189 998 octets)
  - `e1f1277861e1ad8c09a17627924435801bea89c9c7bd7c663607858b58f50029`

Les fichiers `.sha256` correspondants sont dans `dist/` (non suivi par git).

### Pas pu être vérifié

Aucun navigateur, aucun Discord, aucune base MariaDB dans l'atelier. Donc :

- **Toute la partie qui passe par la base** (création de compte, webhooks, messages, blocage après 5 échecs, export, suppression, isolation entre comptes) est couverte par des tests écrits mais **ignorés ici** : ils n'ont pas tourné dans l'atelier.
- **Les scripts de sécurité contre un vrai serveur** : testés seulement contre `php -S` (site non installé), sans Apache ni `.htaccess`.
- **L'envoi réel vers Discord** d'un message enregistré.
- **Le rendu sur un vrai téléphone** et la connexion depuis un second appareil.
- **L'installation et la mise à jour sur un vrai compte o2switch** (PHP 8.5).

## Écarts

- Les **pages légales** (conditions d'utilisation, politique de confidentialité) n'existent pas encore : l'écran de création de compte le dit, sans lien mort. Elles arrivent au lot 7.
- La limite de connexion compte les échecs **par identifiant et par adresse IP**. Sur l'aperçu MilForge, tous les testeurs partagent la même adresse : 5 échecs, toutes personnes confondues, bloquent la connexion 15 minutes.
- Le chiffrement dépend de la clé de `config.local.php`. Une copie de secours est gardée dans `storage/app-key.php` par `AppKey` (architecture §17.6.1 et §17.11.3, qui règlent le point ouvert §16-1). Non vérifié sur une vraie base : l'écriture de l'empreinte `settings.app_key_id` (`INSERT IGNORE`) n'a pas été rejouée sans MariaDB, seule sa logique l'est (doubles).
- Un `INSTALLATION.md` modifié après un premier tour d'archives a obligé à **reconstruire** les archives : les empreintes ci-dessus sont celles de la dernière construction.

## Ce qui reste

- **Lot 6 (v0.6)** : messages suivis (déclaration, rechargement, modification seule).
- **Lot 7 (v1.0)** : pages légales et version finale, prête pour la recette.

## Blocages éventuels

- Aucun blocage.

## Ce que l'on attend de toi

1. **Faire un export phpMyAdmin et garder une copie de `config/config.local.php`**, puis mettre à jour ton site de test (voir « Mettre à jour depuis la v0.4 » dans `INSTALLATION.md`) — *non bloquant, mais à faire avant.*
2. **Suivre le guide** `docs/livraisons/v0.5-guide-de-test.md` sur ton téléphone, avec deux liens de webhook de test (deux salons) — *non bloquant.* Surtout : l'étape 1 (la base passe en version 2 sans perte), le blocage après 5 mauvais mots de passe, et la suppression du compte.

## Comment tester la v0.5

MilForge t'envoie ces fichiers :

- Installation complète : `discord-webhook-messages-v0.5.0.zip`
  - empreinte : `discord-webhook-messages-v0.5.0.zip.sha256`
  - `07be07d57ba38fda8bbfae663e53e4805b508d6498a8acb4719736975a0cac0a`
- Mise à jour depuis la v0.4 : `discord-webhook-messages-v0.5.0-mise-a-jour.zip`
  - empreinte : `discord-webhook-messages-v0.5.0-mise-a-jour.zip.sha256`
  - `e1f1277861e1ad8c09a17627924435801bea89c9c7bd7c663607858b58f50029`

Mode d'emploi : `INSTALLATION.md`. Si la v0.4 est déjà installée, envoie seulement l'archive de mise à jour, sans relancer `install.php`.
