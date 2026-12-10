# Avis de faisabilité : cahier des charges v1.2

## Verdict : faisable, avec réserves

La nouvelle section 5 (suivi, versions intermédiaires, recette) est **une bonne réponse** au problème soulevé par MilFister. Techniquement, elle ne pose aucune difficulté :
- archives numérotées ;
- numéro de version affiché en bas de page ;
- mises à jour successives sur un site de test ;
- points d'avancement.

Mais deux choses manquent :
1. **Les moyens concrets du suivi.** Le cahier ne dit pas où MilFister trouve les archives, qui teste sur un vrai téléphone, ni avec quel serveur Discord. Sans ces précisions, on risque de retomber exactement dans la situation « rien n'est visible ».
2. **Mes réserves des avis v1.0 et v1.1 ne figurent toujours pas dans le cahier.** Je les reprends en section 3 sous forme de liste à appliquer telle quelle.

---

## 1. Faisable tel quel

- **Tout le fonctionnel des versions 1.0 et 1.1** : éditeur, embeds, fichiers, comptes, thèmes, `install.php`.
- **Versions v0.1 à v1.0** installables les unes par-dessus les autres. C'est possible grâce au système de mise à jour de la base par numéro de version, prévu dans mon avis v1.1 (N3).
- **Numéro de version affiché en bas de page** : il est ajouté automatiquement à la compilation, sans effort.
- **Code enregistré dans le dépôt** à chaque fin de lot, et **points d'avancement** écrits.
- **Sous-domaine de test séparé** avec sa propre base : c'est la bonne pratique, je la recommande fortement.
- **Maquettes** en clair et sombre, écran d'installation compris : elles sont prêtes à être validées.

---

## 2. Réserves sur la nouvelle section 5

### S1 : Où MilFister récupère-t-il les versions ? (point essentiel)
Le cahier promet « une archive ZIP à chaque lot », sans dire **où elle se trouve**. C'est précisément ce qui a manqué jusqu'ici.

Deux solutions :

| | **A. MilFister installe lui-même** | **B. L'équipe met en ligne le site de test** (recommandé) |
|---|---|---|
| Principe | Chaque archive est publiée comme « version » sur un **dépôt GitHub privé** : un lien de téléchargement par version. | MilFister crée une fois, dans cPanel, un **accès FTP limité au dossier du sous-domaine de test**. L'équipe y dépose chaque version elle-même. |
| Ce que fait MilFister | Il télécharge l'archive, l'envoie dans cPanel, la décompresse, puis teste. Ce n'est **pas faisable sur téléphone** : il faut un ordinateur. | Il **ouvre le lien du site de test sur son téléphone**. Rien d'autre. |
| Ce que ça vérifie | Le parcours d'installation réel, à chaque fois. | Le parcours d'installation n'est vérifié qu'en v0.1 et en v1.0, ce qui reste suffisant. |

**Je recommande la solution B pour le site de test**, avec l'archive aussi disponible sur GitHub.

Points de vigilance :
- l'accès FTP doit être **chiffré (FTPS)** ;
- il est **limité au seul dossier de test** ;
- il est conservé hors du dépôt, et MilFister peut le révoquer à tout moment ;
- **il reste à vérifier au lot 0** que notre environnement peut joindre o2switch en FTP. Sinon, on revient à la solution A.

Le **site final** reste installé par MilFister avec `install.php`, comme prévu.

### S2 : Ce qu'il faut fournir pour tester (absent du tableau « ce qu'il lui faut »)
1. **Un serveur Discord de test et un webhook de test**, fournis au lot 0.
   - L'équipe n'a pas de compte Discord : sans ce webhook, le test d'envoi du **premier jour** est impossible.
   - Ce lien est un secret : il ne sera **jamais enregistré dans le dépôt**.
2. **Les captures de référence de l'aperçu.**
   - Le critère 3 compare notre aperçu au vrai rendu Discord, sur 10 messages, en clair et en sombre.
   - L'équipe peut envoyer ces 10 messages, mais **ne peut pas voir Discord**.
   - MilFister devra donc fournir **20 captures d'écran** (10 messages × 2 thèmes), au lot 3. Cela prend environ 15 minutes.
3. **Les tests sur de vrais appareils.**
   - L'équipe teste automatiquement avec des **simulations de navigateurs** mobiles : moteurs de Chrome et de Safari, tailles d'écran de téléphone et de tablette.
   - Elle **n'a pas de vrai iPhone** : le clavier iOS et certains comportements de Safari ne se voient que sur un vrai appareil.
   - **Les retours de MilFister sur son téléphone sont donc le seul vrai test sur appareil.**
   - Le tableau les dit « non bloquants » : je suggère qu'ils soient **attendus au moins en v0.2 et en v0.3**, les deux versions où se joue le confort tactile.

### S3 : Le calendrier des lots est incohérent
- **Le cahier ne définit toujours pas le contenu des lots**. Il faut le déduire du tableau des versions, et le « lot 1 » n'y apparaît pas.
- **Les maquettes seraient validées « fin du lot 1 », de façon bloquante.** Or elles existent déjà. Les faire valider **maintenant**, avant le lot 0, évite une semaine d'attente inutile.
- **Contradiction** : « archive à partir du lot 2 », alors que le tableau annonce une v0.1 après le lot 0. La v0.1 est utile, puisqu'elle prouve que l'installation fonctionne sur o2switch : il faut écrire « à partir du lot 0 ».

**Découpage proposé**, à recopier dans le cahier :

| Lot | Contenu | Version | Durée |
|---|---|---|---|
| 0 | Test d'envoi depuis le navigateur, socle du projet, premier `install.php`, mise en ligne de test | v0.1 | 1 j |
| 1 | Base de l'interface d'après les maquettes : thèmes, mise en page mobile / tablette / ordinateur, composants | v0.2 | 2 j |
| 2 | Texte, barre d'outils, nom et avatar, envoi par lien collé, compteurs, brouillon | v0.3 | 2 j |
| 3 | Embeds complets, aperçu clair et sombre, 10 messages de test → **utilisable sans compte** | v0.4 | 4 j |
| 4 | Fichiers, mentions, dates, options d'envoi | v0.5 | 2 j |
| 5 | Comptes, webhooks et messages enregistrés, quotas, purges | v0.6 | 3 j |
| 6 | Installeur final, modes d'emploi, pages légales, accessibilité, revue de sécurité | v1.0 | 2 j |
| | Réserve pour le plan B | | ½ j |

Ce découpage compte bien 7 lots, comme `docs/estimation.md`. **Chaque lot produit une version testable**, y compris le lot 1.

### S4 : Rendre le site de test réellement privé
« Non annoncé » ne suffit pas : un sous-domaine peut être trouvé et référencé par les moteurs de recherche.

**Deux réglages gratuits :**
- un **mot de passe d'accès au dossier** (« Confidentialité des répertoires » dans cPanel, 2 minutes). Il ne gêne ni le site ni l'envoi vers Discord ;
- une consigne aux moteurs de recherche de **ne pas indexer** le site de test.

### S5 : Les critères 22 et 23 dépendent de MilFister
- **Critère 23** : « v0.2 à v0.5 installées les unes après les autres sans perte ». Le respecter suppose que MilFister ait installé chaque version.
  - *Proposition :* l'équipe **automatise ce test**. Elle installe chaque version, puis applique la suivante, et vérifie que les données sont intactes.
  - Les comptes n'apparaissant qu'au lot 5, ce test n'a de sens qu'à partir de là.
- **Section « Si rien ne bouge »** : « dans les délais prévus » ne veut rien dire tant qu'aucun délai n'est fixé.
  - *Proposition :* un point d'avancement au plus tard **à la fin de chaque lot, et au moins une fois tous les 3 jours ouvrés** pendant un lot long (lot 3).

---

## 3. Réserves précédentes toujours absentes du cahier

À intégrer **telles quelles**. Le détail figure dans `docs/faisabilite.md`.

**À corriger (contradictions) :**
- **R1 : images de l'aperçu.** Avec « aucune ressource tierce » et une CSP « limitée à Discord », les images données par lien ne s'affichent pas. **Remplacer** par :
  - aucun script, police ni style tiers ;
  - images en HTTPS choisies par l'utilisateur autorisées dans l'aperçu ;
  - adapter le critère 21.
- **R2 : mentions.** La case « empêcher @everyone et les mentions de notifier » bloque aussi les mentions voulues. **Remplacer** par :
  - @everyone et @here bloqués par défaut ;
  - les mentions insérées avec l'assistant notifient bien ;
  - compléter le critère 6 ;
  - corriger aussi le texte de la maquette « Envoi ».

**À ajouter (sécurité de l'installeur et exploitation) :**
- **N1 : code serveur protégé.**
  - Le code serveur est dans `app/`, bloqué par une règle `.htaccess` et par une protection dans chaque fichier.
  - L'installeur vérifie lui-même que ces dossiers sont inaccessibles.
- **N2 : installeur.**
  - La base doit être obligatoirement locale (`localhost`).
  - Les valeurs saisies ne peuvent jamais devenir du code.
  - L'installeur tente de s'effacer lui-même à la fin.
- **N3 : mises à jour.**
  - L'archive de mise à jour ne contient ni `install.php` ni la configuration.
  - La base est versionnée et protégée par un verrou.
  - Une sauvegarde phpMyAdmin est conseillée avant chaque mise à jour.
- **N4 : purges.** Elles se lancent seules une fois par jour au maximum, sans tâche planifiée à configurer. Il faut enregistrer la **date de dernière connexion**.
- **N5 : administration minimale.**
  - Une colonne « suspendu » et un mode d'emploi phpMyAdmin, pour tenir la promesse des CGU (suspendre un compte abusif).
  - Les informations légales sont modifiables dans un petit fichier.
- **N6 : thèmes.** Le script anti-flash est dans un fichier séparé, pour respecter la CSP.
- **N7 : critère 17 (« moins de 15 minutes »).** Il ne peut pas inclure la mise en service du domaine et du HTTPS : écrire « domaine et HTTPS déjà actifs ».

**À décider (peut être tranché par le chef de projet) :**
- confirmation avant d'écraser le brouillon ;
- session de 30 jours ;
- mot de passe redemandé avant suppression du compte ;
- blocage par adresse IP + identifiant ;
- avertissement sur l'export ;
- précisions sur le critère 13 et sur les journaux.

**Décision de MilFister toujours en attente :** utiliser une **photo de l'appareil comme image d'embed** (environ ¾ jour). Les maquettes n'offrent que des liens d'image, ce qui est peu pratique sur téléphone.

---

## 4. Estimation

Le cahier annonce **15 jours**. Mon avis v1.1 arrivait à **16–17 jours** avant la section 5. Il faut ajouter :
- ½ jour pour les archives, guides de test et points d'avancement ;
- ½ jour pour la mise en ligne automatique du site de test (S1-B) et le test automatique des mises à jour successives (S5).

**Total réaliste : environ 17 à 18 jours**, réserve plan B comprise, plus ¾ jour si l'option photo est retenue.

---

## 5. Risques ajoutés

| Risque | Gravité | Parade |
|---|---|---|
| Archives livrées mais introuvables ou impossibles à installer depuis un téléphone : on retombe dans « rien n'est visible » | **Élevée** | Site de test mis en ligne par l'équipe (S1-B), avec un lien direct dans chaque point d'avancement |
| Test du premier jour impossible faute de webhook Discord | Moyenne | Webhook de test demandé **avant** le lot 0 (S2) |
| Confort tactile non vérifié sur un vrai iPhone | Moyenne | Simulations automatiques + retours de MilFister attendus en v0.2 et v0.3 (S2) |
| Lien du webhook de test ou accès FTP divulgués | Moyenne | Jamais dans le dépôt, accès limité au dossier de test, révocables à tout moment |
| Site de test trouvé par le public avant les pages légales | Faible | Mot de passe sur le dossier + pas d'indexation (S4) |

---

## 6. À faire avant de lancer le lot 0

1. **MilFister** :
   - valide les maquettes **maintenant** ;
   - fournit un **webhook Discord de test** ;
   - crée le **sous-domaine de test**, sa base et, s'il est d'accord, un **accès FTP limité à ce dossier** ;
   - répond oui ou non sur l'option photo.
2. **Le chef de projet** intègre dans le cahier :
   - le découpage en lots (S3) ;
   - le canal de livraison (S1) ;
   - les ressources de test (S2) ;
   - les corrections R1, R2 et N1 à N7 ;
   - l'estimation à environ 17–18 jours.

Une fois ces deux points réglés, **rien ne s'oppose au démarrage**.
