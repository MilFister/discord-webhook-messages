# Discord Webhook Messages

Un site pour **composer visuellement un message Discord** (texte mis en forme, jusqu'à 10 embeds, fichiers), le **prévisualiser « façon Discord »** en clair et en sombre, puis l'**envoyer par webhook**. Avec un compte, on enregistre ses webhooks (chiffrés) et ses messages, et l'on peut **modifier sur place** des messages déjà publiés.

Pensé d'abord pour le **téléphone** (zones tactiles de 44 px, pas de glisser-déposer), il fonctionne aussi sur tablette et ordinateur. Les envois partent **directement du navigateur vers Discord** : aucun fichier n'est stocké sur le serveur.

> **Service non affilié à Discord**, ni approuvé ou soutenu par lui. « Discord » est une marque de ses propriétaires. Le site n'utilise ni logo ni police de Discord.

Version actuelle : **1.0.0** (voir [`CHANGELOG.md`](CHANGELOG.md)).

## Aperçu

Les maquettes validées sont des pages HTML autonomes, dans [`docs/maquettes/`](docs/maquettes/). Ouvrez-les dans un navigateur (de préférence en affichage mobile) ; [`index.html`](docs/maquettes/index.html) en est la porte d'entrée.

| Écran | Maquette |
|---|---|
| Éditeur (mobile) | [`editeur-mobile.html`](docs/maquettes/editeur-mobile.html) |
| Éditeur (ordinateur) | [`ordinateur.html`](docs/maquettes/ordinateur.html) |
| Aperçu façon Discord | [`apercu-mobile.html`](docs/maquettes/apercu-mobile.html) |
| Envoi | [`envoi-mobile.html`](docs/maquettes/envoi-mobile.html) |
| Bibliothèque (messages et webhooks enregistrés) | [`bibliotheque-mobile.html`](docs/maquettes/bibliotheque-mobile.html) |
| Compte | [`compte-mobile.html`](docs/maquettes/compte-mobile.html) |
| Messages suivis | [`suivis-mobile.html`](docs/maquettes/suivis-mobile.html), [`suivis-ordinateur.html`](docs/maquettes/suivis-ordinateur.html) |
| Modification d'un message publié | [`modification-mobile.html`](docs/maquettes/modification-mobile.html), [`modification-ordinateur.html`](docs/maquettes/modification-ordinateur.html) |
| Installeur | [`installation.html`](docs/maquettes/installation.html) |
| Pages légales | [`pages-legales.html`](docs/maquettes/pages-legales.html) |

La charte graphique est décrite dans [`docs/maquettes/charte.md`](docs/maquettes/charte.md).

## Fonctions de la V1

- **Composition** : barre de mise en forme, nom et avatar du webhook, compteurs des limites Discord (envoi bloqué en cas de dépassement), brouillon conservé sur l'appareil.
- **Embeds** : jusqu'à 10 par message (titre, description, couleur, auteur, champs, miniature, image, pied, date) ; ajout, duplication, suppression, déplacement.
- **Aperçu fidèle** en thème clair et sombre, en direct.
- **Fichiers, mentions, dates et options** : jusqu'à 10 fichiers envoyés directement à Discord, aide aux mentions (protection `@everyone` cochée par défaut), dates dynamiques, envoi silencieux, masquage des aperçus de liens, fils et posts de forum.
- **Comptes sans e-mail** : inscription par nom d'utilisateur, limites anti-abus, export et suppression du compte.
- **Webhooks et messages enregistrés** : liens chiffrés côté serveur et jamais réaffichés en entier ; quotas de 50 webhooks et 200 messages.
- **Messages suivis** : retrouver et **modifier sur place** un message déjà publié (aucun renvoi ni suppression).
- **Légal et vie privée** : mentions légales, confidentialité, CGU, purge des comptes inactifs (24 mois) et des journaux (90 jours).

Les limites connues et ce qui est hors périmètre sont dans [`docs/recapitulatif.md`](docs/recapitulatif.md).

## Installation rapide

Prérequis : un hébergement mutualisé avec **PHP 8.2 ou plus** (extensions `json`, `pdo_mysql`, `sodium`), une base **MySQL/MariaDB** et le **HTTPS**. Rien à installer sur votre ordinateur.

1. Téléchargez l'archive d'installation complète `discord-webhook-messages-vX.Y.Z.zip`.
2. Créez la base de données, envoyez l'archive, puis ouvrez `install.php` et suivez les 6 étapes.

Le pas à pas complet, avec la mise à jour d'une version existante, est dans [**`INSTALLATION.md`**](INSTALLATION.md).

## Documentation

Le sommaire est dans [`docs/README.md`](docs/README.md). Principaux documents :

- [Cahier des charges](docs/cahier-des-charges.md) et [architecture](docs/architecture.md) ;
- [Sécurité](docs/securite.md), [administration](docs/administration.md), [récapitulatif](docs/recapitulatif.md) ;
- [Guide de recette v1.0](docs/livraisons/v1.0-guide-de-recette.md).

## Contribuer, signaler une faille

- Contribution : [`CONTRIBUTING.md`](CONTRIBUTING.md).
- Faille de sécurité : [`SECURITY.md`](SECURITY.md) (ne publiez jamais de lien de webhook réel).
- Historique des versions : [`CHANGELOG.md`](CHANGELOG.md).

## Licence

Code publié sous licence **MIT** : voir [`LICENSE`](LICENSE). © 2026 MilFister.
Les composants tiers livrés (Vue 3, autoloader Composer) sont aussi sous licence MIT : voir [`docs/legal/licences.md`](docs/legal/licences.md).

*Service non affilié à Discord.*
