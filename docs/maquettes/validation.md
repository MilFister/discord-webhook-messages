# Grille de validation des maquettes

*Discord Webhook Messages — lot 1*

Cette grille est à remplir par toi, puis à renvoyer à MilForge. Tu peux la remplir sur ton téléphone : mets une croix dans la case, ou réponds simplement en recopiant le nom de l’écran et OK / à revoir.

**Important : sans ta validation, le développement de l'interface ne commence pas.** *(Validation obtenue le 11 décembre 2026, voir « Décision enregistrée » ci-dessous.)*

## Comment faire

1. Ouvre `index.html` (la porte d'entrée, dans le même dossier que cette grille). MilForge t'en envoie le lien ou les fichiers.
2. Pour chaque écran ci-dessous, touche son lien, puis regarde-le **en thème clair** (☀) et **en thème sombre** (☾), avec le sélecteur en haut à droite.
3. Coche « OK » ou « à revoir » pour chaque thème, et note ce qui te gêne.

## Les écrans

### [Messages suivis (mobile)](suivis-mobile.html) — *à regarder en priorité*
- Thème clair : [x] OK   [ ] à revoir
- Thème sombre : [x] OK   [ ] à revoir
- Remarques : aucune

### [Modifier un message suivi (mobile)](modification-mobile.html) — *à regarder en priorité*
- Thème clair : [x] OK   [ ] à revoir
- Thème sombre : [x] OK   [ ] à revoir
- Remarques : aucune

### [Éditeur (mobile)](editeur-mobile.html)
- Thème clair : [x] OK   [ ] à revoir
- Thème sombre : [x] OK   [ ] à revoir
- Remarques : aucune

### [Aperçu (mobile)](apercu-mobile.html)
- Thème clair : [x] OK   [ ] à revoir
- Thème sombre : [x] OK   [ ] à revoir
- Remarques : aucune

### [Envoyer le message (mobile)](envoi-mobile.html)
- Thème clair : [x] OK   [ ] à revoir
- Thème sombre : [x] OK   [ ] à revoir
- Remarques : aucune

### [Mes messages, webhooks et quotas (mobile)](bibliotheque-mobile.html)
- Thème clair : [x] OK   [ ] à revoir
- Thème sombre : [x] OK   [ ] à revoir
- Remarques : aucune

### [Compte (mobile)](compte-mobile.html)
- Thème clair : [x] OK   [ ] à revoir
- Thème sombre : [x] OK   [ ] à revoir
- Remarques : aucune

### [Éditeur (tablette et ordinateur)](ordinateur.html)
- Thème clair : [x] OK   [ ] à revoir
- Thème sombre : [x] OK   [ ] à revoir
- Remarques : aucune

### [Messages suivis (tablette et ordinateur)](suivis-ordinateur.html) — *à regarder en priorité*
- Thème clair : [x] OK   [ ] à revoir
- Thème sombre : [x] OK   [ ] à revoir
- Remarques : aucune

### [Modifier un message suivi (tablette et ordinateur)](modification-ordinateur.html) — *à regarder en priorité*
- Thème clair : [x] OK   [ ] à revoir
- Thème sombre : [x] OK   [ ] à revoir
- Remarques : aucune

### [Pages légales](pages-legales.html)
- Thème clair : [x] OK   [ ] à revoir
- Thème sombre : [x] OK   [ ] à revoir
- Remarques : aucune

### [Installation](installation.html)
- Thème clair : [x] OK   [ ] à revoir
- Thème sombre : [x] OK   [ ] à revoir
- Remarques : aucune

## Quelques questions

Réponds en quelques mots, comme tu veux.

1. **L'identité** (couleurs, polices, logo) te plaît-elle ?
   Réponse : aucune remarque (réponse globale : « Maquettes OK »)
2. **Les boutons** sont-ils faciles à toucher du pouce ?
   Réponse : aucune remarque (réponse globale : « Maquettes OK »)
3. **L'aperçu** ressemble-t-il assez à Discord ?
   Réponse : aucune remarque (réponse globale : « Maquettes OK »)
4. **L'écran « Messages suivis »** est-il clair ? On peut seulement modifier un message déjà publié, et « Retirer » ne supprime rien sur Discord : est-ce bien compris ?
   Réponse : aucune remarque (réponse globale : « Maquettes OK »)
5. **La tablette et l'ordinateur** te conviennent-ils (éditeur et aperçu côte à côte) ?
   Réponse : aucune remarque (réponse globale : « Maquettes OK »)

## Ta décision

Coche une seule case.

- [x] **Je valide les maquettes**
- [ ] **Je valide avec les retouches ci-dessous**
- [ ] **Je ne valide pas**

Retouches ou raisons : aucune.

*Rappel : sans validation, le développement de l'interface ne commence pas.*

---

## Décision enregistrée

**Maquettes validées le 11 décembre 2026, sans remarque.**

- **Source** : réponse de MilFister du 11 décembre 2026 : « Maquettes OK et envoi OK ». Les cases ci-dessus ont été cochées par MilForge d'après cette réponse unique et globale. Il n'y a pas de réponse écran par écran.
- **Portée** : tous les écrans de la grille, en **thème clair** et en **thème sombre**, sans remarque. Écran « Messages suivis » et « Modifier un message suivi » compris (versions mobile et ordinateur).
- **Nombre d'écrans** : MilFister parle de 14 écrans. La grille et la porte d'entrée (`index.html`) en listent **12** (7 mobiles, 3 tablette/ordinateur, pages légales, installation). Les 12 sont validés. S'il en manquait deux à ses yeux, il suffit de nous le dire ; rien d'autre n'est en attente.
- **Conséquence** : le blocage « maquettes à valider » est levé. Le développement de l'interface se poursuit sans réserve sur les maquettes.

## Envoi réel vers Discord : confirmé

MilFister a confirmé le 11 décembre 2026 (« envoi OK ») que l'envoi réel vers un vrai webhook Discord fonctionne.

- Le statut « à confirmer » de l'envoi direct depuis le navigateur (rapport du lot 0, `docs/rapports/lot-0-tests-discord.md`) passe à **confirmé**.
- **Le plan B (envoi par le serveur PHP) n'est pas nécessaire** et n'est pas activé. L'envoi reste direct, du navigateur vers Discord.
- **Limite de ce constat** : il porte sur l'envoi. La lecture et la modification d'un message déjà publié (messages suivis, lot 6) n'ont pas été citées dans sa réponse ; elles restent à vérifier avec un vrai webhook au lot 6, comme prévu par le cahier des charges.
