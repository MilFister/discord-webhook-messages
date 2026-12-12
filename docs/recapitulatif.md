# Récapitulatif du projet — Discord Webhook Messages v1.0.0

*Pour MilFister. Bilan de ce qui a été construit, des contrôles faits, et de ce qui reste. L'administration du site est décrite dans `docs/administration.md`.*

## En deux mots

Un site (interface Vue, API PHP, base MariaDB) qui permet de composer visuellement un message Discord (texte, mise en forme, jusqu'à 10 embeds, fichiers), de le prévisualiser « façon Discord » en clair et en sombre, de l'envoyer par webhook, puis, avec un compte, d'enregistrer ses webhooks (chiffrés) et ses messages, et de **modifier sur place** des messages déjà publiés. Les envois partent directement du navigateur vers Discord ; aucun fichier n'est stocké chez nous. La v1.0.0 est prête pour la recette.

## Ce qui a été construit, lot par lot

| Lot | Version | Contenu |
|---|---|---|
| **1 — Tests navigateur, socle et `install.php`** | v0.1 | Test de Discord depuis un navigateur (CORS) : envoi confirmé par MilFister le 11 décembre 2026, plan B par PHP **non nécessaire**. Squelette (Vue, API PHP, MariaDB), schéma rejouable, route d'état, première version de l'installeur (6 étapes, verrou double, auto-test d'exposition), archives de livraison. |
| **2 — Validation des maquettes** | — | Charte et 13 maquettes (mobile, tablette, ordinateur, clair et sombre, aperçu façon Discord, écran « Messages suivis »). Exigences d'usage : zones de 44 px, contrastes, pas de glisser-déposer. Validées par MilFister (« Maquettes OK »). |
| **3 — Thèmes, éditeur et envoi** | v0.2 | Thèmes Automatique / Clair / Sombre sans flash au chargement ; barre d'outils de mise en forme ; nom et avatar du webhook ; vérification du lien ; compteurs de limites Discord (bouton Envoyer grisé si dépassement) ; envoi par lien collé ; brouillon sur l'appareil ; aperçu en direct ; numéro de version en pied de page. |
| **4 — Embeds complets et aperçu fidèle** | v0.3 | Jusqu'à 10 embeds (titre, description, couleur, auteur, champs réordonnables par boutons, miniature, image, pied, date) ; ajout, duplication, suppression, déplacement ; aperçu fidèle en sombre et en clair (10 messages de référence). Utilisable sans compte. |
| **5 — Fichiers, mentions, dates et options** | v0.4 | Fichiers envoyés directement à Discord (10 fichiers, environ 10 Mo, contrôle de taille) ; aide aux mentions, protection `@everyone` cochée par défaut ; dates dynamiques ; envoi silencieux ; masquage des aperçus de liens ; fils et posts de forum. |
| **6 — Comptes, webhooks et messages enregistrés** | v0.5 | Inscription et connexion sans e-mail, changement de mot de passe, limites anti-abus, suppression et export du compte, thème lié au compte. Webhooks chiffrés (clé hors dépôt) et affichés tronqués. Messages enregistrés : ouvrir, modifier, dupliquer, renommer, supprimer ; quotas (50 webhooks, 200 messages, 64 Ko). Mise à jour depuis la v0.4 sans perte. |
| **7 — Messages suivis, modification seule** | v0.6 | Déclaration d'un message suivi (nom, webhook, lien ou identifiant, fil éventuel) avec aide illustrée et vérification auprès de Discord ; rechargement du contenu actuel dans l'éditeur ; modification sur place après confirmation ; pièces jointes conservées. **Aucun renvoi ni suppression** ; « Retirer de la liste » ne touche pas Discord. Quota de 100. |
| **8 — Légal, sécurité, version finale et recette** | v1.0.0 | Mentions légales (saisies dans `install.php`), confidentialité (messages suivis compris), CGU, registre des traitements, licences. Purge des comptes inactifs (24 mois) et des journaux (90 jours). Revue de sécurité complète, finitions et contrastes dans les deux thèmes, pied de page, site indexable, mode d'emploi `INSTALLATION.md`, guide de recette `docs/livraisons/v1.0-guide-de-recette.md`, test d'installation sur un hébergement vierge (partiel, voir plus bas). |

## Résultats des tests (livraison v1.0.0)

*Source : `docs/avancement/chiffres-v1.0.0.md`, `docs/recette/lot-8-tests.md`, `docs/recette/installation-vierge-v1.0.md`.*

- **Site PHP (8.5.4)** : **157 réussis, 0 échec, 61 ignorés**. Les 61 ignorés sont les scénarios qui demandent une vraie base MariaDB, absente de l'atelier. Leurs équivalents « en mémoire » (avec le vrai routeur) passent.
- **Interface** : **1 100 tests réussis, 0 échec** (43 fichiers), dont les contrôles de contraste et d'absence de flash de thème.
- **Bout en bout sur l'aperçu** (`tests/e2e/apercu.sh`) : tous réussis (accueil, API, dossiers internes non exposés, en-têtes de sécurité, refus sans session).
- **Exposition** (`verifier-exposition.sh`) : conforme sur l'aperçu ; seul `install.php` répond 200 au lieu de 403, ce qui est normal tant que l'aperçu n'est pas installé.
- **Accessibilité et performance** (axe-core WCAG 2 A et AA, téléphone) : accueil 6 requêtes, 275 Ko, chargement 96 ms ; installeur 11 Ko ; **aucun problème « serious » ou « critical »**.
- **Contrastes** : toutes les paires texte/fond atteignent 4,5:1 (3:1 pour les composants) dans les deux thèmes, installeur compris ; contrôle automatique.
- **Archives v1.0.0** : contrôle final réussi (contenu identique à HEAD, sans `docs/`, `tests/`, `frontend/`, `scripts/` ni `config.local.php`). Empreintes SHA-256 dans `docs/avancement/chiffres-v1.0.0.md`.
- **Installation sur hébergement vierge** : l'étape 1 (prérequis, PHP 8.5) et le refus d'une base erronée ont été vérifiés ; **l'installation complète n'a pas pu l'être dans l'atelier** (voir « Limites »).

## Audit de sécurité

Un audit par lot, tous terminés **sans problème grave ni moyen**. Le dernier (lot 8, v1.0) conclut : **« pas de problème de sécurité »** (ni grave, ni moyen, ni mineur), après relecture des 83 fichiers modifiés. Points vérifiés :

- **Injections SQL** : requêtes préparées partout ; aucune valeur externe concaténée.
- **XSS** : aucun `v-html` ni `innerHTML` dans l'interface ; textes de la base (éditeur, contact) affichés comme texte ; lien `mailto:` limité aux adresses simples.
- **CSRF** : écritures en JSON seulement, contrôle de l'origine et jeton `X-CSRF-Token` ; les purges ne prennent aucun paramètre du visiteur.
- **Secrets** : aucun secret dans l'historique ni les archives ; `config.local.php`, `.env*`, `storage/*` ignorés ; journaux sans lien de webhook, mot de passe, IP ni contenu de message.
- **Dépendances** : `composer audit` (aucun paquet) et `npm audit` (0 vulnérabilité).
- **Fichiers exposés** : archives construites d'après une liste unique ; `storage/`, `config/`, `src/`, `vendor/`, `database/` fermés au web.
- **Sessions et mots de passe** : Argon2id, cookie `HttpOnly`, `SameSite=Strict`, `Secure` en HTTPS, limites par IP hachée.

Deux remarques sans gravité, sans correction demandée : un `UPDATE` et un `INSERT IGNORE` inutiles à chaque appel de `moi` quand la purge n'est pas due ; et une purge qui serait fautive si l'horloge du serveur avançait brutalement de plusieurs années (théorique chez o2switch).

Risques acceptés, documentés dans `docs/securite.md` : par exemple, le lien complet d'un webhook passe par le navigateur le temps d'un envoi.

## Limites connues

- **Tout ce qui demande un vrai Discord reste « À confirmer »** (`docs/rapports/lot-0-tests-discord.md`) : seul l'**envoi** est confirmé. Envoi avec fichier, **lecture** et **modification** d'un message suivi, conservation des pièces jointes, fil, post de forum, image d'embed issue d'une pièce jointe : la recette les confirmera ou non (critères 1, 17 à 21). Si la lecture depuis le navigateur échouait, la fonction passerait par notre serveur (plan B).
- **Les 61 scénarios MariaDB n'ont pas tourné** dans l'atelier (isolation entre comptes, quotas, cascade, purge, pages légales avec valeurs réelles) ; ils sont à rejouer sur l'aperçu installé, avec les parcours avec session.
- **L'installation complète** (tables, configuration, informations légales, verrou, critère 24) n'a pas été faite de bout en bout ; elle reste à vérifier sur l'aperçu puis sur o2switch, ainsi que la **durée de moins de 15 minutes** (critère 22) et la **mise à jour v0.6 vers v1.0** (critère 25).
- **Les `.htaccess` n'ont pas été éprouvés** sur un vrai serveur : six points sont rouges contre `php -S` (attendus). `verifier-exposition.sh` est à relancer sur l'aperçu, puis sur o2switch.
- **Rendu sur vrais appareils** : contrastes et zones tactiles calculés d'après les feuilles de style, pas mesurés sur iPhone, Android ou tablette.
- **Textes légaux non relus par un juriste** : rédigés par l'équipe, **bloquants pour le lancement public** (pas pour la recette). Les coordonnées d'o2switch sont à comparer avec ses mentions publiques.
- **Pas de tâche planifiée** : les purges ne tournent que si quelqu'un ouvre le site.
- **Pas de message avant la suppression d'un compte inactif** (pas d'e-mail) ; pas de récupération de mot de passe.
- **Site indexable** depuis la v1.0 : un site de test doit être protégé par mot de passe.
- **Messages suivis** : seuls les messages envoyés par le webhook déclaré peuvent être modifiés (règle de Discord) ; nom et avatar d'un message déjà publié ne se changent pas.
- Aucun défaut mineur noté après gel dans `docs/recette/apres-recette.md`.

## Hors périmètre

Écartés volontairement ou impossibles (cahier des charges § 3) :

- supprimer un message publié sur Discord depuis le site, et renvoyer un message suivi (à la demande de MilFister) ;
- modifier un message qui n'a pas été envoyé par le webhook déclaré ;
- bot Discord, connexion « avec Discord », liste automatique des membres et des rôles, boutons d'action ;
- e-mail, récupération de mot de passe, connexion par réseaux sociaux ;
- application native, publicité, traceurs tiers.

Idées possibles plus tard, non promises : historique des envois, import d'un message d'un autre outil, dossiers ou étiquettes, mise en ligne automatique par Git cPanel, envoi ou modification programmés ou récurrents (demanderait une tâche planifiée et un relais par le serveur), partage public (avis d'un juriste d'abord), éditeur visuel « type Word », interface en anglais, monétisation (avis d'un expert-comptable d'abord).

## Ce qui reste à faire

1. **La recette** par MilFister, avec un vrai salon Discord de test : `docs/livraisons/v1.0-guide-de-recette.md` (critères 1 à 30, dont 6 vérifiés par l'équipe). Renvoyer le compte rendu **sans jamais écrire le jeton d'un webhook**, puis supprimer le webhook de test.
2. Installer sur un hébergement vierge en suivant seulement `INSTALLATION.md`, chronomètre en main.
3. Les corrections éventuelles qui en sortent (v1.0.x), puis la mise à jour du tableau de `docs/rapports/lot-0-tests-discord.md`.
4. La **relecture juridique** des textes légaux, avant la mise en ligne publique.
