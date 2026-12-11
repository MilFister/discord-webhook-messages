# Point d'avancement — lot 3 (v0.3)

*11 décembre 2026*

Les maquettes ont été validées par MilFister (12 écrans, clair et sombre, sans remarque) et l'envoi réel vers un vrai webhook Discord est confirmé : l'envoi reste direct, du navigateur vers Discord. Le relais par notre serveur (plan B) est donc inutile.

## Ce qui est fait

- **Jusqu'à 10 embeds par message**, chacun dans une carte repliable.
- **Pour chaque embed** : titre et lien du titre, description (avec la même barre de mise en forme que le texte), couleur (7 pastilles et le sélecteur de couleur du téléphone), auteur (nom, lien, icône), champs (jusqu'à 25, avec « en ligne »), image, miniature, pied de page et date.
- **Actions** : ajouter, dupliquer, déplacer (↑ ↓) et supprimer, pour les embeds comme pour les champs. La suppression demande confirmation en nommant l'objet, avec « Annuler » en premier. Aucun glisser-déposer.
- **Limites de Discord en direct** : 256 / 4 096 / 1 024 / 2 048 caractères, 25 champs, 10 embeds et 6 000 caractères au total. Deux compteurs s'ajoutent (« Embeds » et « Embeds, caractères »). En cas de dépassement, le compteur passe en rouge, la carte est marquée « à corriger », et le bouton d'envoi est grisé avec une phrase en français.
- **Au moins un contenu** : un texte ou un embed non vide. Un embed vide n'est ni envoyé ni montré dans l'aperçu.
- **Aperçu façon Discord, clair et sombre** : bande de couleur, auteur, titre ou lien, description mise en forme, champs en ligne (3 par rangée), image, miniature, pied et date. Aucun code n'est injecté ; seules les images en `https://` sont chargées.
- **Envoi** : les embeds partent dans le message, et `@everyone` et les mentions ne notifient toujours personne.
- **Brouillon** : il garde les embeds sur l'appareil. Le lien du webhook n'est toujours pas gardé. Un brouillon de la v0.2 se charge normalement.
- **Aucun JSON visible**, boutons et zones tactiles de 44 px au moins, noms accessibles qui commencent par le texte visible.
- **Site utilisable sans compte**, sans nouvelle dépendance, sans code serveur ni changement de la base de données.
- **Un défaut corrigé au passage** : un test de la v0.2 échouait (noms accessibles des boutons H1, H2, H3 et « 1. » de la barre d'outils). Les noms commencent maintenant par le texte visible.
- **Version 0.3.0** affichée en bas de page, et les deux archives v0.3.0 construites.
- **Les documents** : ce point d'avancement, `docs/livraisons/v0.3-guide-de-test.md`, `INSTALLATION.md` (mise à jour depuis la v0.1 ou la v0.2) et `docs/architecture.md` (modèle du message, §5.7).

### Tests automatiques (résultats réels)

- **Site (PHP 8.5.4)** : 31 réussis, 0 échec, 2 ignorés. Les deux ignorés rejouent le schéma sur une vraie base : l'atelier n'a pas de base de données.
- **Interface (tests automatiques)** : 240 réussis, 0 échec, 0 ignoré (13 fichiers de tests). 56 nouveaux tests couvrent les embeds, les limites, l'aperçu, le brouillon, l'envoi et l'accessibilité.
- **Syntaxe PHP** (`composer run lint`) : aucune erreur.
- **Contrastes de la charte** (`node tests/maquettes/contrastes.mjs --strict`) : 0 paire en échec, 0 écart de variables.

### Contrôles avant livraison

- Le fichier de la base de données n'a pas changé : il peut être rejoué sans risque.
- Aucun `v-html` ni `innerHTML` dans l'interface (vérifié par un test). Le texte saisi dans les embeds reste du texte.
- Les archives ne contiennent ni `docs/`, ni `tests/`, ni `frontend/`, ni configuration locale ; pas de `install.php` dans l'archive de mise à jour.
- Le numéro de version a été passé à 0.3.0 **avant** la compilation de l'interface : il est écrit dans le fichier compilé. `INSTALLATION.md` a été mis à jour **avant** de construire les archives, car il est livré dedans.

### Pas pu être vérifié

- **Le rendu dans un vrai navigateur et sur un vrai téléphone** : aucun navigateur utilisable dans l'atelier. Les tests tournent dans un navigateur simulé : ils ne voient ni les couleurs, ni les tailles réelles, ni le sélecteur de couleur natif, ni le repli des cartes au doigt, ni le défilement horizontal de 320 à 1 440 px. Les 44 px sont vérifiés dans la feuille de style, pas à l'écran.
- **Le contraste des nouveaux écrans d'embeds** : le contrôle automatique porte sur les maquettes et la charte, pas sur l'interface réelle. Les couleurs réutilisées sont celles de la charte.
- **La ressemblance avec Discord** (critère n°3 : 10 messages de référence, clair et sombre) : non comparée à un vrai Discord. L'aperçu suit la charte et les maquettes validées.
- **L'envoi d'embeds vers un vrai salon** : l'envoi est testé avec un Discord simulé (le contenu envoyé est contrôlé champ par champ). Le test dans un vrai salon figure dans le guide de test.
- **Le chargement des images** distantes (miniature, image, icônes) : pas d'accès à Internet pour le tester.
- **L'installation et la mise à jour sur un vrai compte o2switch.**
- **Les deux tests sur vraie base de données** (voir plus haut).

## Ce qui reste

- **Lot 4 (v0.4)** : fichiers, mentions, dates, options d'envoi.
- **Lot 5 (v0.5)** : comptes, webhooks et messages enregistrés.
- **Lot 6 (v0.6)** : messages suivis (déclaration, rechargement, modification seule).
- **Lot 7 (v1.0)** : pages légales et version finale, prête pour la recette.

## Blocages éventuels

Aucun.

## Ce que l'on attend de toi

1. **Installer la v0.3 sur le site de test et suivre le guide** `docs/livraisons/v0.3-guide-de-test.md` — *non bloquant.* Les points 18 à 20 comparent un message envoyé à son aperçu : dis-nous ce qui diffère.
2. **Regarder l'éditeur d'embeds sur ton téléphone**, en clair et en sombre : c'est le seul contrôle visuel réel de ce lot — *non bloquant.*

## Comment tester la v0.3

MilForge t'envoie ces fichiers :

- Installation complète : `discord-webhook-messages-v0.3.0.zip`
  - empreinte : `discord-webhook-messages-v0.3.0.zip.sha256`
  - `37199ec9a7f1a34830a2c84fabf88309e261239e25018d335ce39db938c2c49c`
- Mise à jour depuis la v0.1 ou la v0.2 : `discord-webhook-messages-v0.3.0-mise-a-jour.zip`
  - empreinte : `discord-webhook-messages-v0.3.0-mise-a-jour.zip.sha256`
  - `2ba01d093b4a9edec66b07112e260cf4074b04dc4c0f13e68ab4efef3d1a52ed`

Mode d'emploi : `INSTALLATION.md`. Si une version précédente est déjà installée, envoie seulement l'archive de mise à jour, sans relancer `install.php`.
