# Avis de faisabilité : cahier des charges v1.1

## Verdict : faisable, avec réserves

Les nouveautés de la version 1.1 sont **réalisables sur o2switch sans difficulté de fond** :
- `install.php` ;
- thèmes clair et sombre ;
- design libre avec maquette à valider.

Restent trois sujets à traiter avant de commencer :
- **deux réserves de mon avis v1.0 n'ont pas été reprises** (R1 et R2 ci-dessous) ;
- **l'installeur demande quelques précautions** de sécurité, et sa règle de mise à jour doit être précisée ;
- **l'estimation additionne deux fois la même correction**.

---

## 1. Faisable tel quel

**Tout le périmètre v1.0**, déjà validé dans mon avis précédent : éditeur, embeds, fichiers, assistants, comptes, sauvegardes, pages légales.

**Thèmes clair et sombre**
- Le thème suit le système et change avec lui, grâce à une détection standard du navigateur.
- Un sélecteur propose Automatique / Clair / Sombre, avec mémorisation sur l'appareil et dans le compte.
- Sans flash au chargement : un tout petit script, placé en tête de page, applique le thème avant l'affichage.

**Aperçu Discord clair et sombre** : il s'agit simplement de deux jeux de couleurs pour le même aperçu.

**Livraison en archive ZIP**
- L'interface est déjà compilée, donc il n'y a rien à installer chez MilFister.
- L'archive se dépose et se décompresse avec le gestionnaire de fichiers de cPanel.

**`install.php`**
- Vérification des prérequis : PHP, PDO, sodium, droits d'écriture, HTTPS.
- Test de la base, création des tables, génération de la clé de chiffrement, saisie des informations légales, verrouillage final.
- Rien de tout cela ne demande d'accès SSH.

**Maquettes** (`docs/maquettes/`) : elles respectent les contraintes d'usage (onglets Éditer/Aperçu, ↑↓ au lieu du glisser-déposer, compteurs) et ne chargent rien de l'extérieur.

---

## 2. Réserves toujours ouvertes (déjà signalées en v1.0)

### R1 : « Aucune ressource tierce » et CSP « limitée à Discord » (toujours contradictoire)
Les maquettes le confirment : l'avatar, l'icône d'auteur, l'image et la miniature se donnent par **lien d'image**. L'aperçu doit donc afficher des images hébergées **n'importe où** sur Internet.

Une politique de sécurité (CSP) limitée à notre site et à Discord **bloque ces images**, et le **critère 21** est alors impossible à tenir.

**À écrire :**
- Le site ne charge **aucun script, police ni style** tiers.
- L'aperçu affiche les **images en HTTPS choisies par l'utilisateur** : le risque pour l'adresse IP est déjà mentionné dans la politique de confidentialité.
- CSP : scripts et styles uniquement depuis notre site ; connexions vers notre site et `discord.com` ; images depuis `https:` et depuis l'appareil.
- Reformuler le critère 21 dans ce sens.

### R2 : La protection bloque aussi les mentions voulues
La case cochée par défaut, et le texte de la maquette « Envoi », disent : « @everyone, @here **et les mentions** ne préviendront personne ».

Conséquence : une mention de rôle insérée **volontairement** avec l'assistant ne notifiera personne, et l'utilisateur croira à un bug.

**À écrire :**
- Par défaut, **@everyone et @here ne notifient pas**.
- Les mentions ajoutées avec l'assistant **notifient** les personnes visées : Discord permet de lister précisément qui peut être notifié.
- Ajouter au critère 6 : « une mention de rôle insérée par l'assistant notifie bien ce rôle ».

### Autres points v1.0 non repris (le chef de projet peut les trancher seul)
1. **Brouillon local ou message enregistré** : demander confirmation avant de remplacer le brouillon, et afficher un indicateur « non enregistré ».
2. **Durée de connexion** : 30 jours. Un changement de mot de passe déconnecte les autres appareils.
3. **Suppression du compte** : redemander le mot de passe.
4. **Blocage après 5 essais** : bloquer par adresse IP + identifiant, pas par identifiant seul. Sinon, n'importe qui peut bloquer le compte de MilFister.
5. **Export des données** : il contient les liens de webhooks en clair. Afficher un avertissement.
6. **Critère 13** : préciser que le lien complet transite par le navigateur de son propriétaire au moment de l'envoi. Il n'est pas affiché à l'écran, mais il reste visible dans les outils développeur, ce qui est inévitable.
7. **Journaux 90 jours** : ne concernent que **nos** journaux. Ceux du serveur web relèvent d'o2switch.

**Décision de MilFister encore en attente** : la **photo de l'appareil utilisée comme image d'embed** et la réduction automatique des photos lourdes (environ ¾ jour en tout). Les maquettes n'offrent que des liens d'image, ce qui est peu pratique sur téléphone.

---

## 3. Nouvelles réserves (v1.1)

### N1 : Le code serveur se retrouvera dans `public_html`
MilFister décompresse le ZIP **dans** `public_html`. Le code serveur s'y trouvera donc, et seule la configuration pourra être écrite à l'extérieur.

**Ce que je prévois :**
- Tout le code serveur est placé dans un dossier `app/` bloqué par une règle `.htaccess`.
- Chaque fichier PHP refuse de s'exécuter s'il est appelé directement : c'est une double protection.
- `install.php` **vérifie lui-même** que `app/` et la configuration renvoient bien « accès refusé ». Sinon il s'arrête, avec une explication.
- La configuration est écrite au-dessus de `public_html` (dans `/home/compte/`), ce que PHP peut faire chez o2switch. La solution de repli est un fichier dans `app/`, protégé de la même façon.

**Effet sur le cahier :** la phrase « code serveur en dehors de `public_html` ou bloqué » est déjà compatible. C'est le critère 19 qui le vérifie.

### N2 : `install.php` laissé accessible avant l'installation
Entre le dépôt des fichiers et l'installation, quelqu'un pourrait lancer l'installeur à la place de MilFister.

**Parades, peu coûteuses :**
- **Base de données locale uniquement** : l'installeur n'accepte que `localhost`. Un intrus ne peut donc pas brancher le site sur sa propre base.
- Les valeurs saisies sont écrites dans la configuration **sans jamais pouvoir devenir du code**. C'est indispensable, sinon un intrus pourrait prendre le contrôle du serveur.
- En fin d'installation, l'installeur **tente de s'effacer lui-même**. S'il n'y arrive pas, il se verrouille et affiche un rappel.
- Le mode d'emploi demande de **lancer l'installation juste après l'envoi des fichiers**.

### N3 : Les mises à jour doivent être précisées
Le cahier dit : « la mise à jour est appliquée automatiquement de façon sûre ». Concrètement, voici ce que je propose :
- L'archive de mise à jour **ne contient ni `install.php` ni la configuration**, pour ne rien écraser et ne pas remettre d'installeur sur le serveur.
- La base porte un **numéro de version**. Au premier appel après la mise à jour, le site applique lui-même les changements manquants, un seul à la fois, grâce à un verrou.
- Le mode d'emploi conseille une **sauvegarde de la base avant chaque mise à jour**, en un clic dans phpMyAdmin.

### N4 : Purges automatiques sans tâche planifiée
La suppression des comptes inactifs après 24 mois et des journaux après 90 jours demande normalement une tâche planifiée (cron). C'est un réglage cPanel de plus pour MilFister, contraire à l'esprit « sans compétence technique ».

**Je propose :** le site lance lui-même la purge **une fois par jour au maximum**, lors d'une visite. Il n'y a rien à configurer.

Il faut aussi enregistrer la **date de dernière connexion**, ce qui manque encore au cahier.

### N5 : Pas d'administration, mais des besoins d'administrateur
Plusieurs promesses du cahier supposent d'agir sur le site, alors qu'il n'a pas d'interface d'administration :
- les CGU prévoient de pouvoir **suspendre un compte abusif** ;
- les informations légales saisies à l'installation peuvent devoir **être modifiées plus tard**.

**Pour la V1, je propose :**
- une colonne « suspendu » dans la base ;
- un **mode d'emploi phpMyAdmin pas à pas** (suspendre un compte, en supprimer un) ;
- des informations légales rangées dans un petit fichier lisible et modifiable depuis le gestionnaire de fichiers.

Une vraie page d'administration est possible en V2.

### N6 : Thèmes et sécurité
- Le script anti-flash est placé dans un **petit fichier séparé** plutôt que directement dans la page, pour rester compatible avec la CSP.
- **Thème enregistré dans le compte** : à la connexion, le choix du compte l'emporte sur celui de l'appareil.
- **Aperçu Discord** : Discord propose aujourd'hui plusieurs nuances de sombre. On reproduit le **sombre standard** et le **clair**, pas les autres.

### N7 : Le critère 17 (« en moins de 15 minutes ») doit exclure le domaine
La mise en service du domaine et du certificat HTTPS peut prendre plusieurs heures, et ce délai ne dépend pas de nous.

**À écrire :** « domaine ou sous-domaine déjà créé et HTTPS actif dans cPanel ». Le mode d'emploi explique comment faire.

---

## 4. Estimation

La version 1.1 ajoute 1,5 jour aux **12–13 jours de la version 1.0**, ce qui donne 14 à 15 jours.

Or mon avis v1.0 portait **déjà** ce total à 14–15 jours, à cause des oublis de la v1.0 (export, changement de mot de passe, purges, tests, etc.). Les ajouts de la v1.1 viennent **en plus** :

| Ajout v1.1 | Durée réaliste |
|---|---|
| `install.php` : vérifications, protections N1-N2, auto-test d'accès, mode d'emploi | 1 j |
| Mises à jour sûres (N3), purge sans tâche planifiée (N4), mode d'emploi phpMyAdmin (N5) | ½ j |
| Deux thèmes pour le site et l'aperçu, contrôles de contraste dans les deux thèmes | 1 j |

**Total réaliste : 16 à 17 jours**, réserve plan B comprise. Il faut ajouter environ ¾ jour si MilFister accepte l'option photo.

**Lots proposés :**

| Lot | Contenu | Durée |
|---|---|---|
| 0 | Test d'envoi depuis le navigateur (lecture et envoi avec fichier), squelette du projet, **premier `install.php` testé sur o2switch** | 1 j |
| 1 | Texte, barre d'outils, nom et avatar, envoi, compteurs, brouillon, **thèmes** | 2,5 j |
| 2 | Embeds complets, aperçu clair et sombre, 10 messages de test | 4,5 j |
| 3 | Fichiers, mentions, dates, options d'envoi, mobile → **mise en ligne de test** | 2 j |
| 4 | Comptes : inscription, connexion, sécurité, mot de passe, suppression, export | 2 j |
| 5 | Webhooks et messages enregistrés, quotas, purges | 1,5 j |
| 6 | Installeur final, mises à jour, modes d'emploi, pages légales, accessibilité, revue de sécurité, tests sur appareils | 2 j |
| | Réserve pour le plan B | ½ j |

Le chiffrage en sessions de `docs/estimation.md` repose sur 7 lots, ce qui correspond à ce découpage.

---

## 5. Risques ajoutés ou modifiés

| Risque | Gravité | Parade |
|---|---|---|
| Installeur lancé par un intrus avant MilFister | Moyenne | Base de données locale uniquement, valeurs écrites sans risque, auto-effacement (N2) |
| Code serveur exposé si la règle `.htaccess` n'est pas appliquée | Moyenne | Double protection et auto-test bloquant dans l'installeur (N1) |
| Mise à jour qui écrase la configuration ou casse la base | Moyenne | Archive de mise à jour sans configuration, changements de base versionnés et verrouillés, sauvegarde conseillée (N3) |
| Aperçu clair moins fidèle (deux fois plus de rendus à contrôler) | Faible | Jeu de 10 messages testé dans les deux thèmes |
| Design libre qui prend plus de temps que prévu | Faible | Maquettes déjà produites : validation avant le lot 1 |

---

## 6. Avant de lancer le développement

1. **Corriger R1 et R2** dans le cahier, ainsi que le critère 21, le critère 6 et le texte de la maquette « Envoi ».
2. **Ajouter les précisions N1 à N7**, sur l'installeur, les mises à jour, les purges et l'administration minimale.
3. **Passer l'estimation à 16–17 jours** et inscrire les lots.
4. **Obtenir de MilFister** la validation des maquettes et un oui ou non sur l'option « photo comme image d'embed ».
