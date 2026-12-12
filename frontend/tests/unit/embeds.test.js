import { describe, expect, it } from 'vitest'
import { LIMITES } from '../../src/discord/limits.js'
import {
  COULEURS, COULEUR_DEFAUT, adresseHttps, ajouterChamp, ajouterEmbed, annulerSuppressionChamp, caracteresEmbed,
  corpsVersEtat, creerMemoireAnnulation, dateVersIso, descendreChamp, descendreEmbed, dupliquerChamp, dupliquerEmbed,
  embedEstVide, embedVide, isoVersDate, monterChamp, monterEmbed, problemesEmbed, problemesEmbeds, raisonEmbeds,
  supprimerChamp, supprimerEmbed, totalCaracteres,
} from '../../src/discord/embeds.js'
import { construireCorps } from '../../src/discord/transport.js'
import { raisonIndisponible } from '../../src/discord/webhook.js'
import { compteurs } from '../../src/state/compteurs.js'
import { message, reinitialiser } from '../../src/state/message.js'
import { MESSAGES_REFERENCE } from '../fixtures/messages-reference.js'

const plein = (o = {}) => ({ ...embedVide(), title: 'Titre', ...o })
const cibles = (e) => problemesEmbed(e).map((p) => p.cible)

describe('création', () => {
  it('un nouvel embed est vide, orange, avec un identifiant unique', () => {
    const a = embedVide()
    const b = embedVide()
    expect(a.id).not.toBe(b.id)
    expect(a.color).toBe('#c2561a')
    expect(COULEUR_DEFAUT).toBe(COULEURS[0].hex)
    expect(COULEURS).toHaveLength(7)
    expect(a.fields).toEqual([])
    expect(embedEstVide(a)).toBe(true)
  })
})

describe('actions sur les embeds', () => {
  it('ajoute jusqu’à 10 puis refuse', () => {
    const l = []
    for (let i = 0; i < LIMITES.embeds; i++) expect(ajouterEmbed(l)).not.toBeNull()
    expect(ajouterEmbed(l)).toBeNull()
    expect(l).toHaveLength(LIMITES.embeds)
  })
  it('duplique avec un nouvel identifiant, la copie juste après, sans partager les champs', () => {
    const e = plein()
    ajouterChamp(e)
    const l = [e, plein({ title: 'B' })]
    const copie = dupliquerEmbed(l, 0)
    expect(l).toHaveLength(3)
    expect(l[1]).toBe(copie)
    expect(copie.id).not.toBe(e.id)
    expect(copie.fields[0].id).not.toBe(e.fields[0].id)
    copie.fields[0].name = 'x'
    copie.author.name = 'y'
    expect(e.fields[0].name).toBe('')
    expect(e.author.name).toBe('')
    expect(l[2].title).toBe('B')
  })
  it('refuse de dupliquer à 10 embeds ou un indice inconnu', () => {
    const l = Array.from({ length: LIMITES.embeds }, () => plein())
    expect(dupliquerEmbed(l, 0)).toBeNull()
    expect(dupliquerEmbed([plein()], 5)).toBeNull()
  })
  it('supprime', () => {
    const l = [plein({ title: 'A' }), plein({ title: 'B' })]
    expect(supprimerEmbed(l, 0)).toBe(true)
    expect(l.map((e) => e.title)).toEqual(['B'])
    expect(supprimerEmbed(l, 4)).toBe(false)
  })
  it('monte et descend, sans effet aux extrémités', () => {
    const l = ['A', 'B', 'C'].map((title) => plein({ title }))
    expect(monterEmbed(l, 0)).toBe(-1)
    expect(descendreEmbed(l, 2)).toBe(-1)
    expect(descendreEmbed(l, 0)).toBe(1)
    expect(l.map((e) => e.title)).toEqual(['B', 'A', 'C'])
    expect(monterEmbed(l, 2)).toBe(1)
    expect(l.map((e) => e.title)).toEqual(['B', 'C', 'A'])
  })
})

describe('actions sur les champs', () => {
  const embedAvec = (...noms) => {
    const e = plein()
    for (const n of noms) ajouterChamp(e).name = n
    return e
  }
  it('ajoute jusqu’à 25 puis refuse', () => {
    const e = plein()
    for (let i = 0; i < LIMITES.embedChamps; i++) expect(ajouterChamp(e)).not.toBeNull()
    expect(ajouterChamp(e)).toBeNull()
    expect(dupliquerChamp(e, 0)).toBeNull()
    expect(e.fields).toHaveLength(LIMITES.embedChamps)
  })
  it('duplique juste après, avec un nouvel identifiant', () => {
    const e = embedAvec('a', 'b')
    const c = dupliquerChamp(e, 0)
    expect(e.fields.map((f) => f.name)).toEqual(['a', 'a', 'b'])
    expect(c.id).not.toBe(e.fields[0].id)
  })
  it('monte et descend, sans effet aux extrémités', () => {
    const e = embedAvec('a', 'b', 'c')
    expect(monterChamp(e, 0)).toBe(-1)
    expect(descendreChamp(e, 2)).toBe(-1)
    expect(descendreChamp(e, 0)).toBe(1)
    expect(e.fields.map((f) => f.name)).toEqual(['b', 'a', 'c'])
    expect(monterChamp(e, 2)).toBe(1)
    expect(e.fields.map((f) => f.name)).toEqual(['b', 'c', 'a'])
  })
  it('annule la dernière suppression, à la même place', () => {
    const e = embedAvec('a', 'b', 'c')
    const l = [e]
    const m = creerMemoireAnnulation()
    expect(annulerSuppressionChamp(l, m)).toBeNull()
    expect(supprimerChamp(e, 1, m)).toBe(true)
    expect(e.fields.map((f) => f.name)).toEqual(['a', 'c'])
    expect(annulerSuppressionChamp(l, m).name).toBe('b')
    expect(e.fields.map((f) => f.name)).toEqual(['a', 'b', 'c'])
    expect(annulerSuppressionChamp(l, m)).toBeNull() // une seule annulation
  })
  it('n’annule que la dernière suppression ; rien si l’embed a disparu ou est plein', () => {
    const e = embedAvec('a', 'b')
    const l = [e]
    const m = creerMemoireAnnulation()
    supprimerChamp(e, 0, m)
    supprimerChamp(e, 0, m)
    annulerSuppressionChamp(l, m)
    expect(e.fields.map((f) => f.name)).toEqual(['b'])
    supprimerChamp(e, 0, m)
    supprimerEmbed(l, 0)
    expect(annulerSuppressionChamp(l, m)).toBeNull()
    const p = plein()
    const l2 = [p]
    ajouterChamp(p)
    supprimerChamp(p, 0, m)
    while (ajouterChamp(p)) {}
    expect(annulerSuppressionChamp(l2, m)).toBeNull()
  })
})

describe('comptage du total', () => {
  it('compte titre, description, champs, pied et nom d’auteur en points de code', () => {
    const e = plein({ title: 'ab', description: 'cd😀', footer_text: 'e' })
    e.author.name = '🎉'
    e.fields = [{ id: 'x', name: 'n', value: '👨‍👩‍👧', inline: false }]
    // 2 + 3 + 1 + 1 + (1 + 5 : la famille compte 5 points de code)
    expect(caracteresEmbed(e)).toBe(13)
    expect(totalCaracteres([e, e])).toBe(26)
  })
  it('ne compte ni les adresses ni le texte des autres propriétés', () => {
    expect(caracteresEmbed(plein({ title: '', url: 'https://a.fr', image_url: 'https://a.fr/i.png' }))).toBe(0)
  })
  it('bloque au-delà de 6 000, pas à 6 000', () => {
    const e = (n) => plein({ title: '', description: 'a'.repeat(n) })
    const quatre = [e(2000), e(2000), e(2000)]
    expect(problemesEmbeds(quatre)).toEqual([])
    const trop = [...quatre, plein({ title: 'x' })]
    const p = problemesEmbeds(trop)
    expect(p).toHaveLength(1)
    expect(p[0].cible).toBe('total')
    expect(p[0].texte).toContain('1 caractère')
  })
})

describe('validation', () => {
  it('embed vide', () => {
    expect(cibles(embedVide())).toEqual(['embed'])
    expect(embedEstVide({ ...embedVide(), timestamp: '2026-12-18T20:00', url: 'https://a.fr' })).toBe(true)
    expect(cibles(plein())).toEqual([])
    expect(cibles(plein({ title: '', image_url: 'https://a.fr/i.png' }))).toEqual([])
  })
  it('champ sans nom ou sans valeur', () => {
    const e = plein()
    e.fields = [
      { id: 1, name: '', value: 'v', inline: false },
      { id: 2, name: 'n', value: '  ', inline: false },
      { id: 3, name: 'n', value: 'v', inline: false },
    ]
    const p = problemesEmbed(e)
    expect(p.map((x) => [x.cible, x.champ])).toEqual([['name', 0], ['value', 1]])
    expect(p[0].texte).toContain('champ 1')
  })
  it('adresses de lien en http(s), images en https', () => {
    expect(cibles(plein({ url: 'ftp://a.fr', author: { name: 'A', url: 'javascript:alert(1)', icon_url: '' } }))).toEqual(['url', 'author.url'])
    expect(cibles(plein({ url: 'http://a.fr', author: { name: 'A', url: 'https://a.fr', icon_url: '' } }))).toEqual([])
    expect(cibles(plein({ image_url: 'http://a.fr/i.png', thumbnail_url: 'data:image/png;base64,AA' }))).toEqual(['thumbnail_url', 'image_url'])
    expect(cibles(plein({ author: { name: 'A', url: '', icon_url: 'http://a.fr/i.png' } }))).toEqual(['author.icon_url'])
    expect(adresseHttps('https://a.fr/x')).toBe(true)
    expect(adresseHttps('http://a.fr/x')).toBe(false)
  })
  it('icône ou lien d’auteur sans nom d’auteur', () => {
    expect(cibles(plein({ author: { name: '', url: '', icon_url: 'https://a.fr/i.png' } }))).toEqual(['author.icon_url'])
    expect(cibles(plein({ author: { name: ' ', url: 'https://a.fr', icon_url: '' } }))).toEqual(['author.url'])
  })
  it('chaque limite de longueur (à la limite : bon ; au-dessus : refusé)', () => {
    const a = (n) => 'a'.repeat(n)
    expect(cibles(plein({ title: a(LIMITES.embedTitre) }))).toEqual([])
    expect(cibles(plein({ title: a(LIMITES.embedTitre + 1) }))).toEqual(['title'])
    expect(cibles(plein({ description: a(LIMITES.embedDescription + 1) }))).toEqual(['description'])
    expect(cibles(plein({ footer_text: a(LIMITES.embedPied + 1) }))).toEqual(['footer_text'])
    expect(cibles(plein({ author: { name: a(LIMITES.embedAuteur + 1), url: '', icon_url: '' } }))).toEqual(['author.name'])
    expect(cibles(plein({ url: 'https://a.fr/' + a(LIMITES.adresse) }))).toEqual(['url'])
    const e = plein()
    e.fields = [{ id: 1, name: a(LIMITES.champNom + 1), value: a(LIMITES.champValeur + 1), inline: false }]
    expect(cibles(e)).toEqual(['name', 'value'])
    e.fields = Array.from({ length: LIMITES.embedChamps + 1 }, (_, i) => ({ id: i, name: 'n', value: 'v', inline: false }))
    expect(cibles(e)).toEqual(['fields'])
  })
  it('limite en points de code : 256 émojis passent, 257 non', () => {
    expect(cibles(plein({ title: '😀'.repeat(LIMITES.embedTitre) }))).toEqual([])
    expect(cibles(plein({ title: '😀'.repeat(LIMITES.embedTitre + 1) }))).toEqual(['title'])
  })
  it('trop d’embeds', () => {
    const l = Array.from({ length: LIMITES.embeds + 1 }, () => plein())
    expect(problemesEmbeds(l)[0].cible).toBe('embeds')
  })
  it('raisonEmbeds : texte français avec le numéro de l’embed', () => {
    expect(raisonEmbeds([plein(), embedVide()])).toMatch(/^Embed 2 : Cet embed est vide/)
    expect(raisonEmbeds([plein()])).toBeNull()
    expect(raisonEmbeds([])).toBeNull()
  })
  it('raisonEmbeds : un problème global est renvoyé tel quel, sans « ✖ » ni numéro', () => {
    const l = Array.from({ length: LIMITES.embeds + 1 }, () => plein())
    const r = raisonEmbeds(l)
    expect(r).toBe(problemesEmbeds(l)[0].texte)
    expect(r).not.toMatch(/^✖|^Embed \d/)
  })
})

describe('raisonIndisponible avec des embeds', () => {
  const base = { webhookUrl: 'https://discord.com/api/webhooks/123456789012345678/abc-DEF_1', statut: 'ok' }
  it('un message avec seulement un embed valide est envoyable ; texte seul et les deux aussi', () => {
    expect(raisonIndisponible({ ...base, embeds: [plein()] })).toBeNull()
    expect(raisonIndisponible({ ...base, content: 'a' })).toBeNull()
    expect(raisonIndisponible({ ...base, content: 'a', embeds: [plein()] })).toBeNull()
  })
  it('ni texte ni embed', () => {
    expect(raisonIndisponible({ ...base, embeds: [] })).toContain('ajoutez un embed')
  })
  it('grise l’envoi pour un embed vide, même avec du texte', () => {
    expect(raisonIndisponible({ ...base, content: 'a', embeds: [embedVide()] })).toMatch(/Embed 1 : Cet embed est vide/)
  })
  it('grise l’envoi pour un champ incomplet, une adresse invalide, une image non https et une limite dépassée', () => {
    const champ = plein()
    ajouterChamp(champ).name = 'n'
    expect(raisonIndisponible({ ...base, embeds: [champ] })).toMatch(/Embed 1 : .*champ 1/)
    expect(raisonIndisponible({ ...base, embeds: [plein({ url: 'exemple.fr' })] })).toMatch(/http:\/\/ ou https:\/\//)
    expect(raisonIndisponible({ ...base, embeds: [plein({ image_url: 'http://a.fr/i.png' })] })).toMatch(/https:\/\//)
    expect(raisonIndisponible({ ...base, embeds: [plein({ title: 'a'.repeat(257) })] })).toMatch(/dépasse de 1 caractère/)
  })
})

describe('construireCorps avec des embeds', () => {
  it('produit le format Discord : couleur entière, date ISO, { url }, sans identifiants', () => {
    const e = plein({
      url: 'https://a.fr', description: ' d ', color: '#c2561a', timestamp: '2026-12-18T20:00',
      thumbnail_url: 'https://a.fr/t.png', image_url: 'https://a.fr/i.png', footer_text: 'pied',
    })
    e.author = { name: 'Moi', url: 'https://a.fr/m', icon_url: 'https://a.fr/m.png' }
    e.fields = [
      { id: 'x', name: 'n', value: 'v', inline: true },
      { id: 'y', name: 'sans valeur', value: '', inline: false },
      { id: 'z', name: 'n2', value: 'v2', inline: false },
    ]
    const corps = construireCorps({ content: 'salut', embeds: [e] })
    expect(corps.embeds).toEqual([{
      title: 'Titre', url: 'https://a.fr', description: 'd', color: 12736026,
      timestamp: new Date('2026-12-18T20:00').toISOString(),
      author: { name: 'Moi', url: 'https://a.fr/m', icon_url: 'https://a.fr/m.png' },
      fields: [{ name: 'n', value: 'v', inline: true }, { name: 'n2', value: 'v2' }],
      thumbnail: { url: 'https://a.fr/t.png' }, image: { url: 'https://a.fr/i.png' }, footer: { text: 'pied' },
    }])
    expect(JSON.stringify(corps)).not.toContain(e.id)
    expect(corps.allowed_mentions).toEqual({ parse: [] })
  })
  it('omet ce qui est vide et n’envoie pas la clé embeds sans embed', () => {
    expect(construireCorps({ content: 'a' })).not.toHaveProperty('embeds')
    expect(construireCorps({ content: 'a', embeds: [embedVide()] })).not.toHaveProperty('embeds')
    const c = construireCorps({ embeds: [{ ...embedVide(), color: '', description: 'x' }] })
    expect(c.embeds).toEqual([{ description: 'x' }])
  })
  it('garde les règles du nom et de l’avatar', () => {
    const c = construireCorps({ content: 'a', username: 'Discord', avatar_url: 'http://a.fr/x.png', embeds: [plein()] })
    expect(c).not.toHaveProperty('username')
    expect(c).not.toHaveProperty('avatar_url')
    expect(c.allowed_mentions).toEqual({ parse: [] })
  })
})

describe('dates', () => {
  it('heure locale ↔ ISO', () => {
    expect(dateVersIso('2026-12-18T20:00')).toBe(new Date(2026, 11, 18, 20, 0).toISOString())
    expect(isoVersDate(dateVersIso('2026-12-18T20:00'))).toBe('2026-12-18T20:00')
    expect(dateVersIso('n’importe quoi')).toBeNull()
    expect(isoVersDate('xx')).toBe('')
  })
})

describe('corps Discord → état', () => {
  it('ignore ce qui est inconnu et ne plante pas sur des données bizarres', () => {
    expect(corpsVersEtat(null)).toEqual({ content: '', username: '', avatar_url: '', embeds: [] })
    const etat = corpsVersEtat({
      content: 5, username: 'U', components: [1], attachments: [], allowed_mentions: { parse: [] },
      embeds: [null, 'x', { title: 7, color: -1, fields: 'non', author: [], video: { url: 'https://a.fr' }, footer: { text: 'p', icon_url: 'https://a.fr/i.png' } }],
    })
    expect(etat.content).toBe('')
    expect(etat.username).toBe('U')
    expect(etat.embeds).toHaveLength(1)
    expect(etat.embeds[0]).toMatchObject({ title: '', color: '', fields: [], footer_text: 'p' })
    expect(Object.keys(etat).sort()).toEqual(['avatar_url', 'content', 'embeds', 'username'])
  })
  it('ne garde que 10 embeds et 25 champs', () => {
    const champs = Array.from({ length: 30 }, () => ({ name: 'n', value: 'v' }))
    const etat = corpsVersEtat({ embeds: Array.from({ length: 12 }, () => ({ title: 't', fields: champs })) })
    expect(etat.embeds).toHaveLength(10)
    expect(etat.embeds[0].fields).toHaveLength(25)
  })
  it('garde le HTML comme du texte', () => {
    expect(corpsVersEtat({ embeds: [{ title: '<img src=x onerror=alert(1)>' }] }).embeds[0].title).toBe('<img src=x onerror=alert(1)>')
  })
  it('couleur entière → #rrggbb', () => {
    expect(corpsVersEtat({ embeds: [{ color: 0 }, { color: 12736026 }, { color: 255 }] }).embeds.map((e) => e.color))
      .toEqual(['#000000', '#c2561a', '#0000ff'])
  })

  for (const ref of MESSAGES_REFERENCE) {
    it(`aller-retour corps → état → corps : ${ref.id}`, () => {
      const etat = corpsVersEtat(ref.corps)
      const retour = construireCorps(etat)
      const attendu = { content: '', ...ref.corps }
      expect(retour).toEqual(attendu)
      expect(problemesEmbeds(etat.embeds)).toEqual([])
      expect(etat.embeds.length).toBe((ref.corps.embeds ?? []).length)
    })
  }
})

describe('compteurs des embeds', () => {
  it('« Embeds » (n / 10) et le total (n / 6 000), émojis compris', () => {
    reinitialiser()
    const par = () => Object.fromEntries(compteurs.value.map((c) => [c.id, c]))
    expect(par().embeds).toMatchObject({ libelle: 'Embeds', valeur: 0, max: 10 })
    expect(par()['embeds-total']).toMatchObject({ valeur: 0, max: 6000 })
    ajouterEmbed(message.embeds)
    ajouterEmbed(message.embeds)
    message.embeds[0].title = 'ab😀'
    message.embeds[1].description = 'cde'
    expect(par().embeds.valeur).toBe(2)
    expect(par()['embeds-total'].valeur).toBe(6)
    reinitialiser()
  })
})
