# Obligations FR/UE — Discord Webhook Messages

> ⚠️ **Ceci n'est pas un avis juridique.** C'est un inventaire des obligations probables, pour t'aider à préparer le projet. Les points marqués 🔴 méritent l'avis d'un professionnel (avocat, DPO, expert-comptable) avant le lancement public.

## 1. Qualification du projet (hypothèses)
- Site **gratuit**, ouvert à tous, avec **comptes facultatifs** (identifiant + mot de passe).
- Nous traitons des **données personnelles** dès qu'il y a un compte (identifiant, mot de passe haché, adresse IP dans les journaux), et surtout des **liens de webhook** (secrets : qui les possède peut poster sur un salon).
- Pas d'e-mail, pas de paiement, pas de publicité prévue → le périmètre reste **léger**.
- Hypothèse : **personne physique (particulier) ou micro-entreprise** comme éditeur. À confirmer (voir §3).

## 2. RGPD (obligatoire dès qu'il y a un compte)
**À faire :**
1. **Base légale** : exécution du service (comptes) + intérêt légitime (sécurité, anti-abus).
2. **Politique de confidentialité** claire, en français : quelles données, pourquoi, combien de temps, où, qui y accède, droits des personnes, contact.
3. **Minimisation** : ne collecter que identifiant + mot de passe haché + webhooks + messages. Pas de données superflues.
4. **Droits des utilisateurs** : accès, rectification, **suppression** (prévoir un bouton « Supprimer mon compte » qui efface tout), export. Sans e-mail, prévoir un **moyen de contact** (ex. adresse dédiée ou formulaire) pour les demandes.
5. **Durées de conservation** : définir (ex. suppression des comptes inactifs après 12–24 mois, journaux techniques ≤ 12 mois). Prévenir l'utilisateur avant suppression est impossible sans e-mail : l'indiquer dans la politique.
6. **Sécurité** (art. 32) : mots de passe hachés (argon2/bcrypt), **HTTPS obligatoire**, **liens de webhook chiffrés** en base (ce sont des secrets), limitation de tentatives, sauvegardes protégées.
7. **Registre des traitements** (art. 30) : document interne simple, à tenir même pour un petit site.
8. **Violation de données** : procédure minimale ; notification à la **CNIL sous 72 h** si risque pour les personnes.
9. **Hébergeur (o2switch)** = sous-traitant : vérifier son accord de traitement (DPA) et la localisation des données (o2switch est en France, point favorable).
10. **Adresses IP** : données personnelles. Limiter leur conservation dans les journaux.
11. **Contenu des messages** : les utilisateurs peuvent y mettre des données de tiers (pseudos, mentions). Prévoir dans les CGU que l'utilisateur en est responsable.

**Cas particuliers :**
- Mots de passe sans récupération : pas illégal, mais **informer clairement** (déjà prévu).
- **Transferts hors UE** : l'envoi vers Discord (société américaine) se fait à l'initiative de l'utilisateur, depuis notre serveur si on relaie. Si le serveur relaie le message, **nous transmettons** des données à Discord : à mentionner dans la politique de confidentialité. 🔴 À valider si l'envoi passe par notre serveur plutôt que directement depuis le navigateur (l'envoi navigateur évite d'être intermédiaire, mais peut être bloqué par CORS — choix technique à arbitrer).
- **Mineurs** : Discord impose 13 ans minimum (16 ans dans certains pays). En France, le consentement numérique est à **15 ans** (loi Informatique et Libertés). Prévoir une mention « réservé aux 15 ans et plus » ou équivalent. 🔴 si tu vises un public jeune.

## 3. Mentions légales (LCEN, art. 6)
Obligatoires pour tout site publié en France, même gratuit :
- **Éditeur** : nom/prénom (ou raison sociale), adresse, e-mail ou formulaire de contact. Un particulier **non professionnel** peut garder l'anonymat en indiquant seulement l'hébergeur, **à condition** d'avoir communiqué son identité à l'hébergeur. Compromis courant : adresse de contact dédiée.
- **Directeur de la publication.**
- **Hébergeur** : o2switch (raison sociale, adresse, téléphone) — à reprendre de leur site.
- Si activité professionnelle (même micro-entreprise) : **SIRET**, forme juridique, etc.

## 4. Cookies et traceurs (ePrivacy / CNIL)
- **Cookie de session / connexion** : strictement nécessaire → **pas de consentement requis**, mais à **mentionner** dans la politique.
- **Stockage local (localStorage)** pour brouillons : exempté si strictement nécessaire à la demande de l'utilisateur ; à mentionner.
- **Statistiques / publicité / polices ou scripts tiers** : dès qu'on ajoute Google Analytics, Google Fonts depuis CDN, etc. → consentement ou **outil exempté** (ex. Matomo configuré en exemption CNIL, ou analytics sans cookies). **Recommandation : zéro traceur tiers**, hébergement local des polices et scripts, donc **pas de bandeau cookies** nécessaire.
- Attention aux **aperçus d'images par URL** : charger une image externe envoie l'IP de l'utilisateur au serveur tiers. Le dire dans la politique.

## 5. CGU (conditions d'utilisation)
Pas de CGV (rien n'est vendu), mais des **CGU** sont fortement recommandées :
- Usage interdit : spam, harcèlement, contenus illicites, contournement des règles de Discord, envoi massif.
- **Responsabilité de l'utilisateur** sur le contenu envoyé et sur la garde de ses webhooks.
- Pas de garantie de disponibilité ; limitation de responsabilité (dans la mesure permise).
- Droit de suspendre ou supprimer un compte abusif.
- Mention « **Service non affilié à Discord** » : à ne pas utiliser le logo ou le nom de façon à suggérer un partenariat. 🔴 Vérifier les règles de marque de Discord pour l'aperçu « fidèle au rendu Discord » (reproduire l'apparence est courant, mais éviter logos et noms officiels).
- **Conditions d'utilisation de Discord** : l'outil doit respecter les conditions et la politique des développeurs de Discord (limites de débit, interdiction de spam). Prévoir des limites côté serveur.

## 6. Signalement de contenus illicites (DSA – règlement UE 2022/2065)
- Si nous **stockons des messages d'utilisateurs** sans les rendre publics (sauvegarde privée), le risque reste faible : **service d'hébergement** au sens du DSA, avec obligations allégées (micro/petite entreprise exemptée de plusieurs obligations).
- À prévoir quand même : **point de contact** pour les autorités et utilisateurs, et **mécanisme simple de signalement** (adresse de contact suffit).
- Retrait rapide d'un contenu manifestement illicite signalé. 🔴 Si le site devait un jour permettre le **partage public** de messages ou de modèles, l'avis d'un juriste devient pertinent.

## 7. Accessibilité (RGAA / directive européenne EAA)
- **Le RGAA** s'impose aux services publics et grandes entreprises (CA > 250 M€). **Un site perso ou une micro-entreprise n'est pas obligé**.
- **EAA (loi applicable depuis le 28 juin 2025)** : concerne les services au consommateur (e-commerce, banque, transport…). Un outil gratuit non commercial est a priori **hors champ**, et les **micro-entreprises** de services sont **exemptées**. 🔴 À confirmer si le statut change (société, monétisation).
- **Recommandation** : viser quand même les bonnes pratiques **WCAG 2.1 AA** : contrastes, navigation clavier, étiquettes de champs, tailles tactiles, compatibilité lecteurs d'écran. C'est cohérent avec l'objectif mobile/tactile, et ça protège pour la suite.
- Un composeur visuel (glisser-déposer, sélecteurs de couleur) est un point difficile : prévoir des **alternatives au clavier**.

## 8. Droits d'auteur et propriété intellectuelle
- **Code et dépendances** : vérifier les **licences** des bibliothèques (MIT, Apache OK ; GPL/AGPL à examiner). Garder la liste des licences.
- **Aperçu « rendu Discord »** : reproduire la mise en page est licite ; ne pas copier les logos, icônes propriétaires ni la police propriétaire (gg sans) de Discord. Utiliser des polices libres. 🔴 Cas à valider si tu veux un rendu ultra fidèle.
- **Contenu des utilisateurs** : ils restent titulaires de leurs droits. CGU : licence limitée de stockage/traitement pour faire fonctionner le service.
- **Images par URL** : nous ne les hébergeons pas, donc risque réduit. Si **envoi de fichiers** ajouté plus tard : stockage = responsabilité accrue (droit d'auteur, contenus illicites, CSAM) → exigerait modération et conditions renforcées. 🔴 **Je recommande de s'en tenir aux liens** pour la V1.
- **Emojis, avatars** : l'utilisateur est responsable de ce qu'il utilise ; le rappeler.
- **Données privées de webhooks** : ne jamais les journaliser en clair.

## 9. Fiscalité et vente
- **Aucune vente** dans le périmètre actuel → pas de CGV, pas de TVA, pas de médiateur de la consommation.
- **Si tu ajoutes dons, abonnement premium, publicité** : 
  - Revenus à **déclarer** (BNC/BIC selon le cas) ; au-delà de seuils ou de façon habituelle, **statut de micro-entrepreneur**. 🔴 Expert-comptable.
  - **CGV**, droit de rétractation (14 jours), mentions de prix TTC, médiateur de la consommation, facturation, **TVA** (franchise en base possible sous seuil).
  - Publicité → **consentement cookies** obligatoire (voir §4).
- Un simple **bouton de don** (type Ko-fi, Liberapay) est un cas intermédiaire à déclarer ; le prestataire gère le paiement.

## 10. Sécurité et obligations connexes
- **HTTPS** (certificat Let's Encrypt géré par cPanel).
- **Protection contre l'abus** : limites de débit, pour ne pas servir de **relais de spam** vers Discord (risque de bannissement de webhooks et de responsabilité).
- **Protection du SSRF** : si le serveur appelle l'URL de webhook, n'accepter que les domaines `discord.com` / `discordapp.com` (aspect technique, lié à la sécurité du service).
- **En-têtes de sécurité** (CSP, etc.) et protection contre XSS dans l'aperçu (le contenu utilisateur est rendu dans l'aperçu).
- Pas d'obligation de certification, mais l'obligation de **sécurité du RGPD** s'applique.

## 11. Autres règlements européens (vérification rapide)
- **Directive NIS2** : ne concerne pas un petit service de ce type.
- **AI Act** : pas d'IA prévue → non concerné.
- **Règlement « P2B » / plateformes** : non concerné.
- **Médiation / litiges** : seulement si vente aux consommateurs.
- **Langue** : interface et documents légaux en **français** (loi Toubon) — déjà prévu.

## 12. Checklist avant la mise en ligne
| # | Élément | Obligatoire ? |
|---|---|---|
| 1 | Mentions légales (éditeur, hébergeur, contact) | ✅ Oui |
| 2 | Politique de confidentialité (RGPD) | ✅ Oui (comptes) |
| 3 | Bouton de suppression de compte + procédure de contact | ✅ Oui |
| 4 | Registre des traitements (interne) | ✅ Oui |
| 5 | Webhooks chiffrés, mots de passe hachés, HTTPS | ✅ Oui (sécurité) |
| 6 | Information cookies (sans bandeau si aucun traceur tiers) | ✅ Information |
| 7 | CGU + « non affilié à Discord » | Recommandé fortement |
| 8 | Point de contact / signalement (DSA) | ✅ Oui, léger |
| 9 | Limites d'âge mentionnées | Recommandé |
| 10 | Accessibilité WCAG 2.1 AA | Recommandé (non obligatoire) |
| 11 | Licences des dépendances inventoriées | Recommandé |
| 12 | Avis professionnel sur les points 🔴 | Selon l'ambition du projet |

## 13. Ce qui demande un professionnel (🔴 résumé)
1. **Statut de l'éditeur** (particulier ou micro-entreprise) et ses conséquences sur les mentions légales.
2. **Si l'envoi passe par notre serveur** : rôle exact (sous-traitant ou responsable) et transfert vers Discord.
3. **Reproduction fidèle de l'apparence de Discord** (marque, polices, icônes).
4. **Partage public ou envoi de fichiers** si ces fonctions apparaissent un jour.
5. **Toute monétisation** (dons, premium, publicité).
6. **Public jeune** (moins de 15 ans).

## 14. Décisions à prendre (proposition)
- **Zéro traceur tiers** pour éviter le bandeau cookies. ✔ Recommandé.
- **Adresse de contact dédiée** pour droits RGPD et signalements (puisqu'il n'y a pas d'e-mail utilisateur).
- **Rétention** : comptes inactifs supprimés après 24 mois, journaux techniques 90 jours.
- **Pas de fichiers envoyés en V1** (liens d'images seulement).
- **Âge minimum 15 ans** dans les CGU.
- Garder un **brouillon de documents légaux** (mentions, confidentialité, CGU) que l'agence peut rédiger, à faire **relire par un professionnel** avant le lancement public.
