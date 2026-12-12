# Revue du lot 6 : « Lot 5 — Comptes, webhooks et messages enregistrés (v0.5) »

## Ce que j'ai vérifié

- **Historique** : `git log main..HEAD` donne 24 commits ; j'ai relu `git diff main...HEAD` (104 fichiers).
- **Tests** :
  - `php tests/run.php` : **119 réussis, 0 échec, 41 ignorés**. Les 41 demandent MariaDB et sont sautés proprement sans `DB_*`.
  - `npm test` : **603 réussis** sur 29 fichiers.
- **Compilation** : j'ai relancé `npm run build`, et `git status` reste propre. `public/` correspond donc bien aux sources.
- **Archives** : les fichiers `.sha256` sont vérifiés (OK) et les empreintes sont identiques à celles de `docs/avancement/lot-5.md`. L'archive de mise à jour ne contient ni `install.php`, ni `config.local.php`, ni `storage/`, ni `docs/`, ni `tests/`.
- **Secrets et injection HTML** : aucun secret suivi par git, aucun `v-html`, `innerHTML` ou `console.*` dans `frontend/src`.
- **Commit d'architecture** : `2eae22f` est un seul commit `docs:`, qui ne modifie que `docs/architecture.md`.

## Les points forts

- **Serveur** :
  - Chaque requête est filtrée par `user_id`, et la ressource d'un autre compte donne une réponse `404` identique à une ressource absente.
  - Les gardes sont centralisées dans le routeur, dans cet ordre : 415, origine, base, 401, puis jeton CSRF.
  - Les essais de connexion sont notés *avant* la vérification, ce qui empêche de contourner la limite par des requêtes en rafale. Le mot de passe d'un identifiant inconnu est quand même comparé à un hash factice.
  - Mots de passe en Argon2id, avec repli bcrypt pré-haché.
  - Le cookie de session porte `HttpOnly`, `SameSite=Strict`, `Secure` en HTTPS, et le chemin de base avec un garde-fou.
- **Webhooks** :
  - Liens chiffrés avec `secretbox` et un nonce par lien ; doublons repérés par une empreinte à clé.
  - La liste ne donne que le nom et `hint`. Le lien complet ne sort que par `POST webhook-lien` (`no-store, private`), et il n'est jamais journalisé.
- **Messages** :
  - Le contenu passe par une liste blanche stricte : `webhookUrl` et les fichiers sont refusés en `422`.
  - La limite de 64 Ko porte sur le JSON stocké. Les quotas sont contrôlés sous le verrou du compte.
- **Interface** :
  - Le lien complet n'est gardé qu'en mémoire (`destination.js`), jamais dans le champ, le brouillon, `localStorage` ou l'adresse.
  - Adresses relatives partout, avec le jeton CSRF gardé en mémoire et un nouvel essai en cas de 403.
  - Textes et structure conformes à `compte-mobile.html`.
  - L'éditeur reste monté pendant les écrans de compte, et le site marche toujours sans compte.
- **Scripts externes** : les ajouts aux scripts de sécurité n'envoient que des `POST {}` refusés avant tout traitement. Ils ne créent rien sur le site testé.

## Points bloquants

### B1. La copie de secours de la clé (`AppKey`) n'existe pas, mais quatre documents affirment le contraire

L'architecture (§17.6.1, §17.6.4, §17.11.3) règle le point ouvert §16-1 grâce à trois mécanismes :
- une copie de la clé dans `storage/app-key.php` ;
- une empreinte de la clé dans `settings.app_key_id` ;
- une réponse `503 encryption_key_mismatch` quand la clé a changé.

Rien de tout cela n'est codé : pas de `src/Security/AppKey.php`, et `Config::load()` ne lit que `config.local.php`. Le report est noté dans `docs/securite.md` avec pour seule raison « pas encore développé ». Pourtant, plusieurs documents affirment le contraire :
- `INSTALLATION.md` : « Le site en garde aussi une copie de secours dans `storage/`. » C'est **faux**.
- `docs/avancement/lot-5.md` le dit deux fois (« Clé de chiffrement conservée » et la partie « Écarts »).
- `docs/architecture.md` §16 annonce le point 1 comme « **Réglé au lot 5** ».
- `docs/securite.md` §9 dit que « la question des livraisons est réglée par §17.11.3 », mais deux lignes plus bas marque la même chose comme reportée.

**Conséquence** : les livraisons de MilForge ne garantissent pas la conservation de `config/`. Si `config.local.php` est perdu ou remplacé, tous les webhooks enregistrés deviennent illisibles (`500 webhook_unreadable`) et rien ne permet de les retrouver. MilFister croit pourtant être protégé.

S'y ajoutent deux éléments promis par l'architecture et absents : le champ `webhook_encryption` de la route `etat`, et le cas `mismatch` de `webhooks_available`.

### B2. Une session finie efface sans prévenir les modifications non enregistrées

`oublierCompte()` est aussi appelée sur un `401`, et sur la réponse `moi` qui suit un `403`. Si un message enregistré est ouvert dans l'éditeur, elle appelle alors `reinitialiser()` puis `effacerBrouillon()` (`frontend/src/state/bibliotheque.js`, écouteur `surOubliCompte`).

**Exemple** : MilFister modifie un message sur son téléphone, puis change son mot de passe depuis l'ordinateur. De retour sur le téléphone, il touche « Enregistrer » : le serveur répond `401`, l'éditeur est vidé et le brouillon est effacé. **Les modifications sont perdues**, sans confirmation.

La confirmation n'existe que pour une déconnexion volontaire. Le test « une session finie (401) vide aussi la bibliothèque » ne couvre pas ce cas.

### B3. Le guide de test ne couvre pas le critère 14 (isolation entre comptes)

La tâche de livraison demande que le guide couvre les critères 12 à 16. Or `docs/livraisons/v0.5-guide-de-test.md` fait créer **un seul compte**, en écrivant « crée un seul compte pour ce guide ». Aucune étape ne vérifie qu'un compte ne voit ni ne modifie rien d'un autre, alors que l'architecture §17.11.4 le prévoyait (« créer deux comptes… vérifier qu'un compte ne voit rien de l'autre »).

Le test automatique d'isolation, lui, n'a tourné qu'en mémoire : sa version MariaDB est ignorée dans l'atelier.

## Points mineurs

- **M1. Sans clé valide, l'interface ne prévient rien** (§17.6.4). Il manque :
  - le bandeau dans la bibliothèque ;
  - les webhooks enregistrés grisés dans « Où envoyer ? ».

  « ＋ Ajouter un webhook » reste proposé : l'utilisateur fait vérifier le lien par Discord, puis reçoit le `503`. `compte.webhooksDisponibles` n'est lu que pour la case « Enregistrer ce webhook ».
- **M2. Pastille du haut** : son nom accessible est « Mon compte (identifiant) », mais elle mène à `#/bibliotheque`. Un lecteur d'écran annonce donc une destination fausse.
- **M3. Thème dans « Mon compte »** : si `compte-theme` échoue, l'appareil change de thème, mais le bouton radio reste sur l'ancienne valeur (`themeCourant` lit `compte.utilisateur.theme`). L'écran affiche alors un état incohérent.
- **M4. Accessibilité des formulaires** :
  - la règle des 10 caractères est en `role="status"` et elle est annoncée à chaque frappe ;
  - les erreurs serveur (`terms_not_accepted`, `invalid_username`…) ne posent pas `aria-invalid` sur la case ou le champ en cause ;
  - à la connexion, l'erreur n'est pas reliée au champ par `aria-describedby`.
- **M5. Textes du guide** :
  - Test 4 : « ton identifiant et sa pastille apparaissent en haut ». En réalité, après l'inscription on arrive sur « Ma bibliothèque », dont la barre haute n'affiche pas la pastille.
  - Test 11 : il parle de « la liste **Destination du message** », mais ce titre est masqué à l'écran. Le titre visible est « 1. Où envoyer ? ».

## Conformité aux critères des tâches

| Tâche | Verdict |
|---|---|
| Architecture | Conforme. Le §16-1 n'est réglé que sur le papier (voir B1). |
| Serveur : comptes, sessions, CSRF, limites | Conforme : 429 au 5ᵉ échec comme au 6ᵉ essai, champ piège, Argon2id, session régénérée, cascade, cookie. |
| Serveur : webhooks et messages | Conforme, sauf le cas `mismatch` (B1). |
| Interface : comptes | Conforme, avec M2 à M4. |
| Interface : bibliothèque et envoi | Conforme, sauf B2 et M1. |
| Durcissement | Conforme, mais `docs/securite.md` se contredit (B1). |
| Livraison v0.5.0 | Archives et empreintes exactes, mais `INSTALLATION.md` et `lot-5.md` sont inexacts (B1), et le critère 14 n'est pas dans le guide (B3). La migration v1 → v2 est explicitement signalée comme non vérifiée sur MariaDB : c'est accepté. |
