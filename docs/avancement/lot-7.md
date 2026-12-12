# Point d'avancement — lot 7 (v1.0)

*12 décembre 2026*

**La version 1.0 est prête : la recette peut commencer.**

## Ce qui est fait

- **Les pages légales** : mentions légales, politique de confidentialité, conditions d'utilisation (CGU) et contact. Le texte définitif est dans `docs/legal/textes-legaux.md` ; il affiche **ton nom d'éditeur et ton adresse de contact**, saisis à l'installation. Les adresses de contact douteuses (qui permettraient de détourner le lien ✉) sont refusées.
- **Un pied de page sur chaque écran** : Mentions légales, Confidentialité, CGU et Contact, avec la mention « Service non affilié à Discord · Réservé aux 15 ans et plus » et la version. L'inscription renvoie vers les CGU et la confidentialité.
- **Le registre des traitements et la marche à suivre en cas de fuite de données** : `docs/legal/registre-des-traitements.md`.
- **L'inventaire des licences** des bibliothèques et polices : `docs/legal/licences.md`, et `licences.txt` consultable depuis les mentions légales.
- **La purge RGPD** : un compte **inactif depuis 24 mois** est supprimé avec toutes ses données (comme « Supprimer mon compte »). Les journaux techniques sont effacés au bout de **90 jours**. Faute de tâche planifiée chez o2switch, ces purges se déclenchent à l'ouverture du site, au plus une fois par jour.
- **La revue de sécurité finale** (`docs/securite.md` §12) : aucune faille grave ni moyenne ; deux écarts faibles corrigés avec un test. Elle a aussi donné une consigne de **redirection HTTPS** dans le mode d'emploi.
- **Les finitions visuelles et les contrastes** : contrôle WCAG AA **automatique** dans les deux thèmes, sur le site et sur `install.php`. Aucune couleur de la charte n'a changé ; quelques constructions ont été corrigées (contour des points de couleur d'embed, `install.php` sans transparence, lien de 44 px). Détail : `docs/recette/contrastes-v1.0.md`.
- **Le guide de recette** `docs/livraisons/v1.0-guide-de-recette.md` : les **30 critères d'acceptation**, numérotés comme dans le cahier des charges, regroupés par moment, avec l'appareil, les étapes, ce qu'on doit voir, une case de résultat et un modèle de compte rendu. Pour les critères vérifiés par l'équipe (14, 20, 24, 27, 28, 30), il dit où est la preuve et ce que tu peux contrôler toi-même.
- **Le rapport Discord** `docs/rapports/lot-0-tests-discord.md` : renvoi vers la recette pour confirmer les points « À confirmer » (aucun statut changé sans preuve).
- **Les deux archives v1.0** (installation complète, mise à jour), construites et contrôlées par `scripts/livrer.sh`. Leurs empreintes sont plus bas, remplies par le script.

## Vérifié

- **Tests automatiques** : tous les tests du site (PHP 8.5) et de l'interface passent, sans échec ; les chiffres exacts sont écrits par le script de livraison dans le bloc « Tests automatiques » plus bas.
- **Sécurité** : revue point par point (XSS, injection SQL, isolation entre comptes, falsification de requête, installeur verrouillé, fichiers de configuration refusés), audits des dépendances sans vulnérabilité, journaux sans lien de webhook. Voir `docs/securite.md` §12.
- **Contrastes** : toutes les paires texte/fond et tous les composants atteignent les seuils WCAG AA dans les deux thèmes ; absence de flash de thème gardée par un test.
- **Pages légales** : le texte affiché est comparé par un test au document source ; valeurs de la base rendues en texte brut, jamais en HTML ; liens relatifs (racine d'un domaine comme sous-dossier).
- **Purges** : règle des 24 mois (la veille gardée, le lendemain supprimé), une seule fois par 24 h, journaux à 90 jours, panne sans fuite de donnée personnelle.
- **Installeur** face à une base injoignable : message clair, aucun identifiant affiché (critère 23).
- **Installation vierge, à partir de l'archive complète** (extraite dans un dossier neuf, `composer install --no-dev`, `php -S` en PHP 8.5) : vérifications de l'hébergement toutes vertes (HTTPS orange en local), refus propre d'une base erronée sans fuite de mot de passe, API en 503 avant installation. Déroulé : `docs/recette/installation-vierge-v1.0.md`.
- **Fin du mode test** : `VERSION` à 1.0.0, plus d'`X-Robots-Tag` ni dans `public/.htaccess` ni dans les réponses PHP, `robots.txt` qui autorise l'indexation hors `api/` et `install.php`, le tout gardé par un test.
- **Contenu des archives** : relu par le script de livraison (`scripts/controle-livraison.sh`).

<!-- CHIFFRES:DEBUT -->
### Tests automatiques (résultats réels, après la dernière construction)

- **Site (PHP 8.5.4)** : 157 réussis, 0 échec, 61 ignorés. Les ignorés sont les scénarios qui demandent une vraie base MariaDB : l'atelier n'en a pas.
- **Interface (tests automatiques)** : 1097 réussis, 0 échec, 0 ignoré (43 fichiers de tests).

### Empreintes des archives (SHA-256)

- Installation complète : `discord-webhook-messages-v1.0.0.zip` (246254 octets)
  - `53114706aad3565641d8b9e4f2da42afdc50ff4fa2f1996d433540d3453db2cb`
- Mise à jour : `discord-webhook-messages-v1.0.0-mise-a-jour.zip` (245372 octets)
  - `8aa20e04ae35a5d7f764ed9981001ba9de7af8627e1f201e645039e9763f3343`

Les fichiers `.sha256` correspondants sont dans `dist/` (non suivi par git).
<!-- CHIFFRES:FIN -->

## Pas pu être vérifié

L'atelier n'a **ni MariaDB, ni Apache, ni Discord, ni navigateur réel, ni accès à o2switch**. Donc :

- **Tout ce qui passe par une vraie base** : isolation entre comptes, quotas, suppression en cascade, purge des comptes inactifs, route des pages légales avec des valeurs réelles. Les tests existent mais sont **ignorés dans l'atelier**.
- **Tout ce qui demande un vrai Discord** : envoi avec fichier, lecture et modification d'un message suivi, conservation des pièces jointes, fil, post de forum, image d'embed issue d'une pièce jointe. Ces points restent **« À confirmer »** dans `docs/rapports/lot-0-tests-discord.md` ; ta recette (critères 17 à 21, et 1) les confirme ou non.
- **Les contrôles contre un vrai serveur** : les scripts de sécurité n'ont tourné que contre `php -S`, sans les `.htaccess` (redirection HTTP vers HTTPS, en-têtes, fichiers refusés, `install.php` verrouillé).
- **Le rendu sur un vrai téléphone** (iPhone, Android, tablette) : les contrastes et les zones tactiles sont **calculés** d'après les feuilles de style, pas mesurés sur un écran.
- **L'installation complète** (tables, configuration, informations légales, verrou, critère 24) : faute de MariaDB, elle n'a pas pu aller au-delà du refus de la base erronée dans l'atelier. À refaire sur l'**aperçu MilForge** (base fournie), puis sur o2switch.
- **L'installation sur un hébergement o2switch vierge** (PHP 8.5, moins de 15 minutes, critère 22, domaine principal comme sous-domaine), et **la chaîne des mises à jour** (v0.6 vers v1.0) sur un vrai compte. Le mode d'emploi `INSTALLATION.md` est écrit mais pas chronométré.
- **Les en-têtes et refus des `.htaccess`** : `verifier-exposition.sh` donne cinq points rouges contre `php -S` (règles du `.htaccess` ignorées), attendus ; à relancer sur l'aperçu et sur o2switch.
- **Le relevé des coordonnées d'o2switch** dans les mentions légales : repris des maquettes, à comparer avec ses mentions publiques.

## Écarts

- **Les textes légaux ne sont pas un avis juridique.** Ils sont rédigés par l'équipe, d'après le cahier des charges et ce que fait réellement le site. Ils doivent être **relus par un professionnel avant le lancement public**, comme le demande le cahier des charges.
- **Pas de message préalable avant la suppression d'un compte inactif** : le site n'a pas d'e-mail pour prévenir. Le texte légal l'annonce.
- **Les purges ne tournent que si quelqu'un ouvre le site** (pas de tâche planifiée chez o2switch). Sans risque : la première visite rattrape le retard.
- **Le site est désormais indexable** : le passage à 1.0.0 a retiré `X-Robots-Tag` et remplacé `robots.txt` (`docs/securite.md` §9 et §12.5). Un site de test doit être protégé par mot de passe (`INSTALLATION.md`, partie C). Les textes légaux restent à faire relire avant le lancement public.
- **Mise à jour depuis la v0.6** : les informations légales (nom d'éditeur, adresse de contact) sont déjà enregistrées par l'installeur depuis la v0.1 : une mise à jour les conserve. `INSTALLATION.md`, B.5, demande seulement de les vérifier dans les pages légales et, si besoin (adresse affichée en texte à cause de `?`, `&`, `=` ou `%`, ou changement voulu), de modifier la ligne existante (`contact_email` ou `publisher_name`) de `settings` avec « Modifier » ; aucune insertion (la clé `name` est primaire, une insertion échouerait en #1062).
- Risques acceptés inchangés (`docs/securite.md` §10.4, §11.4, §12.6) : par exemple, le lien complet d'un webhook passe par le navigateur le temps d'un envoi.
- Aucun autre écart au cahier des charges connu.

## Ce qui reste

- **La recette**, par toi (critères 1 à 30, dont 6 vérifiés par l'équipe).
- Les **corrections** éventuelles qui en sortent (v1.0.x).
- À la fin : **mise en ligne publique** après la **relecture juridique**.

## Blocages éventuels

- Aucun blocage pour commencer la recette.
- **Bloquant pour le lancement public** (pas pour la recette) : la relecture des textes légaux par un professionnel.

## Ce que l'on attend de toi

1. **Faire une sauvegarde** : un export phpMyAdmin de ton site de test et une copie de `config/config.local.php` — *à faire avant tout, si tu réutilises un site existant.*
2. **Installer la v1.0 sur un hébergement vierge** (sous-domaine neuf, base vide), en suivant **seulement** `INSTALLATION.md`, chronomètre en main (critère 22) — *bloquant pour la recette.*
3. **Suivre le guide de recette** `docs/livraisons/v1.0-guide-de-recette.md` sur ton téléphone, ta tablette et ton ordinateur, **avec un vrai salon Discord de test** (un fil et, si possible, un post de forum) — *bloquant : la V1 est acceptée quand tous les critères sont vérifiés.*
4. **Renvoyer le compte rendu** (modèle à la fin du guide), **sans jamais écrire le jeton d'un webhook**, puis **supprimer le webhook de test**.
5. **Faire relire les textes légaux par un professionnel** (`docs/legal/textes-legaux.md`) et **vérifier les coordonnées d'o2switch** — *non bloquant pour la recette, bloquant pour le lancement public.*

## Comment installer la v1.0

<!-- EMPREINTES:DEBUT -->
- Installation complète : `discord-webhook-messages-v1.0.0.zip` (empreinte : `…zip.sha256`)
  - `53114706aad3565641d8b9e4f2da42afdc50ff4fa2f1996d433540d3453db2cb`
- Mise à jour : `discord-webhook-messages-v1.0.0-mise-a-jour.zip`
  - `8aa20e04ae35a5d7f764ed9981001ba9de7af8627e1f201e645039e9763f3343`
<!-- EMPREINTES:FIN -->

Mode d'emploi : `INSTALLATION.md` (installation sur hébergement vierge, et « Mettre à jour » si une version précédente est déjà installée, sans relancer `install.php`). Le guide à suivre ensuite : `docs/livraisons/v1.0-guide-de-recette.md`.
