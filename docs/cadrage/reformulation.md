# Discord Webhook Messages — ma compréhension (version corrigée)

## Le problème
Envoyer un message soigné sur un salon Discord via un webhook demande de connaître la syntaxe (mise en forme, embeds, couleurs…) et d'écrire du code ou du JSON à la main. Il n'existe pas d'outil simple pour composer visuellement un beau message, puis l'envoyer.

## Pour qui
Pour toi d'abord, et plus largement pour toute personne qui gère un serveur Discord (annonces, règles, événements…) et veut des messages bien présentés sans coder.

## Ce que le produit fait
- **Un site web simple**, utilisable **sur ordinateur, tablette et mobile** (interface adaptée aux écrans tactiles, pas seulement « lisible »).
- **Composition 100 % visuelle** : toute la mise en page, y compris les **embeds** et les autres éléments, se règle avec des champs, boutons et sélecteurs. **Jamais besoin de taper du JSON ou du code.**
- **Maximum d'outils de mise en page** : texte enrichi (gras, italique, listes, citations, blocs de code…), embeds complets (titre, description, couleur, auteur, champs, miniature, image, pied de page…), nom et avatar du webhook, mentions, etc., avec un **aperçu fidèle au rendu Discord**.
- **Envoi par webhook** : l'utilisateur fournit le lien du webhook **manuellement à chaque envoi**.
- **Compte facultatif, très simple** : identifiant + mot de passe uniquement.
- Avec un compte : **enregistrer sa liste de webhooks** et **ses messages** pour les réutiliser.

## Contrainte d'hébergement
Le site sera hébergé chez **o2switch, en hébergement mutualisé (cPanel)**. Le choix des solutions devra donc rester compatible avec ce type d'hébergement (pas de serveur dédié ni de services exotiques). Je m'en occupe au moment de la proposition technique.

## Ce qui n'en fait pas partie (d'après ce que j'ai compris)
- Pas de bot Discord, pas de connexion « avec Discord ».
- Pas d'e-mail ni de récupération de compte par mail, pas de connexion via réseaux sociaux.
- Pas d'application native : un site responsive.
- Pas de maquette fournie.

## Décisions que je prends pour toi (modifiables)
Tu m'as laissé trancher le reste. Voici mes choix par défaut :
1. **Sans compte**, on peut tout faire (composer et envoyer). Le compte sert uniquement à sauvegarder.
2. **Mot de passe oublié** : pas d'e-mail, donc pas de récupération automatique. Je préviens clairement l'utilisateur à l'inscription.
3. **Webhooks enregistrés** : stockés côté serveur, non affichés en entier à l'écran, et sélectionnables dans une liste à l'envoi. L'utilisateur peut toujours coller un lien à la main.
4. **Périmètre des outils** : tout ce qu'un webhook Discord permet sans bot (texte, embeds multiples, nom/avatar, mentions, liens et images par URL). Les boutons interactifs et les sondages ne sont pas possibles par simple webhook : exclus.
5. **Messages enregistrés** : liste nommée, avec modification, duplication et suppression.
6. **Pas d'envoi programmé** dans cette première version.
7. **Public** : site ouvert à tous, avec protections de base contre les abus (limites de tentatives de connexion, mots de passe protégés).
8. **Langue** : interface en français.
9. **Pas d'historique** des messages envoyés dans cette première version.

## Zones encore ouvertes (non bloquantes)
- Envoi de **fichiers** depuis l'appareil : à confirmer selon ce que permet l'hébergement ; sinon, images par lien uniquement.
- Éventuels **modèles de messages prêts à l'emploi** : possibles plus tard.
