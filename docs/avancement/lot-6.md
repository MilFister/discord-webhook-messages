# Point d'avancement — lot 6 (v0.6)

*12 décembre 2026*

## Ce qui est fait

- **Les messages suivis, en modification seule** : on déclare un message déjà publié sur Discord (lien du message copié depuis Discord, ou identifiant, avec le webhook qui l'a posté, enregistré ou collé à la main). Le site le relit, montre un aperçu indicatif, puis le suit (100 au plus par compte).
- **Modification sur place** : le contenu (texte et embeds) est rechargé dans l'éditeur ; après confirmation avec un résumé « Ce qui change », le message est modifié **à sa place** sur Discord. Les pièces jointes déjà publiées sont conservées. Fils et posts de forum pris en charge (identifiant du fil).
- **Gestion de la liste** : renommer, **retirer de la liste** (ne touche pas au message sur Discord).
- **Aucun bouton de renvoi ni de suppression** sur un message suivi ; le code n'a ni envoi (POST) ni suppression (DELETE) pour un message suivi, et des tests le vérifient (voir « Vérifié »).
- **Sécurité** : liens de webhook des messages suivis chiffrés et jamais en clair ; un compte ne voit jamais les messages suivis d'un autre ; contenu relu rendu comme du texte ; politique de sécurité du contenu (CSP) ouverte juste pour la lecture et la modification vers discord.com. Voir `docs/securite.md` §11.
- **Version 0.6.0** affichée en bas de page (`VERSION`, `frontend/package.json`), interface reconstruite et commitée dans `public/`.
- **Les deux archives v0.6.0**, construites et contrôlées (voir plus bas).
- **La mise à jour depuis la v0.5** : décrite en français simple dans `INSTALLATION.md`.
- **Le guide de test** `docs/livraisons/v0.6-guide-de-test.md`, avec un vrai salon Discord de test.

## Vérifié

- **Contenu des archives** (listes des ZIP relues, `sha256sum -c` : OK) : l'archive de mise à jour ne contient ni `public/install.php`, ni `config/config.local.php`, ni `storage/`, ni `docs/`, `tests/`, `frontend/`, `scripts/`. `VERSION` y vaut `0.6.0` et `database/schema.sql` y est en version 3. L'archive complète contient `install.php` et seulement `storage/.gitkeep` et `storage/.htaccess`. Aucun fichier de `storage/` ni de `public/uploads/` n'est dans les archives, donc une mise à jour n'y touche jamais.
- **Schéma** : `schema.sql` rejouable (`CREATE TABLE IF NOT EXISTS`), en version 3 ; la table `tracked_messages` est ajoutée sans toucher aux tables existantes.
- **Garde-fous des messages suivis** (tests automatiques) : ni DELETE, ni POST vers un webhook, ni clé interdite dans la modification, lien jamais en clair, embeds de la modification en liste blanche, CSP, routes présentes dans les scripts d'exposition et d'aperçu.

- **Focus des boîtes de l'écran de modification** : à leur fermeture (Annuler, Échap, refus de Discord), les trois boîtes (confirmation de modification, rechargement depuis Discord, sortie sans enregistrer) rendent le focus au bouton ou au lien qui les a ouvertes, comme `EditeurMessage.vue`. Un test par boîte dans `ecrans-suivis.test.js` ; ils échouent sans le correctif.

- **Retouches de l'écran de modification et de la déclaration** : le drapeau de sortie par le bouton Retour est remis à zéro après « Annuler » (et à chaque nouvelle demande de sortie), si bien qu'une sortie ultérieure ne fait plus `history.back()` à tort ; le champ du lien de message ne renvoie vers « lien reconnu » (`aria-describedby`) que lorsque cet élément existe.

<!-- CHIFFRES:DEBUT -->
### Tests automatiques (résultats réels, après la dernière construction)

- **Site (PHP 8.5.4)** : 143 réussis, 0 échec, 56 ignorés. Les ignorés sont les scénarios qui demandent une vraie base MariaDB : l'atelier n'en a pas.
- **Interface (tests automatiques)** : 841 réussis, 0 échec, 0 ignoré (40 fichiers de tests).

### Empreintes des archives (SHA-256)

- Installation complète : `discord-webhook-messages-v0.6.0.zip` (230575 octets)
  - `4af74c88316f0176be6babbbc17271ca875bc6133c6a94dab02c7f2c0d8977be`
- Mise à jour : `discord-webhook-messages-v0.6.0-mise-a-jour.zip` (229693 octets)
  - `9419e457c2253a404b57347da0f0e6bba564b8a58ed36b4ea0f986ae6b5ab245`

Les fichiers `.sha256` correspondants sont dans `dist/` (non suivi par git).
<!-- CHIFFRES:FIN -->

## Pas pu être vérifié

L'atelier n'a **ni MariaDB, ni Apache, ni Discord, ni navigateur**. Donc :

- **Toute la lecture et la modification réelles** : jamais vues contre un vrai Discord. Les réponses de Discord sont simulées dans les tests. **Pas encore confirmé** : la lecture d'un message par un webhook, la modification (PATCH), la **conservation des pièces jointes**, le **fil** et le **post de forum**, et la forme de l'adresse d'une image d'embed issue d'une pièce jointe. Ces points restent « À confirmer » dans `docs/rapports/lot-0-tests-discord.md`.
- **Tout ce qui passe par la base** (migration de la version 2 à la version 3 sur une vraie base contenant des données, messages suivis, isolation entre comptes) : tests écrits mais **ignorés ici**.
- **Les scripts de sécurité contre un vrai serveur** : seulement contre `php -S`, sans Apache ni `.htaccess`.
- **Le rendu sur un vrai téléphone**, et la **mise à jour sur un vrai compte o2switch** (PHP 8.5).

## Écarts

- Aucun écart au cahier des charges connu. Si Discord refuse la lecture d'un message (message introuvable, fil introuvable, message d'un autre auteur), le site affiche une erreur en français et ne propose pas « Suivre sans vérification ». Ce bouton n'apparaît que si Discord est injoignable (problème de réseau) au moment de lire le message : la modification échouera alors avec un message clair si le message n'a pas été posté par ce webhook.
- Les **pages légales** n'existent toujours pas (lot 7).

## Ce qui reste

- **Lot 7 (v1.0)** : pages légales (conditions d'utilisation, politique de confidentialité) et version finale, prête pour la recette. Mise à jour du rapport Discord selon ton retour.

## Blocages éventuels

- Aucun blocage.

## Ce que l'on attend de toi

1. **Faire un export phpMyAdmin et garder une copie de `config/config.local.php`**, puis mettre à jour ton site de test (« Mettre à jour depuis la v0.5 » dans `INSTALLATION.md`) — *non bloquant, mais à faire avant.*
2. **Suivre le guide** `docs/livraisons/v0.6-guide-de-test.md` sur ton téléphone, **avec un vrai salon Discord de test** et un webhook de test (un fil et un post de forum si possible) — *non bloquant pour le lot 7, mais indispensable pour confirmer la lecture et la modification avec Discord.*
3. **Renvoyer le compte rendu sans le jeton du webhook**, puis **supprimer le webhook de test**.

## Comment tester la v0.6

<!-- EMPREINTES:DEBUT -->
- Installation complète : `discord-webhook-messages-v0.6.0.zip` (empreinte : `…zip.sha256`)
  - `4af74c88316f0176be6babbbc17271ca875bc6133c6a94dab02c7f2c0d8977be`
- Mise à jour : `discord-webhook-messages-v0.6.0-mise-a-jour.zip`
  - `9419e457c2253a404b57347da0f0e6bba564b8a58ed36b4ea0f986ae6b5ab245`
<!-- EMPREINTES:FIN -->

Mode d'emploi : `INSTALLATION.md`. Si la v0.5 est déjà installée, envoie seulement l'archive de mise à jour, sans relancer `install.php`.
