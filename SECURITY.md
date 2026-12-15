# Politique de sécurité

## Versions prises en charge

Seule la dernière version publiée (actuellement **1.0.x**) reçoit des correctifs de sécurité.

## Signaler une faille

**N'ouvrez pas de ticket public** pour une faille de sécurité.

Utilisez le signalement privé de GitHub : onglet **Security** du dépôt, puis **Report a vulnerability** (« Signaler une vulnérabilité »). Seuls les responsables du dépôt voient le rapport.

Indiquez :

- la version (visible en pied de page du site, ou fichier `VERSION`) ;
- les étapes pour reproduire, et l'effet constaté ;
- si possible, une idée de correction.

Vous recevrez une réponse dans un délai raisonnable ; il s'agit d'un projet maintenu par un particulier, sans engagement de délai.

## Ne publiez jamais de lien de webhook

Un lien de webhook Discord (`https://discord.com/api/webhooks/<identifiant>/<jeton>`) donne à qui le possède le droit d'écrire dans le salon. **Le jeton, c'est tout ce qui suit l'identifiant.**

- Dans un signalement, un ticket, une capture d'écran ou un journal, **remplacez-le par un faux** (`https://discord.com/api/webhooks/123456789012345678/JETON`) ou masquez-le.
- Si un vrai lien a été exposé, **supprimez ce webhook dans Discord** (Paramètres du salon → Intégrations → Webhooks) et créez-en un nouveau : le faire disparaître d'un message ne suffit pas.
- Le dépôt ne contient que des liens fictifs dans ses tests. Si vous y trouvez un lien qui semble réel, signalez-le en privé comme ci-dessus.

## Ce que le projet protège

Liens de webhook chiffrés côté serveur, sessions durcies, protection contre la falsification de requêtes, en-têtes de sécurité, installeur verrouillé. Le détail et la revue de sécurité sont dans [`docs/securite.md`](docs/securite.md).
