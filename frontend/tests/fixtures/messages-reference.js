/*
 * Les 10 messages de référence de l'aperçu (cahier des charges §3 « Aperçu en direct », §6 critère 3 :
 * « L'aperçu correspond au rendu Discord, en sombre et en clair, sur un jeu de 10 messages de test de référence »).
 *
 * Chaque élément : { id, titre, but, corps }
 *   id     identifiant stable (kebab-case), à utiliser dans les noms de tests et de captures ;
 *   titre  nom court, en français ;
 *   but    ce que le message vérifie (voir docs/apercu-fidelite.md §11 pour ce qu'on doit voir) ;
 *   corps  le JSON EXACT qu'on enverrait au webhook : { content, embeds, allowed_mentions }.
 *          allowed_mentions { parse: [] } : c'est la protection des notifications du site (cochée par défaut),
 *          pour qu'aucune mention écrite ci-dessous ne notifie personne.
 *
 * Ce dossier (frontend/tests/) n'est pas livré chez l'hébergeur.
 *
 * Données : aucune donnée personnelle, aucun vrai webhook, aucun secret. Les adresses sont celles de domaines
 * réservés à la documentation (example.com, example.org) ; les images viennent de placehold.co (image grise
 * générée, sans personne) en https. Les identifiants de membre, de rôle et de salon sont inventés (suite de chiffres).
 * Les tests unitaires n'ouvrent aucune adresse : l'aperçu doit seulement les placer dans <img src>.
 *
 * Dates (embeds 5, 6 et 10) : l'horodatage est fixe, 2026-12-18T19:00:00.000Z, soit « 20:00 » à Paris en hiver.
 * Pour obtenir un rendu reproductible, fixer le fuseau et « maintenant » (voir CONTEXTE_REFERENCE) :
 *   - maintenant = 18 décembre 2026, 12:00 UTC  → « Aujourd'hui à 20:00 »
 *   - maintenant = 19 décembre 2026, 12:00 UTC  → « Hier à 20:00 »
 *   - maintenant = 25 décembre 2026, 12:00 UTC  → « 18/12/2026 20:00 »
 */

/** Contexte à fixer pour comparer le rendu de la date du pied d'embed (voir ci-dessus). */
export const CONTEXTE_REFERENCE = Object.freeze({
  fuseau: 'Europe/Paris',
  maintenant: Object.freeze({
    aujourdhui: '2026-12-18T12:00:00.000Z',
    hier: '2026-12-19T12:00:00.000Z',
    autreJour: '2026-12-25T12:00:00.000Z',
  }),
  horodatage: '2026-12-18T19:00:00.000Z',
})

const PROTEGE = Object.freeze({ parse: [] })

// Couleurs des sept pastilles de l'éditeur (charte §2.3), en entier comme l'attend Discord (0xRRGGBB).
const ORANGE = 12736026 // #C2561A
const BLEU = 2450360 // #2563B8
const VERT = 1802059 // #1B7F4B
const ROUGE = 12597547 // #C0392B
const JAUNE = 12024095 // #B7791F
const VIOLET = 8011716 // #7A3FC4
const GRIS = 5922928 // #5A6070

const HORODATAGE = CONTEXTE_REFERENCE.horodatage
const image = (largeur, hauteur) => `https://placehold.co/${largeur}x${hauteur}.png`
const lignes = (...l) => l.join('\n')

// ───────────────────────── 1. Texte seul mis en forme ─────────────────────────
const texteMisEnForme = {
  id: 'texte-mis-en-forme',
  titre: 'Texte seul mis en forme',
  but:
    'Gras, italique, souligné, barré et leurs mélanges ; titres de niveau 1, 2 et 3 ; petit texte ; caractère échappé ; ' +
    'retours à la ligne. Aucun embed : on vérifie le texte du message et lui seul.',
  corps: {
    content: lignes(
      '# Grand titre du message',
      '## Un sous-titre',
      '### Un petit titre',
      'Du texte en **gras**, en *italique*, en __souligné__ et ~~barré~~.',
      'Les mélanges : ***gras et italique***, __**souligné et gras**__, ~~*barré et italique*~~, __*souligné et italique*__.',
      'Une étoile échappée : \\*ceci n’est pas en italique\\*, et un tiret_bas_au_milieu_d’un_mot.',
      '-# Petit texte : une précision discrète, plus petite et plus pâle.',
      '',
      'Après une ligne vide, un nouveau paragraphe.',
      'Et une ligne juste en dessous, sans ligne vide.',
    ),
    allowed_mentions: PROTEGE,
  },
}

// ───────────────────────── 2. Listes et citation ─────────────────────────
const listesEtCitation = {
  id: 'listes-et-citation',
  titre: 'Listes et citation',
  but:
    'Liste à puces (tiret et étoile), sous-liste indentée, liste numérotée, citation d’une ligne puis citation sur ' +
    'plusieurs lignes (>>> : jusqu’à la fin du message, donc en dernier).',
  corps: {
    content: lignes(
      'Le programme de la soirée :',
      '- Accueil à 20 h',
      '- Jeux',
      '  - Mario Kart',
      '  - Jeux de société',
      '- Quiz de fin de soirée',
      '',
      'Pour venir :',
      '1. Arriver',
      '2. Choisir un jeu',
      '3. S’amuser',
      '',
      'Et une liste avec des étoiles :',
      '* Premier point',
      '* Second point en **gras**',
      '',
      '> Une citation sur une seule ligne.',
      'Le texte reprend normalement ici.',
      '>>> Une citation sur plusieurs lignes,',
      'qui continue jusqu’à la fin du message,',
      'avec du **gras** et de l’*italique* dedans.',
    ),
    allowed_mentions: PROTEGE,
  },
}

// ───────────────────────── 3. Code et spoiler ─────────────────────────
const codeEtSpoiler = {
  id: 'code-et-spoiler',
  titre: 'Code et spoiler',
  but:
    'Code en ligne (dont un avec un accent grave dedans), bloc de code sans langage, avec json et avec js (le contenu ' +
    'n’est jamais interprété : les ** restent des **) ; spoiler simple, avec mise en forme dedans, et au milieu d’une phrase.',
  corps: {
    content: lignes(
      'Tapez `npm install` puis `npm test`. Avec un accent grave dedans : `` a`b ``.',
      'Un bloc sans langage :',
      '```',
      'première ligne',
      '  deuxième ligne, indentée',
      '**pas de gras ici**',
      '```',
      'Un bloc json :',
      '```json',
      '{ "salon": "Jeux", "heure": "20:00", "places": 24 }',
      '```',
      'Un bloc js :',
      '```js',
      'const salut = (nom) => `Bonjour ${nom}`',
      'console.log(salut("la Forge"))',
      '```',
      'Le jeu surprise est ||un secret bien gardé||, et la réponse est ||**en gras, cachée**||.',
      '||Un spoiler sur toute la ligne.||',
    ),
    allowed_mentions: PROTEGE,
  },
}

// ───────────────────────── 4. Lien masqué, mentions écrites et zones de mise en forme ─────────────────────────
const lienMentionsEtZones = {
  id: 'lien-mentions-et-zones',
  titre: 'Lien masqué, mentions écrites et mise en forme par zone',
  but:
    'Lien masqué, lien brut et mentions écrites (membre, rôle, salon, @everyone, @here) dans le texte. Puis un embed qui ' +
    'montre ce que chaque zone reconnaît : description et valeur de champ = mise en forme complète ; titre et nom de ' +
    'champ = mise en forme en ligne seulement (le lien masqué du nom de champ reste écrit tel quel) ; nom d’auteur et ' +
    'pied = texte brut (les astérisques restent visibles).',
  corps: {
    content: lignes(
      'Un [lien masqué vers un site d’exemple](https://example.com/exemple) dans une phrase, et un lien brut : https://example.org/page',
      'Un lien masqué en gras : [**à lire**](https://example.org/lire)',
      'Mentions écrites (elles ne notifient personne) : <@123456789012345678> pour un membre, <@&234567890123456789> pour un rôle, ' +
        '<#345678901234567890> pour un salon, puis @everyone et @here.',
    ),
    embeds: [
      {
        title: 'Titre avec *italique*, __souligné__ et ~~barré~~',
        url: 'https://example.com/titre',
        description: lignes(
          'Description : **gras**, *italique*, [lien masqué](https://example.com/description), `code` et <@123456789012345678>.',
          '# Un titre dans la description',
          '- une liste',
          '- de deux éléments',
          '> une citation',
          '```js',
          'const x = 1',
          '```',
          'Un ||spoiler|| pour finir.',
        ),
        color: VIOLET,
        author: { name: 'Auteur **sans mise en forme** [ni lien](https://example.com/auteur)' },
        fields: [
          {
            name: 'Nom avec **gras** et *italique*',
            value: lignes(
              'Valeur : **gras**, [lien masqué](https://example.com/valeur) et `code`',
              '- une liste',
              '> une citation',
              '||spoiler||',
            ),
          },
          {
            name: 'Nom avec [un lien masqué](https://example.com/nom)',
            value: 'Le lien masqué du nom ci-dessus reste écrit tel quel (à vérifier sur Discord).',
          },
        ],
        footer: { text: 'Pied **brut** [sans lien](https://example.com/pied)' },
      },
    ],
    allowed_mentions: PROTEGE,
  },
}

// ───────────────────────── 5. Embed complet ─────────────────────────
const embedComplet = {
  id: 'embed-complet',
  titre: 'Un embed complet',
  but:
    'Tous les blocs d’un embed, dans l’ordre : auteur (lien et icône), titre à lien, description mise en forme, ' +
    'champs (2 en ligne puis 1 non en ligne), miniature à droite du haut de carte, grande image, pied et date. ' +
    'Barre orange. C’est l’embed de la maquette apercu-mobile.html.',
  corps: {
    content: 'La soirée jeux est confirmée !',
    embeds: [
      {
        title: 'Soirée jeux de décembre',
        url: 'https://example.com/soiree-jeux',
        description: lignes(
          'Au programme : **tournoi de Mario Kart**, jeux de société et quiz.',
          '- Entrée libre',
          '- Boissons offertes',
          '',
          '> Venez en équipe ou en solo.',
          'Plan d’accès : [voir la carte](https://example.com/plan)',
        ),
        color: ORANGE,
        author: {
          name: 'Club Jeux de la Forge',
          url: 'https://example.com/club',
          icon_url: image(64, 64),
        },
        fields: [
          { name: 'Date', value: 'Vendredi 18 déc.', inline: true },
          { name: 'Lieu', value: 'Salon vocal Jeux', inline: true },
          { name: 'Inscription', value: 'Répondez avec ✅ sous ce message' },
        ],
        thumbnail: { url: image(160, 160) },
        image: { url: image(800, 300) },
        footer: { text: 'Club Jeux' },
        timestamp: HORODATAGE,
      },
    ],
    allowed_mentions: PROTEGE,
  },
}

// ───────────────────────── 6. Champs en ligne, avec et sans miniature ─────────────────────────
const champsEnLigne = {
  id: 'champs-en-ligne',
  titre: 'Champs en ligne, avec et sans miniature',
  but:
    'Embed A, sans miniature : une rangée de 3 champs en ligne, un champ non en ligne qui coupe la rangée, une rangée de 2 ' +
    'puis un dernier champ non en ligne. Embed B, avec miniature : les champs en ligne passent à 2 par rangée (règle à ' +
    'vérifier sur Discord), le champ non en ligne coupe encore la rangée.',
  corps: {
    content: 'Deux embeds : A sans miniature (3 par rangée), B avec miniature (2 par rangée).',
    embeds: [
      {
        title: 'A — sans miniature',
        description: 'Rangée de 3, un champ non en ligne, rangée de 2, puis un champ non en ligne.',
        color: BLEU,
        fields: [
          { name: 'Lundi', value: 'Fermé', inline: true },
          { name: 'Mardi', value: '9 h – 18 h', inline: true },
          { name: 'Mercredi', value: '9 h – 18 h', inline: true },
          { name: 'Note au milieu', value: 'Ce champ n’est pas en ligne : il prend toute la largeur et coupe la rangée.' },
          { name: 'Jeudi', value: '9 h – 20 h', inline: true },
          { name: 'Vendredi', value: '9 h – 22 h', inline: true },
          { name: 'Pour finir', value: 'Un dernier champ non en ligne.' },
        ],
      },
      {
        title: 'B — avec miniature',
        description: 'La miniature est à droite du haut de carte ; les champs en ligne se rangent par 2.',
        color: VERT,
        thumbnail: { url: image(160, 160) },
        fields: [
          { name: 'Points', value: '1 250', inline: true },
          { name: 'Rang', value: '3e', inline: true },
          { name: 'Série', value: '7 jours', inline: true },
          { name: 'Détail', value: 'Champ non en ligne, sous la miniature ou à côté selon sa hauteur.' },
          { name: 'Victoires', value: '12', inline: true },
          { name: 'Défaites', value: '4', inline: true },
        ],
      },
    ],
    allowed_mentions: PROTEGE,
  },
}

// ───────────────────────── 7. Embeds empilés ─────────────────────────
const embedsEmpiles = {
  id: 'embeds-empiles',
  titre: 'Trois embeds empilés, dont un sans couleur',
  but:
    'Trois embeds l’un sous l’autre (8 px entre eux) : barre orange, barre bleue, et un embed sans couleur dont la barre ' +
    'est le gris neutre de Discord. Le deuxième a un champ ; le troisième un titre à lien.',
  corps: {
    content: 'Trois embeds empilés :',
    embeds: [
      {
        title: 'Premier embed, orange',
        description: 'Une description courte avec du **gras**.',
        color: ORANGE,
      },
      {
        title: 'Deuxième embed, bleu',
        description: 'Il porte un champ non en ligne.',
        color: BLEU,
        fields: [{ name: 'Champ', value: 'Valeur du champ' }],
      },
      {
        title: 'Troisième embed, sans couleur',
        url: 'https://example.com/sans-couleur',
        description: 'Pas de propriété color : la barre reste neutre, en clair comme en sombre.',
      },
    ],
    allowed_mentions: PROTEGE,
  },
}

// ───────────────────────── 8. Embeds minimaux ─────────────────────────
const embedsMinimaux = {
  id: 'embeds-minimaux',
  titre: 'Embeds minimaux : description seule, auteur seul, titre seul',
  but:
    'Trois embeds presque vides : une description seule (pas de titre, pas de blocs vides au-dessus), un auteur seul avec ' +
    'son icône et son lien (embed sans titre), un titre seul sans lien. Aucun espace en trop, aucun bloc fantôme.',
  corps: {
    embeds: [
      { description: 'Un embed minimal : seulement une description.' },
      {
        color: ROUGE,
        author: { name: 'Bot de la Forge', url: 'https://example.com/bot', icon_url: image(64, 64) },
      },
      { title: 'Un titre seul, sans lien', color: GRIS },
    ],
    allowed_mentions: PROTEGE,
  },
}

// ───────────────────────── 9. Textes longs et émojis ─────────────────────────
const MOT_LONG = 'anticonstitutionnellement'.repeat(4)
const ADRESSE_LONGUE = 'https://example.com/' + 'un-chemin-tres-long/'.repeat(8) + 'fin'

const textesLongsEtEmojis = {
  id: 'textes-longs-et-emojis',
  titre: 'Textes longs et émojis',
  but:
    'Retours à la ligne (simple et ligne vide), longue ligne qui doit passer à la ligne, mot de 100 caractères sans ' +
    'espace et adresse de 183 caractères qui doivent être coupés sans déborder de la carte ni de l’écran (320 px), ' +
    'émojis simples, composés (famille, cuisinier·ère), drapeau et à variation, dans le texte, le titre, un champ en ' +
    'ligne étroit et le pied.',
  corps: {
    content: lignes(
      '🎲 Soirée jeux 🔥 ce vendredi ! ✅ 🇫🇷 ❤️ 👨‍👩‍👧‍👦 🧑‍🍳 👍🏽',
      'Une longue ligne sans retour forcé : Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor ' +
        'incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris ' +
        'nisi ut aliquip ex ea commodo consequat.',
      '',
      'Après une ligne vide.',
      'Mot très long : ' + MOT_LONG,
      'Adresse très longue : ' + ADRESSE_LONGUE,
    ),
    embeds: [
      {
        title: '🛠️ Un titre assez long pour passer à la ligne dans la carte, avec un mot interminable : ' + MOT_LONG,
        description: lignes(
          'Une description sur plusieurs lignes avec des émojis 🎉✨🚀.',
          'Deuxième ligne.',
          '',
          'Un mot de 100 caractères : ' + MOT_LONG,
          'Une adresse de 183 caractères : ' + ADRESSE_LONGUE,
          'Et une longue phrase : Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor ' +
            'incididunt ut labore et dolore magna aliqua, ut enim ad minim veniam, quis nostrud exercitation.',
        ),
        color: JAUNE,
        author: { name: '🧑‍🍳 Atelier cuisine ' + 'très '.repeat(10) + 'long' },
        fields: [
          { name: '📅 Date', value: 'Vendredi', inline: true },
          { name: '📍 Lieu', value: MOT_LONG, inline: true },
          { name: '👥 Places', value: '24', inline: true },
        ],
        footer: { text: 'Un pied de page long, avec un émoji 🌟 et ' + 'beaucoup '.repeat(12) + 'de texte' },
      },
    ],
    allowed_mentions: PROTEGE,
  },
}

// ───────────────────────── 10. Dix embeds (la limite) ─────────────────────────
const COULEURS = [ORANGE, ROUGE, JAUNE, VERT, BLEU, VIOLET, GRIS]
const dixEmbeds = Array.from({ length: 10 }, (_, i) => {
  const n = i + 1
  const embed = {
    title: `Embed ${n} sur 10`,
    description: `Contenu court de l’embed ${n}.`,
    color: COULEURS[i % COULEURS.length],
  }
  if (n === 1) embed.author = { name: 'Le premier' }
  if (n === 4) embed.fields = [{ name: 'Champ', value: 'Valeur', inline: true }, { name: 'Autre', value: 'Valeur', inline: true }]
  if (n === 8) delete embed.color // un embed sans couleur au milieu de la pile
  if (n === 10) {
    embed.footer = { text: 'Le dernier' }
    embed.timestamp = HORODATAGE
  }
  return embed
})

const dixMessages = {
  id: 'dix-embeds',
  titre: 'Dix embeds (la limite)',
  but:
    'Dix embeds empilés, le maximum de Discord : l’aperçu les affiche tous, dans l’ordre, sans défilement horizontal, ' +
    'avec 8 px entre eux. Couleurs de la palette qui se répètent, un embed sans couleur (le 8e), un auteur (1er), ' +
    'deux champs (4e), un pied et une date (10e). Le total reste sous 6 000 caractères.',
  corps: {
    content: 'Dix embeds dans un seul message.',
    embeds: dixEmbeds,
    allowed_mentions: PROTEGE,
  },
}

/** Les 10 messages de référence, dans l'ordre de docs/apercu-fidelite.md §11. */
export const MESSAGES_REFERENCE = [
  texteMisEnForme,
  listesEtCitation,
  codeEtSpoiler,
  lienMentionsEtZones,
  embedComplet,
  champsEnLigne,
  embedsEmpiles,
  embedsMinimaux,
  textesLongsEtEmojis,
  dixMessages,
]

export default MESSAGES_REFERENCE
