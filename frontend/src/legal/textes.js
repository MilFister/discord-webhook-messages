/*
 * Textes légaux définitifs, repris de docs/legal/textes-legaux.md (v1.0). Aucun HTML : des chaînes à syntaxe minimale
 * (**gras**, *italique*, `code`) et deux variables, {{editeur}} et {{contact}}, remplacées à l'affichage par
 * les valeurs de install.php (src/legal/inline.js). Le test legal-ecran.test.js compare ce fichier au document source.
 */
export const SECTIONS = Object.freeze([
  {
    "id": "mentions",
    "titre": "Mentions légales",
    "maj": "Dernière mise à jour : 12 décembre 2026",
    "blocs": [
      {
        "t": "dl",
        "entrees": [
          {
            "terme": "Éditeur du site",
            "lignes": [
              "{{editeur}}, personne physique (particulier, sans activité professionnelle liée à ce site).",
              "Conformément à l'article 6, III, 2 de la loi n° 2004-575 du 21 juin 2004 pour la confiance dans l'économie numérique (LCEN), un particulier peut ne faire figurer que le nom et les coordonnées de son hébergeur, à condition de lui avoir communiqué son identité. C'est le cas ici : l'éditeur a donné son identité complète à l'hébergeur."
            ]
          },
          {
            "terme": "Directeur de la publication",
            "lignes": [
              "{{editeur}}."
            ]
          },
          {
            "terme": "Hébergeur",
            "lignes": [
              "o2switch, société par actions simplifiée (SAS)",
              "222-224 Boulevard Gustave Flaubert, 63000 Clermont-Ferrand, France",
              "Téléphone : 04 44 44 60 40"
            ]
          },
          {
            "terme": "Contact",
            "lignes": [
              "Voir la section « Contact et signalements » : {{contact}}."
            ]
          },
          {
            "terme": "Indépendance vis-à-vis de Discord",
            "lignes": [
              "Webhook Messages est un service indépendant : **non affilié à Discord**, ni approuvé ou soutenu par lui. « Discord » est une marque de ses propriétaires. Le site reproduit l'apparence d'un message pour l'aperçu, sans utiliser de logo ni de police de Discord."
            ]
          },
          {
            "terme": "Propriété intellectuelle",
            "lignes": [
              "Le code et les textes du site appartiennent à son éditeur. Les bibliothèques et polices embarquées conservent leurs licences, listées dans le fichier `licences.txt` du site. Les contenus que vous écrivez ou enregistrez restent les vôtres."
            ]
          },
          {
            "terme": "Langue et droit applicable",
            "lignes": [
              "Le site est en français et soumis au droit français."
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "confidentialite",
    "titre": "Politique de confidentialité",
    "maj": "Dernière mise à jour : 12 décembre 2026",
    "blocs": [
      {
        "t": "h3",
        "texte": "Qui est responsable de vos données"
      },
      {
        "t": "p",
        "lignes": [
          "{{editeur}} (voir les mentions légales) est responsable du traitement. Pour toute demande : {{contact}}."
        ]
      },
      {
        "t": "p",
        "lignes": [
          "Le site marche sans compte (l'éditeur, l'aperçu et l'envoi fonctionnent dans votre navigateur). Les données ci-dessous ne concernent que les personnes qui **créent un compte**, plus les journaux techniques de tout visiteur."
        ]
      },
      {
        "t": "h3",
        "texte": "Ce que nous gardons, et pourquoi"
      },
      {
        "t": "table",
        "entetes": [
          "Donnée",
          "Pourquoi",
          "Base légale (RGPD)"
        ],
        "lignes": [
          [
            "Votre **identifiant** et votre **mot de passe**, ce dernier **haché** (jamais en clair, jamais récupérable)",
            "Créer et protéger votre compte, vous reconnaître à la connexion",
            "Exécution du service que vous demandez (art. 6.1.b)"
          ],
          [
            "Vos **webhooks** : nom et lien, **chiffré**",
            "Les retrouver sans les recopier",
            "Exécution du service (art. 6.1.b)"
          ],
          [
            "Vos **messages enregistrés** (bibliothèque)",
            "Les retrouver et les réutiliser",
            "Exécution du service (art. 6.1.b)"
          ],
          [
            "Votre **préférence de thème** (automatique, clair ou sombre)",
            "Afficher le site comme vous l'avez choisi",
            "Exécution du service (art. 6.1.b)"
          ],
          [
            "Vos **messages suivis** : leur nom, le webhook associé, et les identifiants Discord du message et du fil",
            "Pouvoir modifier un message déjà publié",
            "Exécution du service (art. 6.1.b)"
          ],
          [
            "Dates de création, de dernière modification et de **dernière activité** du compte",
            "Faire marcher le compte et supprimer les comptes inactifs",
            "Exécution du service ; intérêt légitime (minimiser les données conservées)"
          ],
          [
            "Une **empreinte** de votre adresse IP (IP hachée, jamais l'adresse en clair) lors des échecs de connexion et des inscriptions",
            "Limiter les essais de mots de passe et les inscriptions en masse",
            "Intérêt légitime : sécurité et prévention des abus (art. 6.1.f)"
          ],
          [
            "**Journaux techniques** d'erreurs du serveur (sans lien de webhook, sans mot de passe, sans contenu de message)",
            "Corriger les pannes, protéger le service",
            "Intérêt légitime (art. 6.1.f)"
          ]
        ]
      },
      {
        "t": "p",
        "lignes": [
          "Nous ne demandons **ni e-mail, ni nom, ni numéro de téléphone** pour créer un compte. Nous ne faisons ni publicité, ni statistiques, ni profilage."
        ]
      },
      {
        "t": "h3",
        "texte": "Messages suivis : le contenu reste chez Discord"
      },
      {
        "t": "p",
        "lignes": [
          "Pour un message suivi, nous gardons seulement son **nom**, le **webhook associé** et les **identifiants Discord du message et du fil**. **Le contenu d'un message suivi n'est pas stocké chez nous** : il est rechargé depuis Discord à chaque modification, directement par votre navigateur. Le site ne permet que de **modifier** un message suivi : jamais de le supprimer ni de le renvoyer."
        ]
      },
      {
        "t": "p",
        "lignes": [
          "Si Discord ne répond pas, vous pouvez repartir d'un de vos messages enregistrés de la bibliothèque, que vous choisissez vous-même ; sinon l'éditeur reste vide."
        ]
      },
      {
        "t": "h3",
        "texte": "Qui reçoit vos données"
      },
      {
        "t": "p",
        "lignes": [
          "**Personne** : nous ne vendons, ne partageons et ne transmettons vos données à aucun tiers. Notre hébergeur, o2switch (France), les conserve pour notre compte, en tant que sous-traitant."
        ]
      },
      {
        "t": "p",
        "lignes": [
          "**Discord** reçoit vos messages **directement depuis votre navigateur** quand vous les envoyez ou les modifiez : ils ne passent pas par notre serveur, qui ne contacte jamais Discord. Cet envoi est un acte que vous décidez ; Discord traite ensuite vos données selon sa propre politique de confidentialité, dont nous ne sommes pas responsables (Discord est une société établie aux États-Unis : des transferts hors de l'Union européenne peuvent avoir lieu de son fait)."
        ]
      },
      {
        "t": "p",
        "lignes": [
          "Les fichiers que vous joignez à un message partent de votre appareil directement vers Discord : **nous ne les stockons pas**."
        ]
      },
      {
        "t": "h3",
        "texte": "Cookies et stockage local : pas de bandeau"
      },
      {
        "t": "p",
        "lignes": [
          "Le site n'utilise que ce qui est **strictement nécessaire** à son fonctionnement, et **aucun traceur tiers** (ni publicité, ni statistiques, ni police ou script externe). C'est pourquoi il n'y a **pas de bandeau** de consentement."
        ]
      },
      {
        "t": "table",
        "entetes": [
          "Élément",
          "Contenu",
          "Durée"
        ],
        "lignes": [
          [
            "Cookie `dwm_session` (seulement si vous êtes connecté)",
            "Identifiant de session, `HttpOnly`, `SameSite=Strict`, `Secure` en HTTPS",
            "**30 jours** au plus après la dernière activité, et **90 jours** au plus depuis la connexion ; vous devez alors vous reconnecter"
          ],
          [
            "Stockage local du navigateur, `dwm.brouillon`",
            "Votre brouillon de message (texte, nom, avatar, embeds, options), **sans le lien du webhook**",
            "Jusqu'à ce que vous l'effaciez (vider l'éditeur, ou effacer les données du site dans votre navigateur)"
          ],
          [
            "Stockage local, `dwm.theme`",
            "Votre choix de thème",
            "Idem"
          ],
          [
            "Stockage local, `dwm.apercu` et `dwm.ouvert`",
            "Thème de l'aperçu (comme le site, Discord clair ou sombre) ; nom et identifiant du dernier message de la bibliothèque ouvert (ni contenu, ni lien)",
            "Idem"
          ]
        ]
      },
      {
        "t": "p",
        "lignes": [
          "Ces données restent **dans votre navigateur** ; elles ne sont pas envoyées à notre serveur, sauf votre préférence de thème, enregistrée avec votre compte quand vous en avez un."
        ]
      },
      {
        "t": "h3",
        "texte": "Images affichées par adresse"
      },
      {
        "t": "p",
        "lignes": [
          "Quand vous indiquez l'adresse (URL) d'une image dans un message, l'aperçu la charge depuis le site qui l'héberge. **Ce site reçoit alors votre adresse IP** et les informations habituelles de votre navigateur. Nous ne contrôlons pas ces sites : n'indiquez que des adresses de confiance."
        ]
      },
      {
        "t": "h3",
        "texte": "Combien de temps nous gardons vos données"
      },
      {
        "t": "table",
        "entetes": [
          "Donnée",
          "Durée"
        ],
        "lignes": [
          [
            "Compte, webhooks, messages enregistrés, messages suivis",
            "Tant que votre compte existe ; **les comptes inactifs sont supprimés après 24 mois** sans connexion, avec tout ce qu'ils contiennent. Sans e-mail, nous ne pouvons pas vous prévenir avant : reconnectez-vous de temps en temps, ou exportez vos données."
          ],
          [
            "Empreinte d'IP : échecs de connexion",
            "**24 heures**"
          ],
          [
            "Empreinte d'IP : inscriptions",
            "**48 heures**"
          ],
          [
            "Journaux techniques",
            "**90 jours**"
          ],
          [
            "Session",
            "**30 jours** d'inactivité, **90 jours** au plus (voir ci-dessus)"
          ],
          [
            "Suppression à votre demande",
            "Immédiate : le compte et tout ce qui s'y rattache sont effacés"
          ]
        ]
      },
      {
        "t": "p",
        "lignes": [
          "Les sauvegardes éventuelles de l'hébergeur sont écrasées selon son propre calendrier."
        ]
      },
      {
        "t": "h3",
        "texte": "Sécurité"
      },
      {
        "t": "p",
        "lignes": [
          "Mots de passe hachés (Argon2id), liens de webhook chiffrés, connexion en HTTPS, limitation des essais de connexion et d'inscription par identifiant et par adresse IP hachée, protection contre les envois forcés depuis un autre site. En cas de violation de données présentant un risque pour vous, nous préviendrions la CNIL sous 72 heures et, selon la gravité, les personnes concernées."
        ]
      },
      {
        "t": "h3",
        "texte": "Vos droits"
      },
      {
        "t": "p",
        "lignes": [
          "Vous avez le droit d'**accéder** à vos données, de les **rectifier**, de les **effacer**, de les **recevoir** dans un format réutilisable (portabilité), de vous **opposer** à un traitement fondé sur l'intérêt légitime et de **limiter** le traitement. Vous pouvez aussi définir des directives sur le sort de vos données après votre décès."
        ]
      },
      {
        "t": "ul",
        "items": [
          "**Exporter vos données** et **supprimer votre compte** : à tout moment, depuis l'écran Compte. L'export est un fichier JSON qui contient vos webhooks **avec leurs liens en entier** : gardez-le comme un mot de passe.",
          "Toute autre demande : écrivez à {{contact}}. Sans e-mail attaché à votre compte, nous pouvons vous demander de prouver que le compte est le vôtre (par exemple en vous y connectant) avant d'agir. Nous répondons dans un délai d'un mois.",
          "Vous pouvez introduire une **réclamation auprès de la CNIL** : www.cnil.fr, 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07."
        ]
      },
      {
        "t": "h3",
        "texte": "Âge minimum"
      },
      {
        "t": "p",
        "lignes": [
          "Le service est **réservé aux personnes de 15 ans et plus** (âge du consentement numérique en France). Si vous avez moins de 15 ans, ne créez pas de compte. Si nous apprenons qu'un compte appartient à une personne plus jeune, nous le supprimons."
        ]
      },
      {
        "t": "h3",
        "texte": "Modifications de ce texte"
      },
      {
        "t": "p",
        "lignes": [
          "La date en haut de page indique la dernière mise à jour. Un changement important est signalé sur le site."
        ]
      }
    ]
  },
  {
    "id": "cgu",
    "titre": "Conditions générales d’utilisation",
    "maj": "Dernière mise à jour : 12 décembre 2026",
    "blocs": [
      {
        "t": "p",
        "lignes": [
          "Webhook Messages est un service **gratuit**. En l'utilisant, vous acceptez ces conditions."
        ]
      },
      {
        "t": "h3",
        "texte": "Qui peut utiliser le service"
      },
      {
        "t": "p",
        "lignes": [
          "Le service est **réservé aux 15 ans et plus**. En créant un compte ou en utilisant le site, vous déclarez avoir au moins 15 ans."
        ]
      },
      {
        "t": "h3",
        "texte": "Ce que fait le service, et ce qu'il ne fait pas"
      },
      {
        "t": "p",
        "lignes": [
          "Webhook Messages est un outil indépendant, **non affilié à Discord**, qui permet de composer, prévisualiser et envoyer des messages par webhook, de garder des messages et des webhooks dans un compte, et de **modifier** des messages déjà publiés."
        ]
      },
      {
        "t": "ul",
        "items": [
          "Pour les **messages suivis**, le service permet uniquement de **modifier** un message déjà publié. Il ne **supprime jamais** un message et ne le **renvoie jamais**.",
          "Les messages partent **directement de votre navigateur vers Discord** ; notre serveur ne les relaie pas.",
          "L'aperçu est une approximation : le rendu réel sur Discord peut différer."
        ]
      },
      {
        "t": "h3",
        "texte": "Usages interdits"
      },
      {
        "t": "p",
        "lignes": [
          "Il est interdit d'utiliser le service pour :"
        ]
      },
      {
        "t": "ul",
        "items": [
          "le **spam**, l'envoi massif ou répété de messages non sollicités ;",
          "le **harcèlement**, les menaces, les discours de haine ;",
          "publier des **contenus illicites** (notamment ceux contraires au droit français ou européen, ou portant atteinte aux droits d'autrui) ;",
          "**contourner les règles de Discord** (conditions d'utilisation, règles de la communauté, limites de débit, politique des développeurs) ;",
          "tenter d'accéder aux comptes ou aux données d'autres utilisateurs, de perturber le service ou de contourner ses limites."
        ]
      },
      {
        "t": "h3",
        "texte": "Votre responsabilité"
      },
      {
        "t": "p",
        "lignes": [
          "Vous êtes **seul responsable** :"
        ]
      },
      {
        "t": "ul",
        "items": [
          "de vos **contenus** (textes, images, liens, mentions), y compris les données de tiers qu'ils contiennent ;",
          "de vos **fichiers** et des images dont vous indiquez l'adresse ;",
          "de vos **webhooks** : un lien de webhook est un secret, quiconque le possède peut publier sur le salon. Gardez-le, et régénérez-le dans Discord s'il fuit ;",
          "de **chaque message que vous envoyez, et de chaque modification** que vous apportez à un message déjà publié, y compris par erreur : le service n'offre ni annulation ni historique des modifications d'un message publié ;",
          "du respect des règles du serveur Discord concerné et des conditions de Discord."
        ]
      },
      {
        "t": "p",
        "lignes": [
          "Vous restez titulaire des droits sur vos contenus. Vous nous accordez seulement le droit de les stocker et de les traiter pour faire marcher le service."
        ]
      },
      {
        "t": "h3",
        "texte": "Disponibilité et garanties"
      },
      {
        "t": "p",
        "lignes": [
          "Le service est fourni **« en l'état », sans garantie** de disponibilité, de continuité, d'absence d'erreur ou d'adéquation à un usage particulier. Il peut être interrompu, modifié ou arrêté à tout moment. Pensez à **exporter vos données** régulièrement."
        ]
      },
      {
        "t": "p",
        "lignes": [
          "Dans la mesure permise par la loi, l'éditeur ne répond pas des dommages indirects ni de la perte de données, de messages ou d'accès à un salon Discord. Rien dans ces conditions ne limite une responsabilité qui ne peut pas l'être légalement."
        ]
      },
      {
        "t": "h3",
        "texte": "Suspension et suppression"
      },
      {
        "t": "p",
        "lignes": [
          "Un compte qui enfreint ces conditions peut être **suspendu ou supprimé**, sans préavis en cas d'abus grave. Les comptes inactifs depuis 24 mois sont supprimés. Vous pouvez supprimer votre compte à tout moment depuis l'écran Compte."
        ]
      },
      {
        "t": "h3",
        "texte": "Signaler un abus"
      },
      {
        "t": "p",
        "lignes": [
          "Pour signaler un contenu ou un usage illicite ou abusif, voir « Contact et signalements »."
        ]
      },
      {
        "t": "h3",
        "texte": "Modification des conditions, droit applicable"
      },
      {
        "t": "p",
        "lignes": [
          "Ces conditions peuvent évoluer ; la date de mise à jour figure en haut de page. Elles sont soumises au droit français. En cas de litige, vous pouvez recourir aux juridictions françaises compétentes."
        ]
      }
    ]
  },
  {
    "id": "contact",
    "titre": "Contact et signalements",
    "maj": "Une adresse dédiée, saisie à l'installation.",
    "blocs": [
      {
        "t": "p",
        "lignes": [
          "Pour une demande liée à vos données (RGPD), ou pour **signaler un contenu ou un usage abusif** :"
        ]
      },
      {
        "t": "p",
        "lignes": [
          "**{{contact}}**"
        ]
      },
      {
        "t": "p",
        "lignes": [
          "Cette adresse est aussi le **point de contact unique** prévu par le règlement (UE) 2022/2065 sur les services numériques (DSA, art. 11 et 12), pour les autorités des États membres, la Commission européenne et les utilisateurs. Vous pouvez y écrire en français (ou en anglais)."
        ]
      },
      {
        "t": "p",
        "lignes": [
          "**Pour un signalement**, indiquez si possible :"
        ]
      },
      {
        "t": "ul",
        "items": [
          "l'adresse de la page ou l'identifiant concerné ;",
          "les raisons pour lesquelles vous estimez le contenu illicite ou abusif ;",
          "votre nom et votre adresse e-mail (facultatif, sauf si vous souhaitez une réponse) ;",
          "une déclaration de bonne foi."
        ]
      },
      {
        "t": "p",
        "lignes": [
          "Nous examinons les signalements rapidement et retirons sans délai un contenu manifestement illicite. Le service ne publie pas de contenu au public : les messages enregistrés restent privés dans chaque compte."
        ]
      },
      {
        "t": "p",
        "lignes": [
          "*Pour une demande de droits sur vos données, voir aussi « Politique de confidentialité ».*"
        ]
      }
    ]
  }
])
