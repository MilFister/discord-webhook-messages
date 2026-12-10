# Avis de faisabilité : cahier des charges v1.0

## Verdict : faisable, avec réserves

Le cahier des charges reprend fidèlement l'étude technique : Vue 3 compilée, PHP 8 sans framework, MySQL, envoi direct du navigateur vers Discord, et un plan B déjà validé. **Rien n'est irréalisable sur o2switch.**

Je n'émets que des réserves de précision : trois contradictions internes, quelques oublis et une estimation un peu juste. Aucune ne remet en cause le projet. **Il faut les corriger avant de commencer**, pour que les critères d'acceptation soient vérifiables sans discussion.

---

## 1. Faisable tel quel

- **Éditeur complet** : barre d'outils de mise en forme, jusqu'à 10 embeds repliables, champs réordonnables avec ↑↓, dupliquer, supprimer, aperçu en direct.
- **Compteurs de limites** Discord, avec un bouton Envoyer grisé en cas de dépassement.
- **Brouillon** sauvegardé automatiquement sur l'appareil, et bouton « Nouveau message ».
- **Fichiers envoyés directement à Discord**, sans stockage chez nous.
- **Assistants** : mentions par identifiant, dates dynamiques, envoi silencieux, aperçu des liens masqué, publication dans un fil ou un forum.
- **Comptes** : inscription et connexion, changement de mot de passe, suppression et export des données.
- **Webhooks** chiffrés et affichés tronqués ; **messages enregistrés** avec leurs quotas.
- **Sécurité** : hachage des mots de passe, protections CSRF et XSS, requêtes préparées, configuration hors de `public_html`.
- **Pages légales**, et aucun traceur tiers.
- **Critères d'acceptation** 1, 2, 4, 5, 7, 8, 10 à 14 et 16 : clairs et testables.

---

## 2. Réserves à corriger dans le cahier

### R1 : « Aucune ressource tierce » et CSP « limitée à Discord » (contradiction)
L'aperçu doit afficher **les images choisies par l'utilisateur** : image d'embed, miniature, icône d'auteur, avatar. Elles viennent de n'importe quel site, ainsi que du serveur d'images de Discord (`cdn.discordapp.com`).

Une politique de sécurité (CSP) limitée à notre site et à Discord **bloquerait ces images**, et le critère 15 serait impossible à tenir.

**Je propose :**
- Le site ne charge **aucun script, police ni feuille de style** tiers.
- L'aperçu peut afficher **des images en HTTPS** choisies par l'utilisateur. Le cas est déjà prévu dans la politique de confidentialité (l'adresse IP est visible par l'hébergeur de l'image).
- CSP : connexions vers notre site et `discord.com` uniquement ; images depuis `https:` et depuis l'appareil (photos locales). C'est sans risque pour la sécurité.
- **Réécrire le critère 15** dans ce sens.

### R2 : Protection des notifications trop large
Avec la case cochée par défaut (« empêcher @everyone **et les mentions** de notifier »), une mention de rôle insérée volontairement avec l'assistant **ne préviendra personne non plus**. L'utilisateur croira à un bug.

**Je propose :**
- Par défaut, **@everyone et @here ne notifient pas**.
- Les mentions **ajoutées avec l'assistant** notifient bien les rôles et membres visés : Discord permet de lister précisément qui peut être notifié.
- Une seconde case, décochée par défaut, permet d'autoriser @everyone.
- Le critère 6 reste valable, et on ajoute : « une mention de rôle insérée par l'assistant notifie bien ce rôle ».

### R3 : Estimation et « lot 3 » non défini
Le cahier parle du « lot 3 » sans jamais définir les lots. De plus, plusieurs éléments ont été ajoutés depuis l'étude technique :
- export des données ;
- changement de mot de passe ;
- renommage ;
- duplication des embeds et des champs ;
- purge automatique (comptes inactifs, journaux) ;
- navigation au clavier selon WCAG ;
- jeu de 10 messages de test ;
- test d'isolation entre comptes ;
- trois pages légales.

**Estimation réaliste : 14 à 15 jours**, plan B compris.

| Lot | Contenu | Durée |
|---|---|---|
| 0 | Test d'envoi depuis le navigateur (lecture **et** envoi avec fichier), squelette du projet, mise en ligne de test | ½ j |
| 1 | Texte, barre d'outils, nom et avatar, envoi par lien collé, compteurs, brouillon | 2 j |
| 2 | Embeds complets, aperçu fidèle, 10 messages de test | 4 j |
| 3 | Fichiers, mentions, dates, options d'envoi, mobile « Éditer / Aperçu » | 2 j |
| → | **Mise en ligne de test, utile sans compte** | |
| 4 | Comptes : inscription, connexion, limites, changement de mot de passe, suppression, export | 2 j |
| 5 | Webhooks et messages enregistrés, quotas, purge automatique | 1,5 j |
| 6 | Pages légales, accessibilité, tests sur appareils réels, revue de sécurité | 1,5 j |
| | Réserve pour le plan B | ½ j |
| **Total** | | **≈ 14 à 15 j** |

### R4 : Journaux gardés 90 jours : lesquels ?
Les journaux du serveur web d'o2switch sont **gérés par l'hébergeur**, pas par nous. Nous ne maîtrisons que nos propres tables, comme les tentatives de connexion.

**Je propose :**
- Écrire : « nos journaux applicatifs : 90 jours ; journaux de l'hébergeur : selon o2switch » et vérifier la durée réelle chez o2switch.
- Ne jamais placer un lien de webhook dans une adresse de page (seulement dans le contenu des requêtes) : il n'apparaîtra ainsi dans aucun journal.

### R5 : Suppression des comptes inactifs après 24 mois
Pour cela, il faut **enregistrer la date de dernière connexion** et une **tâche planifiée** (cron cPanel, disponible chez o2switch). Rien de difficile, mais c'est absent du cahier. On l'ajoute au lot 5, avec la purge des journaux.

---

## 3. Points à préciser (petits, mais à trancher)

1. **Brouillon local ou message enregistré** : que se passe-t-il quand on ouvre un message enregistré alors qu'un brouillon existe ?
   - *Proposition :* une demande de confirmation (« Remplacer le brouillon en cours ? »), un indicateur « modifications non enregistrées » et un bouton Enregistrer explicite.
2. **Durée de connexion** : sur téléphone, devoir se reconnecter sans arrêt est pénible.
   - *Proposition :* rester connecté 30 jours. Le changement de mot de passe **déconnecte les autres appareils**.
3. **Suppression de compte** : demander le mot de passe avant d'effacer.
4. **Blocage après 5 essais** : si le blocage se fait seulement par identifiant, quelqu'un peut bloquer volontairement le compte de MilFister.
   - *Proposition :* un blocage strict par adresse IP + identifiant, et un simple ralentissement progressif par identifiant seul.
5. **Export** : il contient les liens de webhooks **en clair**, car ce sont les données de l'utilisateur. Afficher un avertissement : « ce fichier contient des secrets ».
6. **Critère 9** : avec l'envoi direct, le lien complet est transmis au navigateur de son propriétaire au moment de l'envoi. Il n'est jamais affiché, mais il reste techniquement visible dans les outils développeur. C'est inévitable et sans risque, mais il faut l'écrire pour éviter un désaccord à la recette.
7. **Fil et forum** : Discord ne dit pas si le salon d'un webhook est un forum. On affiche l'option à tout le monde, avec une explication. Les erreurs de Discord (« ce salon exige un nom de post », par exemple) sont traduites en français.
8. **Taille des fichiers** : Discord limite à 10 Mo pour un serveur sans boost, mais cette limite a changé plusieurs fois. On la vérifie au lot 0 et on la place dans le fichier des limites.

---

## 4. Ce que j'ajouterais (peu coûteux, fort intérêt mobile)

- **Photo de l'appareil comme image d'embed** (environ ½ jour).
  - Sur téléphone, peu de gens ont une image hébergée quelque part avec une adresse en ligne.
  - Discord permet d'utiliser un fichier joint comme image ou miniature d'embed. On ajoute donc un bouton « Choisir une photo » à côté du champ d'adresse.
  - C'est le meilleur argument face aux concurrents sur mobile.
  - Limite : comme les fichiers ne sont pas enregistrés, un message sauvegardé le signale (« photo à rajouter »).
- **Réduction automatique des photos trop lourdes** avant l'envoi, directement dans le navigateur (environ ¼ jour). Les photos de téléphone dépassent souvent quelques Mo. Cela évite des refus de Discord.

Ces deux ajouts sont **facultatifs** : s'ils sont retenus, il faut compter **environ ¾ jour** de plus.

---

## 5. Risques techniques à surveiller (en plus du tableau du cahier)

| Risque | Gravité | Parade |
|---|---|---|
| **Clavier iPhone** : il masque le bouton Envoyer fixé en bas, ou la barre d'outils fait perdre la sélection du texte | Moyenne | Tests sur iPhone réel dès le lot 1 ; boutons conçus pour ne pas voler le curseur |
| Format de texte Discord (cas particuliers, imbrications) | Moyenne | S'appuyer sur une bibliothèque libre (licence MIT) qui reproduit le format Discord, plutôt que tout réécrire, et compléter avec les 10 messages de test |
| Test du lot 0 positif pour l'envoi, mais négatif pour la **lecture** du webhook (nom et avatar) | Faible | Tester les deux cas. Sinon, seule la lecture passe par PHP, sans fichiers et sans risque d'abus |
| Base de données **et** clé de chiffrement volées ensemble (même hébergement) | Faible | Le chiffrement protège surtout d'une fuite de la base seule. On l'écrit honnêtement dans la procédure en cas de fuite : on prévient les utilisateurs de régénérer leurs webhooks |
| Plan B : adresse IP partagée d'o2switch limitée par Discord | Faible | Limites d'envoi déjà prévues ; volume attendu très faible |

---

## 6. Conclusion

**On peut lancer le développement** dès que le cahier intègre :
- **R1** (critère 15 et politique de sécurité) ;
- **R2** (mentions autorisées) ;
- **R3** (lots définis, 14 à 15 jours).

Les réserves R4, R5 et les points de la section 3 peuvent être tranchés par le chef de projet sans consulter MilFister.

Les ajouts de la section 4 nécessitent un **oui ou non de MilFister**.
