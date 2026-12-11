import { beforeEach, describe, expect, it } from 'vitest'
import { LIMITES } from '../../src/discord/limits.js'
import {
  adresseHttps, caracteresEmbed, construireEmbed, construireEmbeds, copierEmbed, dateAffichee, dateVersIso, deplacer,
  embedEstVide, embedVide, embedsAEnvoyer, embedsEnregistrables, nettoyerEmbeds, problemesEmbed, rangeesChamps,
  raisonEmbeds, saisieVide, totalCaracteres, champVide,
} from '../../src/discord/embeds.js'
import { construireCorps } from '../../src/discord/transport.js'
import { raisonIndisponible } from '../../src/discord/webhook.js'
import {
  ajouterChamp, ajouterEmbed, deplacerChamp, deplacerEmbed, dupliquerChamp, dupliquerEmbed, supprimerChamp, supprimerEmbed,
} from '../../src/state/embeds.js'
import { donneesBrouillon, estVide, message, reinitialiser, appliquer } from '../../src/state/message.js'
import { compteurs } from '../../src/state/compteurs.js'

const avec = (o = {}) => {
  const e = embedVide()
  const { auteur, pied, ...reste } = o
  Object.assign(e, reste)
  Object.assign(e.auteur, auteur)
  Object.assign(e.pied, pied)
  return e
}
const champ = (nom, valeur, enLigne = false) => ({ ...champVide(), nom, valeur, enLigne })

beforeEach(() => reinitialiser())

describe('limites des embeds : seule source limits.js', () => {
  it('les valeurs de Discord', () => {
    expect(LIMITES).toMatchObject({
      embeds: 10, embedsTotal: 6000, embedTitre: 256, embedDescription: 4096, embedChamps: 25,
      champNom: 256, champValeur: 1024, embedPied: 2048, embedAuteur: 256, embedUrl: 2048,
    })
  })
})

describe('embed vide ou non', () => {
  it('un embed neuf est vide ; couleur et date seules ne suffisent pas', () => {
    expect(embedEstVide(embedVide())).toBe(true)
    expect(embedEstVide(avec({ couleur: '#c2561a', date: '2026-12-18T20:00' }))).toBe(true)
    expect(saisieVide(avec({ couleur: '#c2561a' }))).toBe(false)
  })
  it('titre, description, auteur, pied, image, miniature ou champ le rendent utile', () => {
    for (const o of [
      { titre: 'a' }, { description: 'a' }, { auteur: { nom: 'a' } }, { pied: { texte: 'a' } },
      { image: 'https://a.fr/i.png' }, { miniature: 'https://a.fr/i.png' }, { champs: [champ('a', '')] },
    ]) expect(embedEstVide(avec(o)), JSON.stringify(o)).toBe(false)
    expect(embedEstVide(avec({ titre: '   ' }))).toBe(true)
  })
  it('les embeds vides ne partent pas', () => {
    expect(embedsAEnvoyer([embedVide(), avec({ titre: 'x' })])).toHaveLength(1)
  })
})

describe('payload Discord', () => {
  it('embed complet : tous les champs de l’API', () => {
    const e = avec({
      titre: ' Soirée ', url: 'https://exemple.fr/soiree', description: 'Au programme', couleur: '#c2561a',
      auteur: { nom: 'Club', url: 'https://exemple.fr', icone: 'https://exemple.fr/a.png' },
      champs: [champ('Date', 'Vendredi', true), champ('Lieu', 'Salon', true), champ('Inscription', 'Ici')],
      image: 'https://exemple.fr/i.png', miniature: 'https://exemple.fr/m.png',
      pied: { texte: 'Pied', icone: 'https://exemple.fr/p.png' }, date: '2026-12-18T20:00',
    })
    expect(construireEmbed(e)).toEqual({
      title: 'Soirée', url: 'https://exemple.fr/soiree', description: 'Au programme', color: 0xc2561a,
      timestamp: new Date('2026-12-18T20:00').toISOString(),
      author: { name: 'Club', url: 'https://exemple.fr', icon_url: 'https://exemple.fr/a.png' },
      fields: [
        { name: 'Date', value: 'Vendredi', inline: true },
        { name: 'Lieu', value: 'Salon', inline: true },
        { name: 'Inscription', value: 'Ici', inline: false },
      ],
      image: { url: 'https://exemple.fr/i.png' }, thumbnail: { url: 'https://exemple.fr/m.png' },
      footer: { text: 'Pied', icon_url: 'https://exemple.fr/p.png' },
    })
  })
  it('champs vides omis ; sans titre pas d’url ; sans nom d’auteur pas d’auteur ; sans texte pas d’icône de pied', () => {
    const o = construireEmbed(avec({
      description: 'd', url: 'https://exemple.fr', auteur: { url: 'https://a.fr', icone: 'https://a.fr/i.png' },
      champs: [champ('', ''), champ('n', 'v')], pied: { icone: 'https://a.fr/i.png' },
    }))
    expect(o).toEqual({ description: 'd', fields: [{ name: 'n', value: 'v', inline: false }] })
  })
  it('une adresse d’image en http, data: ou javascript: n’est jamais envoyée', () => {
    const o = construireEmbed(avec({ titre: 't', image: 'http://a.fr/i.png', miniature: 'javascript:alert(1)', pied: { texte: 'p', icone: 'data:image/png;base64,AAAA' } }))
    expect(o).toEqual({ title: 't', footer: { text: 'p' } })
    expect(adresseHttps('https://a.fr/x.png')).toBe(true)
    for (const u of ['http://a.fr/x.png', 'ftp://a.fr', 'javascript:alert(1)', '//a.fr/x', 'https://a.fr/x y', '']) expect(adresseHttps(u), u).toBe(false)
  })
  it('construireCorps : embeds + allowed_mentions {parse: []} ; sans embed non vide, pas de clé embeds', () => {
    const corps = construireCorps({ content: 'Salut', embeds: [avec({ titre: 'T' }), embedVide()] })
    expect(corps).toEqual({ content: 'Salut', embeds: [{ title: 'T' }], allowed_mentions: { parse: [] } })
    expect('embeds' in construireCorps({ content: 'a', embeds: [embedVide()] })).toBe(false)
    expect(construireEmbeds([embedVide()])).toEqual([])
  })
  it('un message avec embeds seulement part avec content vide', () => {
    expect(construireCorps({ embeds: [avec({ description: 'd' })] })).toEqual({
      content: '', embeds: [{ description: 'd' }], allowed_mentions: { parse: [] },
    })
  })
})

describe('dates', () => {
  it('date locale → ISO UTC ; invalide → null', () => {
    expect(dateVersIso('2026-12-18T20:00')).toBe(new Date('2026-12-18T20:00').toISOString())
    expect(dateVersIso('')).toBeNull()
    expect(dateVersIso('demain')).toBeNull()
    expect(dateVersIso('2026-13-45T99:00')).toBeNull()
  })
  it('affichage français', () => {
    expect(dateAffichee('2026-12-18T20:00').replace(/[  ]/g, ' ')).toMatch(/^18\/12\/2026[ ,]+20:00$/)
    expect(dateAffichee('')).toBe('')
  })
})

describe('compteurs et limites par embed', () => {
  it('compte en points de code (émoji = 1) : titre, description, champs, pied, auteur', () => {
    const e = avec({ titre: 'ab😀', description: 'cde', auteur: { nom: 'f' }, pied: { texte: 'gh' }, champs: [champ('i', 'jk')] })
    expect(caracteresEmbed(e)).toBe(3 + 3 + 1 + 2 + 1 + 2)
  })
  it('total : seuls les embeds qui partent comptent', () => {
    expect(totalCaracteres([avec({ titre: 'abc' }), embedVide(), avec({ description: 'de' })])).toBe(5)
  })
  it('chaque limite est signalée en français avec l’écart', () => {
    const trop = (o) => problemesEmbed(avec(o)).map((p) => p.texte)
    expect(trop({ titre: 'a'.repeat(257) })).toEqual(['Le titre dépasse de 1 caractère : Discord n’en accepte que 256.'])
    expect(trop({ titre: 'a'.repeat(256) })).toEqual([])
    expect(trop({ description: 'a'.repeat(4098) })[0]).toMatch(/^La description dépasse de 2 caractères.*4.096\.$/)
    expect(trop({ auteur: { nom: 'a'.repeat(257) } })[0]).toMatch(/nom de l’auteur dépasse de 1 caractère/)
    expect(trop({ pied: { texte: 'a'.repeat(2049) } })[0]).toMatch(/texte du pied dépasse de 1 caractère/)
    expect(trop({ champs: [champ('a'.repeat(257), 'v')] })[0]).toMatch(/nom du champ 1 dépasse de 1 caractère/)
    expect(trop({ champs: [champ('n', 'a'.repeat(1025))] })[0]).toMatch(/valeur du champ 1 dépasse de 1 caractère/)
    expect(trop({ champs: Array.from({ length: 26 }, (_, i) => champ('n' + i, 'v')) })[0]).toMatch(/trop de champs : 25/)
  })
  it('un champ à moitié rempli est refusé ; un champ entièrement vide est ignoré', () => {
    expect(problemesEmbed(avec({ titre: 't', champs: [champ('n', '')] }))[0]).toMatchObject({ cible: 'champ:1' })
    expect(problemesEmbed(avec({ titre: 't', champs: [champ('', '')] }))).toEqual([])
  })
  it('adresses : liens http(s), images https seulement, date valide', () => {
    const cibles = (o) => problemesEmbed(avec(o)).map((p) => p.cible)
    expect(cibles({ titre: 't', url: 'exemple.fr' })).toEqual(['url'])
    expect(cibles({ titre: 't', url: 'http://exemple.fr' })).toEqual([])
    expect(cibles({ image: 'http://a.fr/i.png', miniature: 'a.fr/m.png' })).toEqual(['image', 'miniature'])
    expect(cibles({ auteur: { nom: 'a', url: 'x', icone: 'http://a.fr/i.png' } })).toEqual(['auteurUrl', 'auteurIcone'])
    expect(cibles({ pied: { texte: 'p', icone: 'http://a.fr/i.png' } })).toEqual(['piedIcone'])
    expect(cibles({ titre: 't', date: 'nimporte' })).toEqual(['date'])
    expect(cibles({ titre: 't', url: 'https://a.fr/' + 'x'.repeat(2048) })).toEqual(['url'])
  })
  it('6 000 caractères au total : le dépassement est expliqué', () => {
    const six = [avec({ description: 'a'.repeat(4000) }), avec({ description: 'b'.repeat(2000) })]
    expect(raisonEmbeds(six)).toBeNull()
    six.push(avec({ titre: 'c' }))
    expect(raisonEmbeds(six)).toMatch(/^✖ Les embeds dépassent de 1 caractère au total : Discord n’en accepte que 6.000/)
  })
  it('11 embeds : refusé', () => {
    expect(raisonEmbeds(Array.from({ length: 11 }, () => avec({ titre: 't' })))).toMatch(/trop d’embeds : 10/)
  })
})

describe('bouton d’envoi : au moins un contenu', () => {
  const base = { webhookUrl: 'https://discord.com/api/webhooks/123456789012345678/abcdef', statut: 'ok', content: '', username: '', avatar_url: '' }
  it('ni texte ni embed non vide : bloqué, avec explication', () => {
    expect(raisonIndisponible({ ...base, embeds: [] })).toBe('Écrivez un texte ou ajoutez un embed : Discord refuse un message vide.')
    expect(raisonIndisponible({ ...base, embeds: [embedVide()] })).toMatch(/^Le message est vide : écrivez un texte ou remplissez un embed/)
  })
  it('un embed non vide suffit, sans texte', () => {
    expect(raisonIndisponible({ ...base, embeds: [avec({ titre: 'T' })] })).toBeNull()
  })
  it('dépassement dans un embed : message avec le numéro de l’embed', () => {
    const r = raisonIndisponible({ ...base, embeds: [avec({ titre: 'T' }), avec({ titre: 'a'.repeat(300) })] })
    expect(r).toMatch(/^Embed 2 : Le titre dépasse de 44 caractères/)
  })
  it('le texte trop long reste signalé en premier', () => {
    expect(raisonIndisponible({ ...base, content: 'a'.repeat(2001), embeds: [avec({ titre: 'T' })] })).toMatch(/^✖ Le texte dépasse/)
  })
})

describe('rangées de champs (3 en ligne au plus)', () => {
  const noms = (r) => r.map((x) => x.map((c) => c.nom))
  it('quatre champs en ligne : 3 puis 1', () => {
    expect(noms(rangeesChamps([champ('a', '1', true), champ('b', '1', true), champ('c', '1', true), champ('d', '1', true)]))).toEqual([['a', 'b', 'c'], ['d']])
  })
  it('un champ pas en ligne coupe la rangée ; champ incomplet ignoré', () => {
    expect(noms(rangeesChamps([champ('a', '1', true), champ('b', '1'), champ('c', '1', true), champ('x', '', true), champ('d', '1', true)]))).toEqual([['a'], ['b'], ['c', 'd']])
  })
})

describe('liste : ajouter, dupliquer, supprimer, déplacer', () => {
  it('jusqu’à 10 embeds', () => {
    for (let i = 0; i < 10; i++) expect(ajouterEmbed()).toMatch(/ajouté/)
    expect(ajouterEmbed()).toBe('')
    expect(message.embeds).toHaveLength(10)
    expect(dupliquerEmbed(0)).toBe('')
  })
  it('dupliquer copie le contenu avec de nouvelles clés, juste après', () => {
    ajouterEmbed()
    Object.assign(message.embeds[0], { titre: 'A' })
    message.embeds[0].champs.push(champ('n', 'v'))
    dupliquerEmbed(0)
    expect(message.embeds.map((e) => e.titre)).toEqual(['A', 'A'])
    expect(message.embeds[1].cle).not.toBe(message.embeds[0].cle)
    expect(message.embeds[1].champs[0].cle).not.toBe(message.embeds[0].champs[0].cle)
    message.embeds[1].titre = 'B'
    expect(message.embeds[0].titre).toBe('A') // copie indépendante
    message.embeds[1].champs[0].nom = 'z'
    expect(message.embeds[0].champs[0].nom).toBe('n')
    expect(copierEmbed(message.embeds[0]).titre).toBe('A')
  })
  it('déplacer : bornes respectées, ordre conservé', () => {
    for (const t of ['A', 'B', 'C']) { ajouterEmbed(); message.embeds.at(-1).titre = t }
    expect(deplacerEmbed(0, -1)).toBe('')
    expect(deplacerEmbed(2, 1)).toBe('')
    expect(deplacerEmbed(2, -1)).toMatch(/position 2 sur 3/)
    expect(message.embeds.map((e) => e.titre)).toEqual(['A', 'C', 'B'])
    expect(deplacerEmbed(0, 1)).toMatch(/position 2/)
    expect(message.embeds.map((e) => e.titre)).toEqual(['C', 'A', 'B'])
    expect(deplacer([1], 0, 1)).toBe(-1)
  })
  it('supprimer', () => {
    ajouterEmbed(); ajouterEmbed()
    message.embeds[1].titre = 'garde'
    expect(supprimerEmbed(0)).toMatch(/supprimé/)
    expect(message.embeds.map((e) => e.titre)).toEqual(['garde'])
    expect(supprimerEmbed(5)).toBe('')
  })
  it('champs : jusqu’à 25, dupliquer, déplacer, supprimer', () => {
    const e = embedVide()
    for (let i = 0; i < 25; i++) expect(ajouterChamp(e)).toMatch(/ajouté/)
    expect(ajouterChamp(e)).toBe('')
    expect(dupliquerChamp(e, 0)).toBe('')
    e.champs.splice(2)
    e.champs.forEach((c, i) => (c.nom = 'c' + i))
    dupliquerChamp(e, 0)
    expect(e.champs.map((c) => c.nom)).toEqual(['c0', 'c0', 'c1'])
    expect(new Set(e.champs.map((c) => c.cle)).size).toBe(3)
    deplacerChamp(e, 2, -1)
    expect(e.champs.map((c) => c.nom)).toEqual(['c0', 'c1', 'c0'])
    expect(deplacerChamp(e, 0, -1)).toBe('')
    supprimerChamp(e, 1)
    expect(e.champs.map((c) => c.nom)).toEqual(['c0', 'c0'])
  })
})

describe('brouillon : embeds enregistrés, jamais le lien', () => {
  it('donneesBrouillon : embeds sans cle ni ouvert, sans webhookUrl', () => {
    message.webhookUrl = 'https://discord.com/api/webhooks/123456789012345678/SECRET'
    ajouterEmbed()
    Object.assign(message.embeds[0], { titre: 'T', couleur: '#c2561a' })
    message.embeds[0].champs.push(champ('n', 'v', true))
    const d = donneesBrouillon()
    expect(Object.keys(d)).toEqual(['content', 'username', 'avatar_url', 'embeds'])
    expect(JSON.stringify(d)).not.toMatch(/SECRET|webhook|"cle"|"ouvert"/)
    expect(d.embeds[0]).toMatchObject({ titre: 'T', couleur: '#c2561a', champs: [{ nom: 'n', valeur: 'v', enLigne: true }] })
  })
  it('aller-retour : le brouillon relu redonne les mêmes embeds', () => {
    ajouterEmbed()
    Object.assign(message.embeds[0], { titre: 'T', image: 'https://a.fr/i.png', date: '2026-12-18T20:00' })
    const d = JSON.parse(JSON.stringify(donneesBrouillon()))
    reinitialiser()
    appliquer(d)
    expect(embedsEnregistrables(message.embeds)).toEqual(d.embeds)
    expect(message.embeds[0].cle).toBeTruthy()
  })
  it('données illisibles : nettoyées sans erreur, 10 embeds et 25 champs au plus, couleur validée', () => {
    expect(nettoyerEmbeds('x')).toEqual([])
    expect(nettoyerEmbeds([null, 5, { titre: 12, couleur: 'rouge', champs: 'x', auteur: 3 }]).map((e) => [e.titre, e.couleur, e.champs.length, e.auteur.nom])).toEqual([['', '', 0, ''], ['', '', 0, ''], ['', '', 0, '']])
    expect(nettoyerEmbeds(Array.from({ length: 30 }, () => ({}))).length).toBe(10)
    expect(nettoyerEmbeds([{ champs: Array.from({ length: 40 }, () => ({})) }])[0].champs.length).toBe(25)
    expect(nettoyerEmbeds([{ couleur: '#C2561A' }])[0].couleur).toBe('#c2561a')
  })
  it('un ancien brouillon sans embeds se charge ; estVide tient compte des embeds', () => {
    appliquer({ content: 'a', username: '', avatar_url: '' })
    expect(message.embeds).toEqual([])
    reinitialiser()
    ajouterEmbed()
    expect(estVide()).toBe(true) // embed neuf : rien à perdre
    message.embeds[0].titre = 'x'
    expect(estVide()).toBe(false)
  })
})

describe('compteurs', () => {
  it('Embeds (nombre) et Embeds, caractères (total) en direct', () => {
    ajouterEmbed(); ajouterEmbed()
    message.embeds[0].description = 'a'.repeat(10)
    const c = Object.fromEntries(compteurs.value.map((x) => [x.id, x]))
    expect(c.embeds).toMatchObject({ valeur: 2, max: 10 })
    expect(c['embeds-total']).toMatchObject({ valeur: 10, max: 6000 })
  })
})
