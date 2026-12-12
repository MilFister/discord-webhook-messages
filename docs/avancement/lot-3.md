# Point d'avancement — lot 3 (v0.3)

*12 décembre 2026*

## Ce qui est fait

- **Les embeds complets** : jusqu'à 10 par message. Chacun a un titre (avec lien), une description, un auteur (nom, lien, icône), une miniature, une grande image, un pied de page et une date.
- **Les champs** : jusqu'à 25 par embed, avec la case « en ligne » pour les ranger côte à côte.
- **Les actions** : ajouter, dupliquer, monter, descendre et supprimer, pour les embeds comme pour les champs. La suppression d'un embed demande une confirmation, celle d'un champ propose « Annuler ».
- **Les couleurs** : sept pastilles et le sélecteur de couleur du téléphone.
- **Les limites** : le 11ᵉ embed et le 26ᵉ champ sont impossibles, avec une phrase qui l'explique. Au-delà de 6 000 caractères au total, le bouton d'envoi est grisé et expliqué.
- **L'aperçu fidèle** : les embeds sont dessinés comme Discord (barre de couleur, ordre des blocs, champs côte à côte, miniature, grande image, pied et date), en clair et en sombre.
- **L'envoi** : les embeds partent avec le message. Si Discord refuse, l'erreur dit quel embed et quel champ posent problème.
- **Le brouillon** : il garde maintenant aussi les embeds. Un brouillon de la v0.2 est repris tel quel, sans embed. « Nouveau message » efface le texte et les embeds, après confirmation.
- **Version 0.3.0** affichée en bas de page.
- **Les deux archives v0.3.0**, construites et contrôlées (voir plus bas).
- **Les documents** : `INSTALLATION.md` (avec « Mettre à jour depuis la v0.2 » et le chemin depuis la v0.1), `docs/livraisons/v0.3-guide-de-test.md`, et `docs/apercu-fidelite.md` pour les règles de rendu.
- **Une correction à la livraison** : un dossier de cache de l'outil de développement (`.vite/`) avait été enregistré par erreur dans le dépôt et se retrouvait dans les archives. Il est retiré et ignoré.
- **Dix corrections issues des revues croisées** :
  - Monter et Descendre, grisés aux bornes (premier ou dernier embed ou champ), expliquent maintenant pourquoi.
  - Les pastilles de couleur suivent l'ordre de la maquette et de la charte : Orange, Rouge, Jaune, Vert, Bleu, Violet, Gris.
  - La raison d'un envoi grisé est annoncée poliment aux lecteurs d'écran (`role=status` au lieu de `role=alert`).
  - Le préfixe « ✖ » est retiré des raisons globales des embeds.
  - Un auteur réduit à son icône (sans nom) n'est plus affiché dans l'aperçu.
  - Le commentaire du CSS d'aperçu et `docs/apercu-fidelite.md` (§10) indiquent le bon marquage de l'embed (`.ea` dans `.top3`).
  - Le guide de test est en accord avec l'interface.
  - La raison d'un envoi grisé est annoncée par une zone live permanente.
  - Un embed qui n'a qu'une date n'est plus dessiné dans l'aperçu.
  - Une phrase visible explique Monter et Descendre aux bornes.
- **La base de données ne change pas dans ce lot** : `database/schema.sql` est identique à celui de la v0.2.

### Tests automatiques (résultats réels)

- **Site (PHP 8.5.4)** : 31 réussis, 0 échec, 2 ignorés. Les deux ignorés rejouent le schéma sur une vraie base : l'atelier n'a pas de base de données.
- **Interface (tests automatiques)** : 375 réussis, 0 échec, 0 ignoré (18 fichiers de tests).

### Contrôles avant livraison

- Les archives ne contiennent ni `docs/`, ni `tests/`, ni `frontend/`, ni `scripts/`, ni configuration locale, ni dossier de cache, ni fichier de visiteur (`storage/` ne garde que ses fichiers de protection).
- L'archive de mise à jour ne contient ni `install.php`, ni `storage/`, ni configuration. L'archive complète contient `install.php`.
- Les deux archives contiennent l'interface compilée à jour (`public/`) et les dépendances du site sans les outils de développement.
- Le fichier de la base de données n'a pas changé.
- `INSTALLATION.md` ne renvoie vers aucun fichier absent des archives.
- Aucun mot de passe ni clé dans le dépôt.

### Pas pu être vérifié

- **Le rendu dans un vrai navigateur** : aucun navigateur ne tourne dans l'atelier. Ni l'aperçu des embeds, ni l'absence de défilement horizontal de 320 à 1 440 px, ni les deux thèmes n'ont été regardés à l'écran. Seules la structure et les styles sont couverts par les tests automatiques.
- **La comparaison avec Discord** : l'atelier n'a pas accès à Discord. Les 10 messages de référence sont vérifiés par test automatique (structure, ordre, rangées de champs, couleurs), mais personne ne les a comparés à un vrai salon. Quelques règles de rendu restent à confirmer (liste dans `docs/apercu-fidelite.md`, §12).
- **L'outil de comparaison** (`tests/navigateur/apercu-reference.html`) n'a pas pu être lancé faute de navigateur. Il n'est pas dans les archives.
- **L'envoi réel d'embeds vers Discord** : testé seulement avec un Discord simulé. Seul l'envoi de texte a été confirmé en vrai (le 11 décembre 2026).
- **Le rendu sur un vrai téléphone**, y compris le sélecteur de couleur et le champ de date.
- **L'installation et la mise à jour sur un vrai compte o2switch.**
- **Les deux tests sur vraie base de données** (voir plus haut).

## Ce qui reste

- **Lot 4 (v0.4)** : fichiers, mentions, dates, options d'envoi.
- **Lot 5 (v0.5)** : comptes, webhooks et messages enregistrés.
- **Lot 6 (v0.6)** : messages suivis (déclaration, rechargement, modification seule).
- **Lot 7 (v1.0)** : pages légales et version finale, prête pour la recette.

## Blocages éventuels

- Aucun blocage.

## Ce que l'on attend de toi

1. **Installer la v0.3 sur le site de test et suivre le guide** `docs/livraisons/v0.3-guide-de-test.md` — *non bloquant.* Surtout : envoyer un message avec deux embeds sur ton salon de test et dire si l'aperçu ressemble à Discord.

## Comment tester la v0.3

MilForge t'envoie ces fichiers :

- Installation complète : `discord-webhook-messages-v0.3.0.zip`
  - empreinte : `discord-webhook-messages-v0.3.0.zip.sha256`
  - `89b5f22ae3eef12979b3f90db140807f19a4b4e94de0e3ecf85f935d402a2e6b`
- Mise à jour depuis la v0.2 : `discord-webhook-messages-v0.3.0-mise-a-jour.zip`
  - empreinte : `discord-webhook-messages-v0.3.0-mise-a-jour.zip.sha256`
  - `a638a19d199c4de82af3cac2425ab3fff62b01a6ba87e2709a086d943b8b6dc6`

Mode d'emploi : `INSTALLATION.md`. Si la v0.2 est déjà installée, envoie seulement l'archive de mise à jour, sans relancer `install.php`.
