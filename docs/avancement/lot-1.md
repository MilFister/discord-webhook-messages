# Point d'avancement — lot 1 (maquettes)

*11 décembre 2026*

## Ce qui est fait

- **L'identité visuelle** : couleurs, polices, logo, formes et ton des textes, réunis dans `docs/maquettes/charte.md`. L'idée : une forge, avec un fond crème, une braise orange et, en sombre, la même braise sur une nuit violette.
- **Les maquettes mobile**, en clair et en sombre : éditeur, aperçu, envoi, bibliothèque, compte et installation.
- **Les maquettes tablette et ordinateur**, en clair et en sombre : éditeur et aperçu côte à côte, avec un aperçu qui reste visible quand on défile.
- **L'aperçu façon Discord** : clair ou sombre au choix, avec la mention « Aperçu indicatif » (il ne remplace pas le rendu réel de Discord).
- **L'écran « Messages suivis »** (mobile, tablette, ordinateur) : la liste, la déclaration d'un message déjà publié, et sa modification seule. Il n'y a ni bouton « Renvoyer » ni bouton « Supprimer le message ». « Retirer » ne supprime rien sur Discord.
- **Les pages légales** (mentions, confidentialité, conditions, contact), en maquette.
- **Une page d'entrée**, `index.html`, qui liste tous les écrans.
- **Les exigences d'usage tenues** :
  - zones à toucher d'au moins 44 px ;
  - contrastes vérifiés dans les deux thèmes ;
  - aucun glisser-déposer (des boutons « ↑ Monter » et « ↓ Descendre » le remplacent).

## Ce qui reste

- **Lot 2 (v0.2)** : thèmes, texte mis en forme, envoi par lien collé.
- **Lot 3 (v0.3)** : embeds complets et aperçu fidèle ; site utilisable sans compte.
- **Lot 4 (v0.4)** : fichiers, mentions, dates, options d'envoi.
- **Lot 5 (v0.5)** : comptes, webhooks et messages enregistrés.
- **Lot 6 (v0.6)** : messages suivis (déclaration, rechargement, modification seule).
- **Lot 7 (v1.0)** : pages légales et version finale, prête pour la recette.

## Blocages éventuels

- **Maquettes pas encore validées : bloquant.** Tant que tu ne les as pas validées, le développement de l'interface (lot 2 et suivants) ne commence pas.
- **Test Discord avec un vrai webhook : toujours en attente depuis le lot 0.** Il ne bloque pas ce lot. Pour l'instant, Discord accepte bien les appels depuis un navigateur, mais l'envoi, la lecture et la modification restent « à confirmer ». L'envoi direct est conservé et le plan B n'est pas activé. S'il échoue avec un vrai webhook, il s'activera.

## Ce que l'on attend de toi

1. **Valider les maquettes** — *bloquant pour la suite de l'interface.*
   - Regarde-les sur ton téléphone, en thème clair puis en thème sombre. Les deux écrans « Messages suivis » sont les plus importants.
   - Remplis la grille `docs/maquettes/validation.md` (cases à cocher, remarques, décision finale) et renvoie-la.
2. **Rappel : tester Discord avec un vrai webhook** — *non bloquant.* La marche à suivre est dans le point d'avancement du lot 0 (`docs/avancement/lot-0.md`).

## Comment ouvrir les maquettes

- MilForge t'envoie le lien de l'aperçu, ou les fichiers des maquettes.
- Ouvre `index.html` : c'est la porte d'entrée, avec une carte par écran.
- Touche une carte pour ouvrir l'écran. Change de thème avec le sélecteur en haut à droite.

## Archive de test

Pas d'archive ZIP pour ce lot : le cahier des charges n'en prévoit qu'à partir du lot 2 (v0.2). Il n'y a donc rien à installer cette fois.
