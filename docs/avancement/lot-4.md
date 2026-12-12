# Point d'avancement — lot 4 (v0.4)

*12 décembre 2026*

## Ce qui est fait

- **Les assistants** : la protection des notifications est **cochée par défaut** (`@everyone`, `@here` et les mentions ne préviennent personne). Une aide insère les mentions de rôle, de membre et de salon, avec « Comment trouver l'identifiant ? » et un refus des identifiants faux. Un avertissement apparaît si la protection est décochée alors que le texte contient `@everyone` ou `@here`.
- **Les dates dynamiques** : on choisit une date et une heure, puis l'un des 5 styles (dans combien de temps, date et heure, avec le jour, date seule, heure seule). Chacun voit la date à son heure.
- **Les fichiers depuis l'appareil** : photos et fichiers choisis sur le téléphone ou l'ordinateur, jusqu'à 10 fichiers et 10 Mo au total, avec un message clair si c'est trop. Ils sont envoyés **directement à Discord**, jamais à notre serveur, et ne sont **pas gardés dans le brouillon**.
- **Les options d'envoi** : envoi silencieux, liens sans aperçu (les embeds restent visibles), publication dans un fil, création d'un post de forum avec un titre.
- **Les erreurs Discord traduites** : fil introuvable, titre de post manquant, fichiers trop lourds.
- **Version 0.4.0** affichée en bas de page.
- **Les deux archives v0.4.0**, construites et contrôlées (voir plus bas). La politique de sécurité du site autorise maintenant `blob:` pour les images, afin d'afficher les photos choisies dans l'aperçu.
- **Les documents** : `INSTALLATION.md` (avec « Mettre à jour depuis la v0.3 », et les chemins depuis la v0.2 et la v0.1) et `docs/livraisons/v0.4-guide-de-test.md`.
- **La base de données ne change pas dans ce lot** : `database/schema.sql` est identique à celui de la v0.3 (vérifié avec git).

### Tests automatiques (résultats réels)

- **Site (PHP 8.5.4)** : 31 réussis, 0 échec, 2 ignorés. Les deux ignorés rejouent le schéma sur une vraie base : l'atelier n'a pas de base de données.
- **Interface (tests automatiques)** : 477 réussis, 0 échec, 0 ignoré (22 fichiers de tests).

### Contrôles avant livraison

- Les archives ne contiennent ni `docs/`, ni `tests/`, ni `frontend/`, ni `scripts/`, ni configuration locale, ni fichier de visiteur (`storage/` ne garde que ses fichiers de protection dans l'archive complète).
- L'archive de mise à jour ne contient ni `install.php`, ni `storage/`, ni configuration. L'archive complète contient `install.php`.
- `public/.htaccess` des deux archives autorise `blob:` dans `img-src`.
- Les deux archives contiennent l'interface compilée à jour (`public/`) et les dépendances du site sans les outils de développement.
- Le fichier de la base de données n'a pas changé depuis la v0.3.
- `INSTALLATION.md` ne renvoie vers aucun fichier absent des archives.
- Aucun mot de passe, aucune clé et aucun vrai lien de webhook dans le dépôt.

### Pas pu être vérifié

Aucun navigateur ni Discord dans l'atelier. Donc :

- **L'envoi réel de fichiers** (photo du téléphone, envoi multipart) : testé seulement avec un Discord simulé.
- **L'envoi réel dans un fil et la création d'un post de forum** : même chose, simulés seulement.
- **Le rendu des mentions et des dates** dans Discord (vrais noms, vrais formats, mise à jour de « dans combien de temps »), et l'absence de notification avec la protection cochée.
- **L'envoi silencieux** et les liens sans aperçu dans un vrai salon.
- **Le rendu sur un vrai téléphone** : sélecteur de photos, appareil photo, sélecteur de date, deux thèmes, absence de défilement horizontal.
- **L'installation et la mise à jour sur un vrai compte o2switch.**
- **Les deux tests sur vraie base de données** (voir plus haut).

## Ce qui reste

- **Lot 5 (v0.5)** : comptes, webhooks et messages enregistrés.
- **Lot 6 (v0.6)** : messages suivis (déclaration, rechargement, modification seule).
- **Lot 7 (v1.0)** : pages légales et version finale, prête pour la recette.

## Blocages éventuels

- Aucun blocage.

## Ce que l'on attend de toi

1. **Installer la v0.4 sur le site de test et suivre le guide** `docs/livraisons/v0.4-guide-de-test.md` — *non bloquant.* Surtout : joindre une photo du téléphone, tester `@everyone` avec la protection, et dire si les mentions et les dates te conviennent.
2. **Préparer un salon forum et un fil de test** dans ton serveur Discord (avec un webhook pour le forum) pour les tests de fil et de post de forum — *non bloquant.*

## Comment tester la v0.4

MilForge t'envoie ces fichiers :

- Installation complète : `discord-webhook-messages-v0.4.0.zip`
  - empreinte : `discord-webhook-messages-v0.4.0.zip.sha256`
  - `e5ffc0d94f32be11fbd92171a448cebeb4e23ff05118a6f8772c19887c2eb3f7`
- Mise à jour depuis la v0.3 : `discord-webhook-messages-v0.4.0-mise-a-jour.zip`
  - empreinte : `discord-webhook-messages-v0.4.0-mise-a-jour.zip.sha256`
  - `5ee42c8126d345a627a76d7f301a65558fc9044c9829e017592ba5ad0cfb46ae`

Mode d'emploi : `INSTALLATION.md`. Si la v0.3 est déjà installée, envoie seulement l'archive de mise à jour, sans relancer `install.php`.
