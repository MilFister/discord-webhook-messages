# Avis de faisabilité : cahier des charges v1.3

## Verdict : faisable, avec réserves

**Les « messages suivis » en modification seule sont faisables.** Discord prévoit, pour les webhooks, de **lire** et de **modifier** un message qu'ils ont eux-mêmes envoyé.

Le choix fait en v1.0 joue en notre faveur : la barre d'outils insère les symboles Discord. Le texte d'un message publié se **recharge donc tel quel** dans l'éditeur, sans conversion. Les embeds se rechargent eux aussi champ par champ.

En revanche, plusieurs points sont à corriger :
- **un repli dangereux** : l'éditeur vide (M1) ;
- **trois promesses que Discord ne permet pas de tenir** (M2 à M4) ;
- **une contradiction sur le lot 0**, qui peut à elle seule expliquer que la production n'ait encore rien livré (P1) ;
- **mes réserves des avis v1.0 à v1.2, toujours absentes du cahier** (section 4).

---

## 1. Faisable tel quel

- **Déclarer un message suivi** à partir du **lien du message** copié dans Discord. Le site en extrait les identifiants, ceux du fil compris.
- **Vérifier le message** auprès de Discord et afficher son aperçu.
- **Recharger le texte et les embeds** dans l'éditeur visuel, modifier, puis **mettre à jour le message à la même place**.
- **Conserver les pièces jointes existantes** : il suffit de ne pas y toucher lors de la modification.
- **Nom et avatar en lecture seule** : c'est exact, Discord ne permet pas de les changer après coup.
- Messages dans un **fil ou un post de forum**.
- **Aucune suppression ni aucun renvoi**. C'est même facile à garantir : le site n'a **aucune raison d'utiliser la suppression Discord**, nulle part. La revue de code n'aura qu'à vérifier son absence totale.
- **Contenu non stocké chez nous**, quota de 100 messages suivis, isolation entre comptes (critère 14).

---

## 2. Réserves sur les messages suivis

### M1 : Supprimer le repli « éditeur vide » (dangereux)
Le cahier prévoit : « à défaut, l'utilisateur part du dernier contenu enregistré sur le site, **ou d'un éditeur vide** ».

Le problème : enregistrer une modification depuis un éditeur vide ou périmé **écrase le message publié**. C'est exactement l'accident que la fonction veut éviter.

De plus, « le dernier contenu enregistré sur le site » **n'existe pas**, puisque le cahier précise ailleurs que ce contenu n'est pas stocké. Les deux phrases se contredisent.

**Je propose :**
- Si le navigateur ne peut pas recharger le message, on passe par le serveur PHP (plan B).
- Si même cela échoue, la modification est **impossible**, avec un message clair. **Jamais d'éditeur vide.**
- En pratique, si Discord refuse la lecture depuis un navigateur, il refusera aussi la modification. Les deux basculent ensemble sur le plan B.

### M2 : Discord ne distingue pas « supprimé » et « pas envoyé par ce webhook »
Dans les deux cas, Discord répond simplement « message inconnu ».

Les messages d'erreur promis (« ce message n'a pas été envoyé par ce webhook », « message introuvable ou supprimé ») et le **critère 19** ne peuvent donc pas être tenus tels qu'écrits.

**Je propose :**
- Le lien du message contient l'identifiant du salon. On le compare au salon du webhook : s'ils diffèrent et que ce n'est pas un fil, on affiche « ce message n'est pas dans le salon de ce webhook ».
- Sinon, on affiche **un seul message** : « Message introuvable : il a été supprimé, ou il n'a pas été envoyé par ce webhook ».
- Reformuler le critère 19 dans ce sens.

### M3 : Certains messages ne peuvent pas être rechargés fidèlement
Un message publié peut contenir des éléments que notre éditeur ne gère pas :

- **Aperçus de liens automatiques.** Discord les ajoute à la liste des embeds. Si on les renvoyait, ils deviendraient de faux embeds figés.
  → On les **ignore** au rechargement.
- **Boutons-liens, nouvelles mises en page Discord, sondages**, par exemple pour un message créé avec un autre outil.
  → Les modifier risque de les casser. Le message est **refusé à la déclaration**, avec une explication.
- **Images d'embed qui proviennent d'une pièce jointe.** Discord renvoie alors une adresse temporaire, qui expire au bout de quelques heures.
  → On **garde la référence à la pièce jointe**, sans recopier l'adresse temporaire. **À vérifier au lot 0.**

C'est à ajouter aux « Limites » du cahier.

### M4 : Le contenu n'est rechargé qu'à l'ouverture
Le tableau des risques affirme : « toujours rechargé juste avant la modification ».

En réalité, le contenu est rechargé **à l'ouverture**. Si quelqu'un modifie le message dans Discord pendant que l'utilisateur travaille, son changement est écrasé.

**Parade simple :** juste avant d'enregistrer, le site redemande la **date de dernière modification** à Discord. Si elle a changé, il affiche : « Ce message a été modifié entre-temps. Recharger ? » Cela coûte environ ¼ jour.

### M5 : Que devient le webhook « collé » ?
Pour modifier un message plus tard, il faut **conserver le lien du webhook**. Un lien collé à la déclaration doit donc être enregistré.

**Je propose :**
- Le lien collé est **ajouté automatiquement à « Mes webhooks »**, chiffré, et l'utilisateur en est informé.
- Supprimer un webhook utilisé par des messages suivis affiche un avertissement : « 3 messages suivis l'utilisent ; ils seront retirés de la liste ».
- Un webhook supprimé ou régénéré dans Discord provoque une erreur claire.

### M6 : Petits alignements
- **Mentions** : la modification applique la **même protection des notifications** que l'envoi (voir R2 en section 4).
- **Confirmation** : la description de la fonction parle d'un rappel du nom, le tableau des risques d'un « aperçu avant/après ». Il faut choisir. Je recommande **le rappel du nom + l'aperçu de la nouvelle version**, ce qui est plus simple.
- **Aide illustrée** : utiliser **nos propres schémas**, et non des captures de l'application Discord, pour rester cohérent avec la prudence sur la marque.
- **Maquette « Messages suivis »** : annoncée, mais **absente** de `docs/maquettes/`. Elle doit exister avant la validation des maquettes.

---

## 3. Réserves sur le suivi de la production

### P1 : Le lot 0 a besoin du webhook de test, mais le cahier ne le demande qu'au lot 6 (contradiction)
- Le lot 0 doit tester l'envoi, la lecture et la modification depuis un navigateur. **Ces tests sont impossibles sans un webhook Discord réel.** L'équipe n'a pas de compte Discord.
- Or le tableau indique : « Fin du lot 0 : rien d'obligatoire » ; le webhook de test n'est demandé qu'au **lot 6**.
- Ce manque peut, à lui seul, bloquer le premier livrable, alors que c'est le risque « élevé » du cahier.

**Je propose :**
- **Demander tout de suite** à MilFister un serveur Discord de test, un webhook et un premier message envoyé par ce webhook.
- **Ne pas attendre** ce webhook pour commencer : le lot 0 démarre par le socle, `install.php` et des tests automatiques, puis enchaîne les tests Discord dès que le webhook est reçu.
- Le point d'avancement du lot 0 indique clairement si ces tests sont faits ou en attente.

### P2 : Les réserves de l'avis v1.2 restent ouvertes
- **S1 : où récupérer les archives ?** Je recommande que l'équipe mette en ligne elle-même le site de test, via un accès FTP limité à son dossier. MilFister n'aurait plus qu'à **ouvrir un lien sur son téléphone**.
- **S2 : captures de référence.** Il faut 20 captures Discord pour le critère 3. Les retours de MilFister sur un vrai iPhone sont attendus en v0.2 et v0.3.
- **S3 : maquettes validées maintenant**, et non « fin du lot 1 ». La v0.1 constitue déjà une archive.
- **S4 : site de test protégé** par mot de passe et non indexé par les moteurs de recherche.
- **S5 : test automatique** des mises à jour successives. Fixer un délai maximal entre deux points d'avancement.

---

## 4. Réserves des avis v1.0 et v1.1, toujours absentes du cahier

**C'est la quatrième version sans elles.** Je demande au chef de projet de les **intégrer, ou de noter explicitement qu'il les écarte et pourquoi**. Le détail figure dans `docs/faisabilite.md`.

- **R1 : images de l'aperçu.** Avec « aucune ressource tierce » et une CSP « limitée à Discord », les images données par lien ne s'affichent pas. Il en va de même, désormais, pour **les images des messages suivis rechargés**.
  → Interdire seulement les scripts, polices et styles tiers ; autoriser les images en HTTPS dans l'aperçu ; corriger le critère 26.
- **R2 : mentions.** La case « empêcher @everyone **et les mentions** » bloque aussi les mentions voulues.
  → Bloquer seulement @everyone et @here par défaut ; les mentions insérées avec l'assistant notifient bien ; corriger le critère 6.
- **N1 à N7 : installeur, mises à jour et exploitation.**
  - code serveur protégé, avec auto-test par l'installeur ;
  - base de données locale uniquement ;
  - auto-effacement de l'installeur ;
  - archive de mise à jour sans `install.php` ni configuration ;
  - purges sans tâche planifiée et date de dernière connexion ;
  - colonne « suspendu » et mode d'emploi phpMyAdmin ;
  - script anti-flash dans un fichier séparé ;
  - critère « 15 minutes » une fois le domaine et le HTTPS déjà actifs.
- **Option photo comme image d'embed** : il manque toujours la décision de MilFister.

---

## 5. Estimation

| Poste | Cahier | Mon estimation |
|---|---|---|
| Base des versions 1.0 à 1.2, mes compléments compris | 15 j | 17 à 18 j |
| Messages suivis : déclaration, rechargement, modification, liste, aide, maquette, tests du critère 20 | 1,5 j | 2 j |
| Protections M3 (contenus non gérés) et M4 (modification entre-temps) | — | ½ j |
| **Total** | **16,5 j** | **≈ 19,5 à 20,5 j** |

La réserve de ½ jour pour le plan B couvre l'envoi, la lecture et la modification, qui basculent ensemble sur le serveur. Il faut ajouter ¾ jour si l'option photo est retenue.

---

## 6. Risques ajoutés ou modifiés

| Risque | Gravité | Parade |
|---|---|---|
| Message suivi effacé par un enregistrement depuis un éditeur vide | **Élevée** (aujourd'hui permis par le cahier) | Supprimer ce repli (M1) |
| Lot 0 bloqué faute de webhook de test | **Élevée** | Webhook demandé tout de suite ; socle commencé sans l'attendre (P1) |
| Boutons, mises en page ou aperçus de liens détruits lors d'une modification | Moyenne | Contenus non gérés refusés ou ignorés (M3) |
| Image d'embed qui disparaît après une modification | Moyenne | Garder la référence à la pièce jointe ; test au lot 0 (M3) |
| Modification faite ailleurs écrasée | Faible | Contrôle de la date de modification avant d'enregistrer (M4) |
| Lien de webhook collé perdu, ou supprimé alors qu'il sert à un message suivi | Faible | Enregistrement automatique et avertissement à la suppression (M5) |

---

## 7. À faire avant le lot 0

1. **MilFister** fournit **tout de suite** :
   - un serveur Discord de test, un webhook et un message envoyé par ce webhook ;
   - le sous-domaine de test et, s'il est d'accord, un accès FTP limité à ce dossier ;
   - sa validation des maquettes, une fois l'écran « Messages suivis » ajouté.
2. **Le chef de projet** :
   - retire le repli « éditeur vide » (M1) ;
   - corrige les promesses M2 à M4 et précise M5 ;
   - demande le webhook dès le lot 0 (P1) ;
   - intègre ou écarte explicitement R1, R2, N1 à N7 et S1 à S5 ;
   - porte l'estimation à environ 20 jours.

Une fois ces points réglés, **rien ne s'oppose au démarrage**. La partie socle du lot 0 peut d'ailleurs commencer dès aujourd'hui, sans attendre le webhook.
