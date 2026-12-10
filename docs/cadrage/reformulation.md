# Discord Webhook Messages — ma compréhension

## Le problème
Envoyer un message soigné sur un salon Discord via un webhook demande de connaître la syntaxe (mise en forme, embeds, couleurs…) et d'écrire du code ou du JSON à la main. Il n'y a pas d'outil simple pour composer visuellement un beau message, puis l'envoyer.

## Pour qui
Pour toi d'abord, et plus largement pour toute personne qui gère un serveur Discord (annonces, règles, événements…) et veut des messages bien présentés sans coder.

## Ce que le produit fait
- **Un site web simple** pour composer un message Discord avec **le maximum d'outils de mise en page** possibles (texte enrichi, titres, couleurs, blocs, images, etc.), avec un aperçu fidèle au rendu Discord.
- **Envoi du message** par webhook : l'utilisateur colle le lien du webhook **à chaque envoi**, manuellement.
- **Compte facultatif et très simple** : identifiant + mot de passe uniquement.
- Avec un compte : **enregistrer sa liste de webhooks** et **ses messages** pour les réutiliser plus tard.

## Ce qui n'en fait pas partie (d'après ce que j'ai compris)
- Pas de bot Discord, pas de connexion « avec Discord ».
- Pas d'e-mail, ni de récupération de compte par mail, ni de réseaux sociaux pour se connecter.
- Pas d'application mobile native (un site, à lire aussi sur téléphone).
- Pas de pièces jointes fournies pour cette idée (pas de maquette).

## Zones floues — à trancher avec toi
1. **Sans compte**, peut-on tout utiliser (composer + envoyer) ? Je comprends que oui, et que le compte ne sert qu'à sauvegarder.
2. **Mot de passe oublié** : sans e-mail, il n'y aurait aucune récupération. Acceptable ?
3. **Webhooks enregistrés** : le lien donne le droit d'écrire dans un salon, donc il est sensible. Tu veux bien qu'on les stocke sur le serveur (protégés), ou plutôt les garder uniquement chez l'utilisateur ? Et « fournir le lien manuellement à chaque fois » : veux-tu aussi pouvoir en choisir un dans la liste enregistrée ?
4. **« Tous les outils possibles »** : jusqu'où ? Je propose : mise en forme Markdown de Discord, embeds (titre, description, champs, couleur, auteur, pied de page, miniature, image), nom et avatar du webhook, mentions. Ajouts possibles : boutons, envoi de fichiers, sondages, modèles prêts à l'emploi. Que veux-tu en priorité ?
5. **Messages enregistrés** : simple liste, ou aussi dossiers, noms, duplication, modification d'un message déjà envoyé ?
6. **Envoi différé / récurrent** (programmer un message) : hors périmètre, ou souhaité plus tard ?
7. **Public visé** : usage personnel ou site ouvert à tous ? Cela change la gestion des comptes et des abus.
8. **Langue** de l'interface : français seulement, ou aussi anglais ?
9. **Historique** des messages envoyés : utile, ou inutile ?
