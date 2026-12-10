# Étude de marché — Discord Webhook Messages

*Recherche faite le 10 décembre 2026. Plusieurs pages officielles n'ont pas pu être lues en détail : ce qui n'est pas vérifié est signalé.*

## 1. En bref

- **Il existe déjà des outils gratuits et bons** pour composer un message de webhook (Discohook, message.style). Le besoin « sans coder » est donc déjà couvert en partie.
- **Le prix du marché est de 0 €** pour l'essentiel. Le site doit donc être gratuit. Les offres payantes trouvées visent des bots (messages programmés, commandes), pas la composition.
- **Pistes pour se différencier** : confort sur mobile, aucun JSON visible, interface en français, compte très simple sans Discord, webhooks enregistrés. Aucune de ces pistes n'est vérifiée chez les concurrents (voir §6).
- **Une de mes décisions par défaut est à corriger** : les sondages (« polls ») sont acceptés par les webhooks (voir §4).

## 2. Concurrents directs

| Outil | Ce qu'on sait | Prix | Source |
|---|---|---|---|
| **Discohook** | Éditeur gratuit et libre de messages pour webhooks. Pas de compte requis pour envoyer. Options en plus : rôles par réaction, « flows » avec conditions. Sauvegardes surtout locales (navigateur) selon un concurrent. | Gratuit, dons facultatifs | https://github.com/discohook/discohook · https://message.style/blog/discohook-alternative |
| **message.style (Embed Generator)** | Le plus cité. Éditeur visuel, embeds, nouvelle mise en page « Components V2 », boutons de rôles, messages programmés, assistant IA. Envoi par webhook sans compte ; la connexion se fait **avec Discord** (messages sauvegardés dans le cloud). Libre (MIT). Auto-hébergement lourd : Go, PostgreSQL, stockage S3, Docker. | Éditeur et webhooks gratuits ; premium 4,99 $/mois par serveur (programmations, commandes, bot perso) | https://message.style/blog/discohook-alternative · https://github.com/merlinfuchs/embed-generator |
| **DWEEB** | Éditeur visuel pour Components V2 (conteneurs, sections, galeries, aperçu en direct, programmation). Infos issues d'une fiche top.gg, non confirmées par un site officiel. | Gratuit hors usage commercial (selon la fiche) | https://top.gg/bot/1511769679096447016 |
| **embedbuilder (Glitchii)** | Composant libre avec interface visuelle **et** éditeur JSON, intégrable dans un site. | Gratuit | https://www.github.com/Glitchii/embedbuilder |
| **embed-visualizer** | Outil pour développeurs, avec génération de code pour bibliothèques de bots. Gère mal le mode webhook. | Gratuit | https://github.com/liz3/embed-visualizer |

**Concurrents indirects** : les bots de gestion de serveur (Carl-bot, MEE6, BotGhost, etc.) envoient des annonces, mais demandent d'ajouter un bot. C'est l'opposé de l'idée « simple, sans bot ». (https://alternativeto.net/software/embed-generator/)

*Réserve* : la comparaison Discohook / message.style vient du blog de message.style lui-même, donc elle est favorable à ce dernier.

## 3. Prix : ce que le public accepte de payer

- Composer et envoyer un webhook : **gratuit partout**.
- Payant : uniquement les extras liés à un bot (programmation avancée, commandes personnalisées), vers **5 $/mois par serveur**.
- **Conséquence** : pas de modèle payant à prévoir. Le projet reste gratuit. Le seul coût est l'hébergement o2switch déjà prévu.

## 4. Fonctionnalités attendues

**Attendues de base** (présentes chez tous les concurrents) :
- Aperçu fidèle au rendu Discord.
- Embeds complets (jusqu'à 10 par message), nom et avatar du webhook, mentions, liens et images par URL.
- Envoi sans compte.

**Limites techniques de Discord, à connaître** (doc officielle, https://docs.discord.com/developers/resources/webhook) :
- Texte : **2 000 caractères** maximum.
- Embeds : **10 maximum** par message.
- Il faut au moins un contenu (texte, embed, fichier…).
- Fichiers : envoi possible, mais la page ne donne pas de limite de taille. À confirmer côté hébergement.
- **Sondages** : le champ « poll » est accepté dans les paramètres d'un webhook. Ma décision n°4 (« sondages exclus ») est donc **probablement fausse** : à vérifier par un test avant de trancher.
- **Boutons interactifs** : ils ne marchent pas avec un webhook ordinaire. Exclusion confirmée.
- **Components V2** (nouvelle mise en page : conteneurs, sections, galeries d'images, séparateurs) : possible avec un webhook ordinaire en ajoutant le paramètre `with_components`, mais **uniquement pour les éléments non interactifs**. Il y a une contrainte forte : un message en mode V2 **ne peut pas contenir** de texte simple, d'embed classique, de fichier ni de sondage. Il faut donc proposer **deux modes** : « classique » (texte + embeds) et « moderne » (V2).
- Fil de discussion (`thread_id`) et création d'un fil dans un salon forum (`thread_name`) : possibles. Fonction utile que beaucoup d'outils négligent (non vérifié chez les concurrents).
- Les limites de débit (nombre d'envois par minute) ne sont pas indiquées sur cette page : prévoir une gestion d'erreur claire.

**Fonctions des concurrents qu'on ne peut pas copier** : boutons de rôles, commandes, programmation fiable (cela demande un bot ou une tâche planifiée). La programmation resterait difficile sur du mutualisé. Hors périmètre V1, comme prévu.

## 5. Public visé

- Gestionnaires de serveurs Discord (annonces, règles, événements), souvent non techniciens, souvent **sur téléphone** (Discord est très utilisé sur mobile).
- Francophones : je n'ai trouvé aucun outil de ce type en français. Cela reste à confirmer par une recherche plus poussée (limite : moteur de recherche orienté États-Unis).

## 6. Où le projet peut se démarquer (hypothèses à vérifier)

1. **Vraie utilisation tactile** : aucune source consultée ne parle du mobile pour Discohook ou message.style. À tester soi-même sur téléphone avant de s'appuyer là-dessus.
2. **Zéro JSON visible** : Glitchii propose un éditeur JSON à côté de l'interface, et Discohook en propose un aussi, d'après leur positionnement. Ici, ce serait un choix assumé.
3. **Compte sans Discord** (identifiant + mot de passe) : message.style impose la connexion Discord pour sauvegarder dans le cloud. Pour Discohook, les sauvegardes sont surtout locales (selon un concurrent). C'est un vrai créneau, mais attention : sans e-mail, pas de récupération de mot de passe (déjà annoncé aux utilisateurs).
4. **Webhooks enregistrés et choisis dans une liste** : pratique, mais ça demande de stocker des liens sensibles. Risque à traiter sérieusement (chiffrement côté serveur).
5. **Interface en français** : probablement peu d'offres, à confirmer.

## 7. Risques

- **Marché saturé de gratuit** : difficile de convaincre quelqu'un de quitter Discohook s'il n'est pas gêné. L'atout principal doit être la simplicité et le confort mobile.
- **Discord fait évoluer son format** (V2, nouveautés) : le site devra suivre. Prévoir une structure facile à mettre à jour.
- **Liens de webhook stockés** : si fuite, n'importe qui peut poster dans les salons. À protéger.
- **Abus** : un site ouvert peut servir à envoyer du spam via des webhooks. Prévoir des limites d'envoi.
- **Hébergement mutualisé** : l'architecture lourde de message.style (Go, PostgreSQL, S3, Docker) ne s'y installe pas. Il faut une solution plus légère (PHP + MySQL, par exemple), ce que MilForge tranchera à l'étape technique.

## 8. Recommandations

1. Garder le périmètre actuel, mais **ajouter le mode « moderne » (Components V2 non interactifs)** à côté du mode classique, avec une explication claire de leur incompatibilité.
2. **Revoir les sondages** : probablement faisables, à tester.
3. Ajouter le choix d'un **fil de discussion / salon forum** à l'envoi.
4. Faire du **mobile** le critère d'acceptation n°1 (tests sur vrai téléphone).
5. Rester **gratuit**, sans publicité intrusive.
6. Prévoir plus tard : modèles prêts à l'emploi, export/import de messages (compatibilité avec le format JSON de Discohook, pour faciliter l'arrivée des utilisateurs existants).

## 9. Sources et limites

- https://github.com/discohook/discohook
- https://message.style/blog/discohook-alternative
- https://github.com/merlinfuchs/embed-generator
- https://top.gg/bot/1511769679096447016
- https://www.github.com/Glitchii/embedbuilder
- https://github.com/liz3/embed-visualizer
- https://alternativeto.net/software/embed-generator/
- https://docs.discord.com/developers/resources/webhook

Limites : le site officiel de Discohook n'a pas pu être lu (page vide), donc ses fonctions exactes sont connues indirectement. Aucune donnée chiffrée sur le nombre d'utilisateurs. La recherche web est limitée aux résultats américains.
