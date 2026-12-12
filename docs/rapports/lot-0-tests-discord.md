# Lot 0 — Test navigateur → Discord

*Date du test : 11 décembre 2026. Aucun webhook réel n'était disponible (P1).*

## Décision

**Décision** : l'envoi direct par le navigateur est conservé. **Le plan B (relais PHP) n'est pas activé** pour l'instant.

Justification : Discord répond aux requêtes préliminaires (OPTIONS) et aux requêtes réelles avec `Access-Control-Allow-Origin` égal à l'origine demandée, et annonce `POST, GET, PUT, PATCH, DELETE` comme méthodes et `Content-Type` comme en-tête autorisé. Il n'y a **aucun refus net** : le plan B n'est donc pas justifié.

Décision provisoire : si le test avec un vrai webhook échoue, le plan B s'active pour l'envoi, la lecture et la modification ensemble (la page de test est décrite plus bas).

## Mise à jour du 11 décembre 2026 : envoi confirmé

MilFister a répondu « Maquettes OK et envoi OK » : l'**envoi réel vers un vrai webhook Discord fonctionne** depuis le navigateur. **Le plan B (envoi par le serveur PHP) n'est pas nécessaire.** La « décision provisoire » ci-dessus ne s'applique plus pour l'envoi.

Les autres opérations (lecture, modification, fil, fichier, image d'une pièce jointe) n'ont pas été citées dans sa réponse : elles restent « À confirmer » dans le tableau ci-dessous, à vérifier avec un vrai webhook aux lots 4 (fichiers) et 6 (lecture et modification).

## Ce qui a été vérifié

`tests/navigateur/verifier-cors.sh`, lancé depuis l'atelier (réseau disponible), origine simulée `https://exemple.fr`, webhook **factice** (identifiant et jeton bidons). Les codes 404 sont normaux : le webhook n'existe pas.

| Requête | HTTP | Allow-Origin | Allow-Methods |
|---|---|---|---|
| OPTIONS pour POST | 200 | `https://exemple.fr` | POST, GET, PUT, PATCH, DELETE |
| OPTIONS pour GET | 200 | `https://exemple.fr` | idem |
| OPTIONS pour PATCH | 200 | `https://exemple.fr` | idem |
| OPTIONS pour PATCH avec `thread_id` | 200 | `https://exemple.fr` | idem |
| POST réel `?wait=true` | 404 | `https://exemple.fr` | idem |
| POST réel avec `thread_id` | 404 | `https://exemple.fr` | idem |
| GET réel d'un message | 404 | `https://exemple.fr` | idem |
| PATCH réel d'un message | 404 | `https://exemple.fr` | idem |

Même vérification avec l'origine **`null`** (`bash tests/navigateur/verifier-cors.sh null`), celle d'une page ouverte directement depuis un fichier sur un ordinateur :

| Requête | HTTP | Allow-Origin |
|---|---|---|
| OPTIONS pour POST, GET et PATCH (préliminaires) | 200 | `null` (autorisés) |
| POST, GET et PATCH réels (requêtes réelles) | 404 (webhook factice) | `null` (autorisés) |

La page de test fonctionne donc à l'identique ouverte d'un double-clic depuis un fichier.

`Access-Control-Allow-Headers` contient `Content-Type` (et de nombreux autres en-têtes). Les erreurs (404) portent aussi les en-têtes CORS : le navigateur pourra donc lire le message d'erreur de Discord.

## Conclusion par opération

> **Mise à jour du lot 6 (12 décembre 2026).** La lecture, la modification, le fil et l'image d'une pièce jointe restent **« À confirmer »** : aucun test avec un vrai webhook n'a pu être fait dans l'atelier (ni Discord, ni navigateur). Ils seront confirmés, ou non, par le retour de MilFister sur `docs/livraisons/v0.6-guide-de-test.md` (tests 3 à 7). Ce tableau sera mis à jour à ce moment-là.

> **Mise à jour du lot 7 (12 décembre 2026).** Rien n'a changé : aucun test avec un vrai Discord n'a pu être fait dans l'atelier. Les points « À confirmer » ci-dessous seront confirmés, ou non, par la **recette v1.0** (`docs/livraisons/v1.0-guide-de-recette.md`) : envoi avec fichier et photo (critère 1), lecture (critère 17), modification et pièces jointes conservées (critère 18), fil et post de forum (critère 21), erreurs d'un message étranger ou supprimé (critère 19). Ce tableau sera mis à jour avec le compte rendu de MilFister, pas avant.

| Opération | Statut | Détail |
|---|---|---|
| **Envoi** (POST `?wait=true`, JSON) | **Confirmé** (11 décembre 2026, par MilFister) | CORS autorisé par Discord ; envoi réel réussi vers un vrai webhook. Plan B inutile. |
| **Envoi avec fichier** (multipart) | **À confirmer** | Un multipart avec `payload_json` et `files[0]` n'exige pas d'en-tête de plus que `Content-Type`, mais seul un vrai envoi le prouve. |
| **Lecture** (GET `/messages/{id}`) | **À confirmer** | CORS autorisé par Discord pour le préliminaire et la requête réelle ; reste à voir une réponse 200 avec un vrai webhook. |
| **Modification** (PATCH `/messages/{id}`) | **À confirmer** | CORS autorisé par Discord pour le préliminaire et la requête réelle ; reste à voir une réponse 200 avec un vrai webhook. Ne conserve les pièces jointes que si on ne les mentionne pas : à vérifier à l'étape 5. |
| **Fil** (`?thread_id=`) | **À confirmer** | Préliminaire accepté ; le comportement réel dépend du fil. |
| **Image d'embed issue d'une pièce jointe (M3)** | **À confirmer** | On ignore encore si Discord renvoie `attachment://` ou une adresse temporaire. L'étape 5 le dit. |

## Si le plan B devait s'activer (rien n'est implémenté ici)

Il suffirait de brancher le relais à l'emplacement prévu (`docs/architecture.md` §12). Il impliquerait :

- des **limites d'envoi par IP et par compte** ;
- de n'accepter que les **adresses Discord officielles** (`discord.com`, `discordapp.com`, `canary.discord.com`, `ptb.discord.com`) ;
- de respecter la **taille d'envoi PHP d'o2switch** pour les fichiers ;
- de compléter la **politique de confidentialité** (nos serveurs verraient les liens de webhooks et les fichiers) ;
- de retirer les domaines Discord de la CSP `connect-src`.

## Marche à suivre pour MilFister

1. Sur Discord, créez **un serveur de test** (« Ajouter un serveur » → « Créer le mien »).
2. Dans un salon : **Modifier le salon → Intégrations → Webhooks → Nouveau webhook → Copier l'URL du webhook**. (Facultatif : créez un fil dans ce salon et notez son identifiant.)
3. **Sur un ordinateur**, téléchargez le fichier `discord-webhook.html` (MilForge vous le fournit en pièce jointe ou par lien), puis ouvrez-le d'un double-clic dans Chrome, Firefox ou Edge. Un ordinateur est nécessaire : ne l'ouvrez pas sur un téléphone. *(Variante pour l'équipe seulement : `php -S 127.0.0.1:8001 -t tests/navigateur`, puis `http://127.0.0.1:8001/discord-webhook.html`.)*
4. Collez le lien du webhook (il n'est ni affiché en entier ni conservé).
5. Appuyez dans l'ordre sur **1, 2, 3, 4, 5** et vérifiez dans Discord que le message a été envoyé, puis modifié, avec son image.
6. Appuyez sur **« Copier le compte rendu »** et renvoyez-le tel quel : il ne contient pas le jeton.
7. Une fois le test fait, **supprimez le webhook** de test dans Discord s'il ne sert plus.
