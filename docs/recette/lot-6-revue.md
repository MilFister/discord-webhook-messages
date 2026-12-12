# Revue du lot 6 : « Lot 5 — Comptes, webhooks et messages enregistrés (v0.5) »

## Ce que j'ai vérifié

- **Historique** : 42 commits dans `git log main..HEAD` et 112 fichiers dans `git diff main...HEAD`. Six commits sont arrivés depuis la revue précédente (`docs/recette/lot-6-revue.md`) : `bd79864`, `e4dcf37`, `276adc2`, `99bf143`, `c68ec6e`, et la revue elle-même.
- **Tests du site** : `php tests/run.php` donne **131 réussis, 0 échec, 41 ignorés**. Les 41 ignorés sont les scénarios MariaDB, sautés proprement sans `DB_*`. L'atelier n'a pas MariaDB.
- **Tests de l'interface** : `npm test` donne **661 réussis, dans 31 fichiers**.
- **Compilation** : `npm run build` laisse `git status` propre. `public/` correspond donc aux sources.
- **Contrôle de livraison** : `bash scripts/controle-livraison.sh docs/avancement/lot-5.md` est **EN ÉCHEC** (voir B1).
- **Serveur, relu** :
  - routeur et gardes (`Api`, `Guard`, `Context`) ;
  - `Csrf`, `SessionCookie`, `PhpSessionStore`, `Authenticator`, `RateLimiter` ;
  - contrôleurs des webhooks, des messages et de l'export ;
  - `MessageContent`, `WebhookCipher` ;
  - dépôts PDO des comptes, des essais et des webhooks ;
  - le diff de `AppKey` (`c68ec6e`).
- **Interface, relue** :
  - `api/client.js`, `state/compte.js`, `state/destination.js` ;
  - `ChoixWebhook.vue`, les changements d'`EnvoiMessage.vue`, `envoi.js` et `webhook.js` ;
  - les diffs `276adc2` et `99bf143` (`EcranBibliotheque.vue`, `EnregistrerMessage.vue`, `EcranCompte.vue`, `bibliotheque.js`).
- **Documents, relus** :
  - `docs/livraisons/v0.5-guide-de-test.md`, `docs/avancement/lot-5.md` ;
  - `docs/securite.md` §10 ;
  - les passages d'`INSTALLATION.md` sur la clé.
- **Archives** : contenu des deux ZIP v0.5.0 listé. L'archive de mise à jour ne contient ni `install.php`, ni `config.local.php`, ni `storage/`, ni `docs/` ou `tests/`. `VERSION` vaut `0.5.0`.

## Ce qui est corrigé depuis la revue précédente

- **B2, changement de compte dans un autre onglet** : corrigé.
  - `adopter()` détecte un autre utilisateur et appelle `oublierCompte({ sessionFinie: true })`.
  - Le client ne rejoue pas la requête : il renvoie `409 account_changed`, avec « Un autre compte s'est connecté… ».
  - Le lien du webhook gardé en mémoire (`destination.js`) est effacé par `surOubliCompte`.
- **M2, copie de secours relue à chaque requête** : corrigé. La copie n'est plus relue que par la route `etat` (`ensure($pdo, true)`), et l'architecture §17.14 est à jour.
- **M3, courses et états restants** : corrigé.
  - Un compteur de génération protège `ouvrirMessage` et `enregistrerSous`.
  - `EnregistrerMessage` est remis à zéro à la déconnexion et sur « Nouveau message ».
  - Le marqueur `dwm.ouvert` est effacé quand la session a expiré au démarrage.
  - Une déconnexion non confirmée est signalée.
  - « ＋ Nouveau message » passe par le flux de l'éditeur, qui reste monté (`v-show`).
- **M4, accessibilité** : corrigé.
  - Le focus revient au bouton déclencheur après « Annuler ».
  - Le panneau « Supprimer » (`alertdialog`, `tabindex=-1`) reçoit le focus.
  - Les boutons utilisent `aria-disabled`, avec une garde dans leur gestionnaire.
  - L'erreur de renommage est reliée au champ.
- **M5, « Nouveau message » de la bibliothèque** : corrigé.

## Points forts confirmés

- **Gardes centralisées**, dans cet ordre : 415, origine (`Sec-Fetch-Site`, `Origin`), base, 401, jeton CSRF. `OPTIONS` répond 405, sans en-tête CORS.
- **Connexion** :
  - l'essai est noté avant la vérification du mot de passe ;
  - le 5ᵉ échec répond 429, avec `Retry-After` et une heure de déblocage ;
  - le hash factice suit l'algorithme du serveur.
- **Sessions** :
  - cookie `HttpOnly`, `SameSite=Strict`, `Secure` en HTTPS, posé sur le chemin de base ;
  - `use_strict_mode` actif et régénération de la session ;
  - `auth_version` invalide les autres appareils après un changement de mot de passe.
- **Webhooks** :
  - lien chiffré (`secretbox`, un nonce par écriture) ;
  - `url_lookup` est une empreinte avec clé (`generichash`, clé dérivée), seul `url_hint` est en clair ;
  - `webhook-lien` exige un `POST` avec CSRF, répond en `no-store, private`, et seulement au propriétaire ;
  - un jeton démesuré est refusé en 422.
- **Messages** :
  - liste blanche stricte ;
  - 64 Ko mesurés sur le JSON normalisé ;
  - quotas contrôlés sous `SELECT … FOR UPDATE` ;
  - même 404 pour une ressource d'un autre compte que pour une ressource absente.
- **Export** : JSON lisible en pièce jointe, `no-store`, `url: null` avec `url_unavailable` quand la clé manque.
- **Interface** :
  - le lien complet reste dans un `shallowRef` de module, jamais dans le DOM, `localStorage`, le brouillon ou l'URL ;
  - seul « …a1b2 » s'affiche ;
  - toutes les adresses sont relatives (`api/index.php?route=…`).
- **Guide de test** : il couvre les critères 12 à 16, dont l'isolation au test 19. Il prévient que la limite par IP est collective sur l'aperçu.

## Points bloquants

### B1. Les archives v0.5.0 et les chiffres des documents sont de nouveau périmés

- **Cause** : les ZIP de `dist/` (`416859ff…` et `e287ec3f…`) datent de `e4dcf37`. Trois commits sont venus après :
  - `276adc2` : interface ;
  - `99bf143` : interface ;
  - `c68ec6e` : `src/Security/AppKey.php` et `src/Http/StatusController.php`.
- **Fichiers compilés** : les archives contiennent `index-i-kLjI9J.js`, `index-D44K55uR.css`, `EcranBibliotheque-vCbQxFbh.js`… ; `public/` contient `index-lM3cLnWi.js`, `index-BhRgHFsM.css`, `EcranBibliotheque-DOTLCh4y.js`.
- **Fichiers PHP** : `AppKey.php` dans les archives est l'ancienne version.
- **Chiffres** : `docs/avancement/lot-5.md` et `docs/securite.md` §10.3 annoncent 130 tests PHP et 628 tests d'interface dans 30 fichiers. Il y en a **131**, et **661 dans 31**.
- **Contrôle** : `scripts/controle-livraison.sh` échoue sur ces trois points.
- **Conséquence** : la v0.5.0 livrée n'aurait ni les corrections des courses, ni celles d'accessibilité, ni celle d'AppKey.

### B2. « Ajouter un webhook » : les erreurs sont loin du formulaire et ne sont pas reliées au champ

- **Où** : `frontend/src/components/EcranBibliotheque.vue`, vers les lignes 261 et 350 à 358.
- **Erreurs concernées** : lien invalide, webhook supprimé chez Discord, `webhook_exists`, quota de 50, clé indisponible.
- **Cause** : ces erreurs vont dans `erreur`, affiché par le `<NoteErreur>` du haut de page (ligne 261), au-dessus des quotas et de toute la liste.
- **Conséquence sur téléphone** : avec quelques webhooks, ce message est hors de l'écran. La personne voit seulement le bouton repasser de « Vérification… » à « Vérifier et ajouter ».
- **Champ du lien** : `#webhook-lien` n'a ni `aria-invalid`, ni `aria-describedby` vers l'erreur. Les formulaires de renommage ont pourtant été corrigés dans `99bf143`.
- **Critères touchés** : WCAG 3.3.1 et 1.3.1, et l'objectif de la tâche « Accessibilité de la bibliothèque et de l'enregistrement d'un message ».

## Points mineurs

- **M1. « Déconnexion non confirmée par le site. Réessayez. »** (`state/compte.js`, `deconnecter`) :
  - l'interface est déjà passée en anonyme, donc il n'y a plus de bouton « Se déconnecter » pour réessayer ;
  - au rechargement, le serveur peut encore reconnaître la session ;
  - le texte devrait dire quoi faire, par exemple : « Rechargez la page, puis déconnectez-vous de nouveau. »
- **M2. Changement de compte détecté par les écritures seulement** :
  - le 403, puis la relecture de `moi`, ne viennent que d'un `POST` ;
  - une lecture `GET` (`messages`, `webhooks`, `message`) faite dans l'onglet 1 après une connexion de B dans l'onglet 2 renvoie déjà les données de B ;
  - elles s'affichent alors sous le nom de A, jusqu'au prochain `POST`.
  - C'est le même navigateur, donc la gravité est faible. Relire `moi` au retour sur l'onglet (`visibilitychange`) fermerait ce cas.

## Conformité aux critères des tâches

| Tâche | Verdict |
|---|---|
| Architecture du lot 5 | Conforme |
| Serveur : comptes, sessions, CSRF, limites | Conforme |
| Serveur : webhooks et messages, quotas | Conforme |
| Interface : comptes et thème | Conforme (M1 mineur) |
| Interface : bibliothèque et choix du webhook | Conforme, sauf B2 (accessibilité) |
| Durcissement et documentation de sécurité | Chiffres périmés dans §10.3 (lié à B1) |
| Livraison v0.5.0 | **Non conforme** (B1 : archives et chiffres périmés, contrôle en échec) |
| Points sans critère écrit (AppKey, 401, critère 14, clé indisponible, pastille, thème, accessibilité des formulaires, 403 puis `moi`, courses, accessibilité de la bibliothèque, copie de secours) | Faits et testés |

**Ordre conseillé** : corriger d'abord B2 et les mineurs, puis reconstruire les archives et mettre à jour les documents (B1) en dernier, pour qu'elles ne soient pas périmées une troisième fois.
