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
- **Interface (tests automatiques)** : 153 réussis, 0 échec, 0 ignoré (9 fichiers de tests).

### Contrôles avant livraison

- `database/schema.sql` n'a pas changé dans ce lot : il reste rejouable.
- `public/` ne contient ni page de démonstration, ni fichier de développement.
- Le texte saisi n'est jamais interprété comme du code, aucun message de débogage, aucun secret dans le dépôt.
- Adresses externes dans l'interface compilée : seulement `discord.com` et `cdn.discordapp.com`. Il reste trois textes sans appel réseau : deux adresses purement techniques (identifiants de format, un lien d'aide intégré à la bibliothèque de l'interface), plus un exemple affiché à l'écran (`exemple.fr`).
- `theme-init.js` est chargé dans le `<head>` avant la feuille de style.

### Pied de page et barre collante

La réserve de place de la barre `.bar` est sur `.app` (après `.foot`), 190 px + `env(safe-area-inset-bottom)`. Contrôle manuel : à 320 px et 767 px, faire défiler jusqu'en bas de l'éditeur et de `#/envoi` (avec l'explication `.why` sur deux lignes) : « Service non affilié… » et « Version » restent lisibles au-dessus de la barre ; à partir de 768 px sur l'éditeur, aucune marge en trop ; aucun défilement horizontal de 320 à 1 440 px.

### Pas pu être vérifié

- **L'envoi réel vers Discord** : pas de webhook de test dans l'atelier. Les envois sont testés avec un Discord simulé.
- **L'installation et la mise à jour sur un vrai compte o2switch.**
- **Les deux tests sur vraie base de données** (voir plus haut).
- **Le rendu sur un vrai téléphone.**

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
  - `7664829c49164aa55ac0ade364524b0c645a5a9225a4ff8a3e62003bd390ac9e`
- Mise à jour depuis la v0.1 : `discord-webhook-messages-v0.2.0-mise-a-jour.zip`
  - empreinte : `discord-webhook-messages-v0.2.0-mise-a-jour.zip.sha256`
  - `f10e0984d2aff105a02b030cd45ea35bb33c2a1acda848734fb4446b54d85377`

Mode d'emploi : `INSTALLATION.md`. Si la v0.1 est déjà installée, envoie seulement l'archive de mise à jour, sans relancer `install.php`.
