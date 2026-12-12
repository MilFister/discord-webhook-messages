# Revue du lot 6 : « Lot 5 — Comptes, webhooks et messages enregistrés (v0.5) »

## Ce que j'ai vérifié

- **Historique** : 36 commits (`git log main..HEAD`), 111 fichiers dans `git diff main...HEAD`.
- **Tests du site** : `php tests/run.php` donne **130 réussis, 0 échec, 41 ignorés**. Les 41 ignorés sont les scénarios MariaDB, sautés proprement sans `DB_*`.
- **Tests de l'interface** : `npm test` donne **624 réussis, dans 30 fichiers**.
- **Compilation** : `npm run build` laisse `git status` propre. `public/` correspond donc aux sources.
- **Contrôle de livraison** : `bash scripts/controle-livraison.sh docs/avancement/lot-5.md` est **en échec** (voir B1).
- **Commit d'architecture** : un seul commit `docs:` (`2eae22f`), qui ne touche que `docs/architecture.md`.
- **Secrets** : aucun fichier de secret suivi par git.
- **Serveur, relu en entier** :
  - routeur et gardes ;
  - `Authenticator`, `RateLimiter`, session et cookie ;
  - `Csrf`, `Request`, `JsonResponse` ;
  - contrôleurs des comptes, des webhooks, des messages et de l'export ;
  - `MessageContent`, `WebhookCipher`, `WebhookUrl`, `AppKey`, `Config` ;
  - dépôts PDO, `schema.sql`, `SchemaMigrator` ;
  - scripts externes de sécurité.
- **Interface** : un agent a relu le code ajouté dans `frontend/src` en le comparant à l'architecture §17.10 et aux maquettes. J'ai vérifié moi-même le point bloquant B2 dans le code.

## Points forts

- **Routeur** :
  - les gardes sont centralisées, dans cet ordre : 415, origine, base, 401, puis jeton CSRF ;
  - une écriture connectée sans jeton répond 403 ;
  - aucun en-tête CORS n'est envoyé, et `OPTIONS` répond 405.
- **Limites** :
  - chaque essai est noté avant la vérification du mot de passe, donc des requêtes en rafale ne contournent pas la limite ;
  - le 5ᵉ échec répond 429, avec `retry_at` et `Retry-After` ;
  - l'inscription est limitée par IP, et le champ piège est compté ;
  - pour un identifiant inconnu, le mot de passe est comparé à un hash factice du même algorithme.
- **Sessions** :
  - cookie en `HttpOnly`, `SameSite=Strict`, `Secure` en HTTPS, avec le chemin de base et un garde-fou si le site a été déplacé ;
  - `use_strict_mode` est actif, et la session est régénérée à l'inscription, à la connexion et au changement de mot de passe ;
  - `auth_version` invalide les autres appareils après un changement de mot de passe.
- **Webhooks** :
  - liens chiffrés (`secretbox`, un nonce à chaque écriture), seulement `hint` en clair ;
  - `webhook-lien` exige un `POST` avec CSRF, répond en `no-store`, et seulement au propriétaire ;
  - sans clé : erreur 503 en français, et aucune clé n'est générée ;
  - `AppKey` gère la copie de secours, l'empreinte et le cas `mismatch`.
- **Messages** :
  - le contenu passe par une liste blanche stricte : ni `webhookUrl` ni fichier ;
  - la limite de 64 Ko est mesurée sur le JSON normalisé ;
  - les quotas (50 et 200) sont contrôlés sous verrou `FOR UPDATE`.
- **Isolation** : chaque requête porte `AND user_id = ?`, et une ressource d'un autre compte donne la même 404 qu'une ressource absente.
- **Export** : fichier JSON lisible, téléchargé en pièce jointe, conforme au §17.8.4.
- **Schéma** : `schema.sql` est en version 2, rejouable, sans `DROP` ni `TRUNCATE`, avec `ON DELETE CASCADE` depuis `users`.
- **Interface** :
  - le lien complet d'un webhook enregistré reste en mémoire seulement, et le DOM n'en montre que le nom et « …a1b2 » ;
  - toutes les URL sont relatives, et le jeton CSRF est envoyé sur chaque écriture ;
  - l'ouverture d'un message enregistré demande une confirmation ;
  - le thème suit le compte, sans flash au chargement ;
  - `#/editeur` et `#/envoi` marchent toujours ;
  - aucun `v-html`.
- **Documents** : `INSTALLATION.md` explique la mise à jour depuis la v0.4, et le guide de test couvre les critères 12 à 16. La migration du schéma v1 → v2 sur MariaDB est explicitement signalée comme non vérifiée dans l'atelier.

## Points bloquants

### B1. Les archives v0.5.0 et les chiffres de `lot-5.md` sont périmés

- **Cause** : les ZIP de `dist/` ont été construits au commit `e1567e2`, avant cinq commits d'interface (`5b7826c`, `9dc409a`, `ed08774`, `74c8510`, `6596eb5`).
- **Fichiers compilés** : les ZIP contiennent les anciens fichiers (`index-C6RMAuXF.js`, `index-BO_opn_d.css`…), et non ceux de `public/` (`index-CPUpZNmS.js`, `index-D44K55uR.css`, `annonceSeuil-IpQ0jwt0.js`…).
- **Chiffres des tests** : `lot-5.md` annonce 603 tests dans 29 fichiers ; il y en a 624 dans 30.
- **Empreintes** : il faudra mettre à jour celles du document après la reconstruction des archives.
- **Conséquence** : la v0.5.0 livrée n'aurait aucune des cinq corrections d'interface : modifications gardées quand la session prend fin, avertissement de clé indisponible, pastille de compte, thème, accessibilité des formulaires.

### B2. Un changement de compte dans un autre onglet n'est pas détecté

- **Où** : `frontend/src/api/client.js:94-101` et `frontend/src/state/compte.js:61-83`.
- **Cause** : sur un `403 csrf_failed`, le client relit `moi` et rejoue la requête. Si `moi` renvoie un autre utilisateur, `adopter()` remplace simplement `compte.utilisateur`, sans appeler `oublierCompte()`.
- **Scénario** :
  1. Dans l'onglet 1, le compte A est connecté, avec un message ouvert et un webhook enregistré choisi.
  2. Dans l'onglet 2, A se déconnecte, puis B se connecte.
  3. Dans l'onglet 1, A clique sur « Enregistrer dans ma bibliothèque ».
  4. Résultat : le message de A est créé **dans le compte de B**.
- **Ce qui reste en plus pour B** : les listes de A, et surtout le lien complet du webhook de A, gardé en mémoire dans `destination.js`. B peut donc envoyer vers ce webhook.
- **Conséquence** : l'isolation entre comptes est rompue, et le lien complet survit au changement de compte.

## Points mineurs

- **M1. Chiffres périmés dans `docs/securite.md` §10.3** : la section annonce 119 tests PHP et 603 tests d'interface, et dit que « l'interface n'a pas été modifiée ».
- **M2. `AppKey::ensure()` à chaque requête de compte** : la copie de secours de la clé est relue à chaque fois, ce qui est inutile.
- **M3. Courses et états restants dans l'interface** :
  - si on touche « Nouveau message » pendant un `enregistrerSous`, l'éditeur vidé reste lié au message tout juste créé ;
  - dans `EnregistrerMessage.vue`, le texte de réussite ou d'erreur reste affiché après un changement de compte ou « Nouveau message » ;
  - si la session a expiré entre deux visites, le contenu d'un message enregistré reste dans l'éditeur ;
  - une déconnexion qui échoue (réseau) est présentée comme réussie ;
  - une session finie détectée par la voie « 403 puis `moi` » n'affiche pas « Votre session a pris fin ».
- **M4. Accessibilité de la bibliothèque et de l'enregistrement** :
  - le focus ne revient pas au bouton déclencheur après « Annuler » ;
  - le panneau « Supprimer » ne reçoit pas le focus ;
  - « Ajouter un webhook » est en `disabled` au lieu d'`aria-disabled`, donc son explication n'est pas atteignable au clavier ;
  - l'erreur sur le nom n'est pas reliée au champ (`aria-invalid`, `aria-describedby`).
- **M5. « ＋ Nouveau message » de la bibliothèque** : c'est un simple lien vers l'éditeur, qui rouvre le message en cours au lieu d'en créer un nouveau.

## Conformité aux critères des tâches

| Tâche | Verdict |
|---|---|
| Architecture | Conforme |
| Serveur : comptes, sessions, CSRF, limites | Conforme |
| Serveur : webhooks et messages | Conforme |
| Interface : comptes | Conforme, sauf M3 et M4 |
| Interface : bibliothèque et envoi | **Non conforme** (B2) |
| Durcissement | Conforme ; chiffres périmés (M1) |
| Livraison v0.5.0 | **Non conforme** (B1) |
