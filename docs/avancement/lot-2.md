# Point d'avancement — lot 2 (v0.2)

*11 décembre 2026*

## Ce qui est fait

- **Les thèmes** : Automatique, Clair et Sombre, retrouvés à chaque visite, sans éclair blanc au chargement.
- **L'éditeur de texte** : une barre d'outils (style, titres, listes, code, lien masqué) et un aperçu en direct. Le texte est affiché sans jamais exécuter de code saisi.
- **L'aperçu façon Discord** : clair ou sombre, au choix, sans changer le thème du site.
- **Le webhook** : vérification du lien (faux lien, webhook supprimé, lien valide avec son nom et son avatar), nom et avatar personnalisés, bouton « Reprendre ».
- **Les compteurs de limites** : en rouge quand c'est trop long, avec un bouton d'envoi grisé et expliqué.
- **L'envoi par lien collé** : le navigateur parle directement à Discord. `@everyone` et les autres mentions ne notifient personne.
- **Le brouillon** : gardé sur l'appareil. Le lien du webhook, lui, n'est volontairement pas gardé.
- **« Nouveau message »** avec confirmation, et deux colonnes sur tablette et ordinateur.
- **Version 0.2.0** affichée en bas de page.
- **Les deux archives v0.2.0**, construites et contrôlées : ni `docs/`, ni `tests/`, ni `frontend/`, ni configuration locale ; pas de `install.php` dans l'archive de mise à jour.
- **Les documents** : `INSTALLATION.md` (avec « Mettre à jour depuis la v0.1 ») et `docs/livraisons/v0.2-guide-de-test.md`.

### Tests automatiques (résultats réels)

- **Site (PHP 8.5.4)** : 31 réussis, 0 échec, 2 ignorés. Les deux ignorés rejouent le schéma sur une vraie base : l'atelier n'a pas de base de données.
- **Interface (tests automatiques)** : 184 réussis, 0 échec, 0 ignoré (11 fichiers de tests).

### Contrôles avant livraison

- Le fichier de la base de données n'a pas changé dans ce lot : il peut être rejoué sans risque.
- Le dossier mis en ligne ne contient ni page de démonstration, ni fichier de développement.
- Le texte saisi n'est jamais interprété comme du code, il n'y a aucun message de débogage et aucun mot de passe ni clé dans le dépôt.
- Le site ne contacte que `discord.com` et `cdn.discordapp.com`. Il reste trois adresses qui ne provoquent aucun échange sur Internet : deux sont purement techniques (l'une est un lien d'aide intégré à l'outil qui construit l'interface), la troisième est un exemple affiché à l'écran (`exemple.fr`).
- Le thème choisi est appliqué avant l'affichage de la page, ce qui évite l'éclair blanc.

### Pied de page et barre collante

Sur téléphone, le bas de page (mention « Service non affilié… » et numéro de version) reste lisible au-dessus de la barre d'envoi, sur l'éditeur comme sur l'écran d'envoi. Sur tablette et ordinateur, l'éditeur n'a pas de marge en trop en bas. Cette place réservée est prévue dans la feuille de style et couverte par un test automatique. Le contrôle visuel dans un vrai navigateur (de 320 à 1 440 px de large, sans défilement horizontal) n'a pas pu être fait dans l'atelier : il figure plus bas dans « Pas pu être vérifié ».

### Pas pu être vérifié

- **L'envoi réel vers Discord** : pas de webhook de test dans l'atelier. Les envois sont testés avec un Discord simulé.
- **L'installation et la mise à jour sur un vrai compte o2switch.**
- **Les deux tests sur vraie base de données** (voir plus haut).
- **Le rendu sur un vrai téléphone**, et le contrôle visuel du bas de page au-dessus de la barre d'envoi (de 320 à 1 440 px de large) : aucun navigateur n'a été utilisé pour le voir.
- **Le contrôle visuel de l'éditeur v0.2 dans un navigateur** (de 320 à 1 440 px : pas de défilement horizontal, cibles de 44 px, contrastes, aperçu et écran d'envoi) : il n'a pas été fait. Chromium ne démarre pas dans l'atelier (il manque `libglib-2.0`). Les contrôles en navigateur décrits dans la charte (§7.4) portent sur la page de démonstration (`frontend/demo-styles.html`) et sur la page d'accueil de la v0.1, pas sur l'éditeur. Pour l'éditeur, on a seulement lu la feuille de style et lancé les tests automatiques.

## Ce qui reste

- **Lot 3 (v0.3)** : embeds complets et aperçu fidèle ; site utilisable sans compte.
- **Lot 4 (v0.4)** : fichiers, mentions, dates, options d'envoi.
- **Lot 5 (v0.5)** : comptes, webhooks et messages enregistrés.
- **Lot 6 (v0.6)** : messages suivis (déclaration, rechargement, modification seule).
- **Lot 7 (v1.0)** : pages légales et version finale, prête pour la recette.

## Blocages éventuels

- **Maquettes : la grille `docs/maquettes/validation.md` n'est toujours pas remplie.** Elle est attendue. Merci de la remplir et de la renvoyer.
- Aucun autre blocage.

## Ce que l'on attend de toi

1. **Installer la v0.2 sur le site de test et suivre le guide** `docs/livraisons/v0.2-guide-de-test.md` — *non bloquant.*
2. **Rappel : tester avec un vrai webhook** — *non bloquant.* Rien dans `docs/` ne montre que ce test a été fait. Le guide v0.2 (lignes 12 à 18) le fait pour toi, dans un salon de test. Dis-nous si l'envoi marche. Sinon, nous ferons passer les envois par notre serveur.
3. **Remplir la grille des maquettes** (`docs/maquettes/validation.md`).

## Comment tester la v0.2

MilForge t'envoie ces fichiers :

- Installation complète : `discord-webhook-messages-v0.2.0.zip`
  - empreinte : `discord-webhook-messages-v0.2.0.zip.sha256`
  - `c2dfa8b8ff475e286e5bdace3216601a9af54234b1143c023e0b22e9cb28fcaa`
- Mise à jour depuis la v0.1 : `discord-webhook-messages-v0.2.0-mise-a-jour.zip`
  - empreinte : `discord-webhook-messages-v0.2.0-mise-a-jour.zip.sha256`
  - `faf2b84d4db0dff323a718b162893ea929abfa23adfa844ddf9f45505870ac00`

Mode d'emploi : `INSTALLATION.md`. Si la v0.1 est déjà installée, envoie seulement l'archive de mise à jour, sans relancer `install.php`.
