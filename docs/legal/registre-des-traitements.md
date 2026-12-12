# Registre des traitements (art. 30 RGPD) — usage interne, non publié

> ⚠️ Ce n'est pas un avis juridique ; à faire relire par un professionnel avant le lancement public.

**Responsable du traitement** : l'éditeur du site (`{{editeur}}`, particulier), contact : `{{contact}}`. Pas de délégué à la protection des données (DPO) : non obligatoire ici.
**Sous-traitant** : o2switch (hébergeur, France). À faire : conserver l'accord de traitement (DPA) d'o2switch.
**Transferts hors UE** : aucun depuis notre serveur. Discord reçoit les messages directement du navigateur de l'utilisateur (hors de notre traitement).
**Dernière mise à jour du registre** : 12 décembre 2026. À revoir à chaque nouvelle fonction qui touche aux données.

Sources vérifiées : `database/schema.sql` (schéma v3), `src/Auth/`, `src/Security/`, `src/Http/ExportController.php`, `frontend/src/state/`, `frontend/static/theme-init.js`.

## 1. Les traitements

| # | Traitement | Finalité | Base légale | Personnes | Catégories de données | Destinataires | Durée de conservation | Mesures de sécurité |
|---|---|---|---|---|---|---|---|---|
| 1 | **Comptes** (table `users`, session) | Créer un compte, authentifier, tenir la session, supprimer les comptes inactifs | Exécution du service (art. 6.1.b) | Utilisateurs ayant créé un compte (≥ 15 ans) | Identifiant (`username`, `username_key`), mot de passe haché (Argon2id, repli bcrypt), version d'authentification, dates `created_at`, `updated_at`, `last_seen_at`. Session : identifiant de session dans un fichier de `storage/sessions/` et cookie `dwm_session` | Éditeur ; hébergeur (sous-traitant). Aucun tiers | Tant que le compte existe ; **suppression après 24 mois sans connexion** (`users.last_seen_at`, index `users_last_seen_at`) ; session : 30 jours d'inactivité, 90 jours au plus | Hachage fort, jamais de mot de passe en clair ; cookie `HttpOnly`, `SameSite=Strict`, `Secure` en HTTPS ; nouvel identifiant de session à chaque connexion ; contrôle `Origin` et jeton `X-CSRF-Token` ; dossier de sessions fermé au web ; HTTPS |
| 2 | **Webhooks et messages enregistrés** (tables `webhooks`, `messages`) | Retrouver ses webhooks et ses messages | Exécution du service (art. 6.1.b) | Utilisateurs ayant un compte ; tiers éventuellement cités dans les messages (l'utilisateur en est responsable, voir CGU) | Webhook : nom, lien **chiffré** (`sodium_crypto_secretbox`), empreinte de recherche, 4 derniers caractères. Message : nom, contenu JSON (format du brouillon, sans lien ni fichier), taille, nombre d'embeds, dates | Éditeur ; hébergeur. Aucun tiers | Tant que le compte existe (suppression en cascade avec le compte) ; effaçables un par un par l'utilisateur | Lien de webhook chiffré avec `app.key` (hors dépôt, `config/config.local.php` + copie de secours `storage/`), jamais journalisé ; isolation par `user_id` (autre compte → 404) ; quotas (50 webhooks, 200 messages, 64 Kio) ; lien en clair rendu seulement au propriétaire, réponse `no-store` ; export contenant les liens en entier, avec avertissement |
| 3 | **Messages suivis** (table `tracked_messages`) | Modifier un message déjà publié | Exécution du service (art. 6.1.b) | Utilisateurs ayant un compte | Nom (≤ 80 caractères), webhook associé (`webhook_id`, vide si le webhook est supprimé), identifiants Discord du message et du fil, date de dernière vérification, dates. **Jamais le contenu** : rechargé depuis Discord par le navigateur | Éditeur ; hébergeur. Discord n'est pas destinataire de nos données : il reçoit les requêtes du navigateur | Tant que le compte existe ; effaçables un par un | Aucun contenu stocké ; lien du webhook chiffré (voir 2) ; le serveur ne contacte jamais Discord ; modification seule (pas de suppression ni de renvoi) ; isolation par `user_id` |
| 4 | **Sécurité : limites par IP hachée** (tables `login_attempts`, `signup_attempts`) | Limiter les essais de connexion (5 par quart d'heure, par identifiant et par IP) et les inscriptions (5 par IP sur 24 h) ; prévenir les abus | Intérêt légitime : sécurité (art. 6.1.f) | Visiteurs qui échouent à se connecter ou s'inscrivent | Empreinte de l'IP (BLAKE2b, 16 octets, clé dérivée de `app.key` ; IPv4 entière, IPv6 réduite au /64), identifiant essayé (échecs de connexion), horodatage. **Jamais l'IP en clair** | Éditeur ; hébergeur | **24 h** (connexion), **48 h** (inscriptions) ; purge à chaque écriture et à chaque lecture de « moi » | Pseudonymisation par hachage à clé ; `X-Forwarded-For` ignoré (seule `REMOTE_ADDR` compte) ; tables non exposées |
| 5 | **Sécurité : journaux techniques** (`storage/logs/php-AAAA-MM-JJ.log`, un par jour) | Diagnostiquer les erreurs, protéger le service | Intérêt légitime (art. 6.1.f) | Visiteurs et utilisateurs | Messages d'erreur PHP : classe d'exception, fichier et ligne, identifiants numériques internes. Pas de lien de webhook, de mot de passe, d'IP ni de contenu de message (règle de codage, vérifiée dans `src/`) | Éditeur ; hébergeur | **90 jours** au plus. Un fichier par jour, effacé à 89 jours par `src/LogPurger.php`, au plus une fois par 24 h, déclenché par la route `moi` | `storage/` hors de la racine web, avec refus total par `.htaccess` ; `display_errors` désactivé ; erreurs jamais montrées aux visiteurs |
| 6 | **Préférences et stockage local** | Afficher le thème choisi, garder le brouillon | Exécution du service ; stockage strictement nécessaire, exempté de consentement | Tous les visiteurs (brouillon, thème, aperçu) ; utilisateurs ayant un compte (thème aussi dans `users.theme`) | Dans le navigateur : `dwm.brouillon` (sans lien de webhook), `dwm.theme`, `dwm.apercu`, `dwm.ouvert` (nom et identifiant du message ouvert). Côté serveur : `users.theme` | Aucun (reste dans le navigateur ; le thème du compte va dans la base, traitement 1) | Jusqu'à effacement par l'utilisateur ; `users.theme` avec le compte | Aucune donnée sensible ; le lien du webhook n'est jamais écrit dans le stockage local |
| 7 | **Demandes et signalements reçus à l'adresse de contact** | Exercice des droits RGPD ; signalements DSA | Obligation légale (art. 6.1.c) | Personnes qui écrivent à l'éditeur | Adresse e-mail, contenu du message, éventuellement nom | Éditeur | Le temps du traitement de la demande, puis **1 an** pour la preuve (⚠️ durée proposée, **à faire valider à la relecture juridique**) | Boîte mail de l'éditeur ; pas de copie sur le site |

Hors registre : les journaux du serveur web d'o2switch (accès) relèvent de l'hébergeur, qui en est responsable pour ses propres finalités.

## 2. Droits des personnes (comment les honorer)

| Droit | Comment |
|---|---|
| Accès, portabilité | Export JSON depuis l'écran Compte (`ExportController`) : compte, webhooks (liens en entier), messages, messages suivis |
| Effacement | Bouton « Supprimer mon compte » : suppression en cascade (`users` → `webhooks`, `messages`, `tracked_messages`) |
| Rectification | Modification directe dans l'interface (mot de passe, noms, messages, thème) |
| Opposition, limitation, autres | Écrire à `{{contact}}` ; réponse sous un mois ; vérifier l'identité en demandant une connexion au compte |
| Réclamation | CNIL (www.cnil.fr) |

Les empreintes d'IP et les journaux ne sont pas rattachés à un compte ; elles ne permettent pas une demande d'accès individuelle et disparaissent seules.

## 3. Procédure en cas de fuite de données

*Cas visés : accès non autorisé à la base, aux fichiers de `storage/`, à `config/config.local.php` ou à `app.key`, ou perte de ces données.*

**Qui fait quoi** (l'éditeur est seul responsable ; l'agence MilForge appuie sur le plan technique) :

| Qui | Rôle |
|---|---|
| **MilFister (éditeur)** | Décide, notifie la CNIL, informe les utilisateurs, tient le journal des violations |
| **MilForge (agence)** | Aide à l'analyse technique, à la correction et à la remise en service, sur demande de l'éditeur |
| **o2switch** | Aide à l'enquête (accès, journaux d'accès), restaure une sauvegarde, coupe un accès compromis |

**Étapes**

1. **Détecter et noter l'heure** (T0 = moment où l'éditeur en a connaissance). Ouvrir une fiche (date, faits, données touchées, nombre de comptes).
2. **Contenir** (immédiat) : mettre le site hors ligne ou en maintenance si besoin ; changer le mot de passe cPanel, FTP et base de données ; retirer l'accès compromis.
3. **Évaluer le risque** pour les personnes. Points d'attention propres à ce site :
   - **mots de passe** : seulement hachés (Argon2id) ; risque réduit mais pas nul pour les mots de passe faibles ;
   - **liens de webhook** : chiffrés ; mais si `app.key` a fuité avec la base, les liens sont exposés, et quiconque les possède peut publier sur les salons concernés ;
   - **messages enregistrés** : peuvent contenir des données de tiers ;
   - **messages suivis** : seulement des identifiants, sans contenu.
4. **Corriger** : combler la faille ; si `app.key` est compromise, **faire régénérer les liens de webhook** par les utilisateurs (dans Discord) et changer la clé ; déconnecter tous les comptes (changer `auth_version` ou vider `storage/sessions/`).
5. **Notifier la CNIL sous 72 h** après avoir eu connaissance de la violation, **si elle présente un risque pour les personnes** (téléservice de notification de violation sur notifications.cnil.fr). Si tout n'est pas connu, notifier en deux temps. Même sans notification, **consigner** la violation dans le journal interne (art. 33.5) : faits, effets, mesures.
6. **Informer les utilisateurs** sans délai si le risque est **élevé** (art. 34), par un bandeau d'information sur le site (nous n'avons pas leurs e-mails), en disant : ce qui s'est passé, quelles données, que faire (changer de mot de passe, régénérer les webhooks), qui contacter.
7. **Clore** : revue des causes, mise à jour de ce registre et de `docs/securite.md`.

## 4. Purge des comptes inactifs à 24 mois

- **Règle** : supprimer tout compte dont `users.last_seen_at` date de plus de 24 mois ; la suppression en cascade efface webhooks, messages et messages suivis.
- **État** : ✔ codée au lot 7 (`src/InactiveAccountPurger.php`, architecture §19.3) : paresseuse, au plus une fois par 24 h, déclenchée par la route `moi`.
- **Point d'attention** : `last_seen_at` est rafraîchi au plus une fois par jour par l'authentification (`Authenticator::REFRESH_EVERY`) ; il convient donc comme mesure d'activité. Aucun avertissement préalable n'est possible (pas d'e-mail) : la politique le dit.
- **Contrôle** : ✔ `tests/php/PagesLegalesTest.php`, « purge : 24 mois moins 1 jour conservé, 24 mois plus 1 jour supprimé avec ses données ».
- **Journaux** : ✔ codée à la revue de sécurité v1.0 (`src/LogPurger.php`, `docs/securite.md` §12) : un fichier par jour `php-AAAA-MM-JJ.log`, effacé dès que son jour a 89 jours (aucune ligne ne dépasse donc 90 jours), au plus une fois par 24 h (fichier témoin `storage/logs/.derniere-purge`), déclenchée par la route `moi`, même sans base. Les anciens fichiers mensuels `php-AAAA-MM.log` (versions 0.x) sont effacés quand leur dernier jour a 89 jours.
