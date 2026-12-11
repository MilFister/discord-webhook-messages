# Point d'avancement — lot 0 (v0.1)

*11 décembre 2026*

## Ce qui est fait

- **Le socle** : l'interface (Vue), une petite API PHP qui dit si le site est installé et si la base répond, et le schéma de la base (`database/schema.sql`, rejouable sans erreur).
- **install.php en 6 étapes** : vérifications, accès à la base, création des tables, clé secrète, pages légales, verrouillage. Une fois l'installation finie, il refuse de se relancer.
- **La page d'accueil v0.1** : nom du site, version 0.1.0 en bas de page, état de la base, et trois thèmes (automatique, clair, sombre) sans éclair blanc au chargement.
- **Les protections de sécurité** : en-têtes de sécurité, règles strictes sur ce que la page peut charger, code et configuration inaccessibles depuis le web, site non indexé par les moteurs de recherche. Détails dans `docs/securite.md`.
- **L'archive v0.1** : elle se construit bien (vérifié aujourd'hui). Deux fichiers : une archive complète et une archive de mise à jour. Mode d'emploi : `INSTALLATION.md`. Guide de test : `docs/livraisons/v0.1-guide-de-test.md`.
- **La page de test Discord** : `tests/navigateur/discord-webhook.html`.
- **Tests automatiques** : 30 réussis, 0 échec, 2 ignorés. Les deux tests ignorés sont ceux qui rejouent le schéma deux fois sur une vraie base et qui vérifient la mise à jour automatique de la base : l'atelier n'a pas de base de données.

Pas encore vérifié : l'installation sur un vrai compte o2switch.

## Résultat des tests navigateur → Discord

Testé sans vrai webhook (avec un faux lien). Discord autorise bien les appels depuis un navigateur.

- **Envoi** : À confirmer. CORS autorisé par Discord pour le préliminaire et la requête réelle ; reste à voir une réponse 200 avec un vrai webhook.
- **Lecture** : À confirmer. CORS autorisé par Discord pour le préliminaire et la requête réelle ; reste à voir une réponse 200 avec un vrai webhook.
- **Modification** : À confirmer. CORS autorisé par Discord pour le préliminaire et la requête réelle ; reste à voir une réponse 200 avec un vrai webhook.
- Envoi avec fichier, fil, image jointe dans un embed : À confirmer (vrai webhook nécessaire).

**Décision** : l'envoi direct par le navigateur est conservé. **Le plan B (relais PHP) n'est pas activé** pour l'instant. Décision provisoire : si le test avec un vrai webhook échoue, le plan B s'active pour l'envoi, la lecture et la modification ensemble.

Détails : `docs/rapports/lot-0-tests-discord.md`.

## Ce qui reste

- **Lot 1** : maquettes et thèmes.
- **Lot 2 (v0.2)** : thèmes, texte mis en forme, envoi par lien collé.
- **Lot 3 (v0.3)** : embeds complets et aperçu fidèle ; site utilisable sans compte.
- **Lot 4 (v0.4)** : fichiers, mentions, dates, options d'envoi.
- **Lot 5 (v0.5)** : comptes, webhooks et messages enregistrés.
- **Lot 6 (v0.6)** : messages suivis (rechargement, modification).
- **Lot 7 (v1.0)** : pages légales et version finale, prête pour la recette.

## Blocages éventuels

- **Pas de webhook de test** : les tests Discord ne sont faits qu'à moitié. Ils ne bloquent pas le lot 1, mais le plan B dépend de ton test.
- **Maquettes pas encore validées** : cela bloquera la suite de l'interface.

## Ce que l'on attend de toi

1. **Tester Discord avec un vrai webhook** — *non bloquant pour le lot 1, mais nécessaire pour confirmer la décision sur le plan B.*
   - Crée un serveur Discord de test et un webhook dans un salon.
   - Sur un ordinateur, télécharge le fichier `discord-webhook.html` (MilForge te le joint à ce message ou t'en donne le lien), puis ouvre-le d'un double-clic dans Chrome, Firefox ou Edge. Colle ensuite le lien du webhook.
   - Appuie dans l'ordre sur 1, 2, 3, 4, 5.
   - Appuie sur « Copier le compte rendu » et renvoie-le (il ne contient pas le jeton).
   - Marche à suivre complète : `docs/rapports/lot-0-tests-discord.md`.
2. **Préparer le sous-domaine de test et la base MySQL** — *non bloquant, facultatif.* Utile pour installer la v0.1.
3. **Valider les maquettes** de `docs/maquettes/` sur ton téléphone, en thème clair et en thème sombre — *bloquant pour la suite de l'interface.*

## Comment tester la v0.1

- Archive : MilForge te l'envoie avec ce point d'avancement, tu n'as rien à chercher dans le dépôt. Elle arrive sous le nom `discord-webhook-messages-v0.1.0.zip` (pour une première installation), et `discord-webhook-messages-v0.1.0-mise-a-jour.zip` pour une mise à jour d'un site déjà installé.
- Vérification (facultative) : chaque archive est accompagnée de son empreinte, `discord-webhook-messages-v0.1.0.zip.sha256` et `discord-webhook-messages-v0.1.0-mise-a-jour.zip.sha256`. Elle sert à contrôler que le fichier reçu est intact.
- Installation sur o2switch : facultative à ce stade. Le cahier des charges ne demande rien d'obligatoire à la fin du lot 0 ; tu peux l'essayer si tu as préparé le sous-domaine de test, sinon attends la suite.
- Installation : suis `INSTALLATION.md`.
- Quoi essayer : `docs/livraisons/v0.1-guide-de-test.md` (une vingtaine de minutes).
