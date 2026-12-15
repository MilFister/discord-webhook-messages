# Journal des modifications

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Le projet suit la numérotation `X.Y.Z`.

## [1.0.0] — 2026-12-12

Version finale, prête pour la recette.

- Pages légales : mentions légales, confidentialité, CGU, contact (nom d'éditeur et adresse saisis dans `install.php`).
- Pied de page sur chaque écran, avec la mention « Service non affilié à Discord » et la version.
- Registre des traitements, conduite à tenir en cas de fuite de données, inventaire des licences.
- Purge automatique des comptes inactifs depuis 24 mois et des journaux techniques après 90 jours.
- Revue de sécurité finale : aucune faille grave ni moyenne ; deux écarts faibles corrigés.
- Contrastes WCAG AA contrôlés automatiquement dans les deux thèmes.
- Mode d'emploi `INSTALLATION.md` et guide de recette (30 critères d'acceptation).
- Publication du code sous licence **MIT** (`LICENSE`, `composer.json`).

## [0.6.0] — 2026-12-12

- Messages suivis : déclaration (nom, webhook, lien ou identifiant, fil), vérification auprès de Discord, rechargement du contenu actuel dans l'éditeur.
- Modification sur place après confirmation, pièces jointes conservées. Aucun renvoi ni suppression de message ; quota de 100 messages suivis.

## [0.5.0] — 2026-12-12

- Comptes sans e-mail : inscription, connexion, changement de mot de passe, limites anti-abus, export et suppression du compte.
- Webhooks enregistrés et chiffrés, affichés tronqués ; messages enregistrés (ouvrir, modifier, dupliquer, renommer, supprimer) ; quotas de 50 webhooks, 200 messages, 64 Ko.
- Mise à jour depuis la v0.4 sans perte de données.

## [0.4.0] — 2026-12-12

- Fichiers envoyés directement à Discord (10 fichiers, environ 10 Mo).
- Aide aux mentions, protection `@everyone` cochée par défaut, dates dynamiques.
- Envoi silencieux, masquage des aperçus de liens, fils et posts de forum.

## [0.3.0] — 2026-12-12

- Jusqu'à 10 embeds par message (titre, description, couleur, auteur, champs, miniature, image, pied, date), avec ajout, duplication, suppression et déplacement.
- Aperçu fidèle en thème sombre et clair.

## [0.2.0] — 2026-12-11

- Thèmes Automatique, Clair et Sombre sans flash au chargement.
- Éditeur de texte avec barre de mise en forme, nom et avatar du webhook, vérification du lien, compteurs de limites Discord.
- Envoi par lien collé, brouillon sur l'appareil, aperçu en direct.

## [0.1.0] — 2026-12-11

- Test d'envoi réel vers Discord depuis un navigateur : confirmé, aucun relais PHP nécessaire.
- Socle : interface Vue, API PHP, schéma MariaDB rejouable, route d'état.
- Installeur `install.php` en 6 étapes, avec verrou et auto-test d'exposition des fichiers.
- Archives de livraison (installation complète et mise à jour).
