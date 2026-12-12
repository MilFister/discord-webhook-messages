// Garde-fous des 10 messages de référence (tests/fixtures/messages-reference.js) : forme, limites de Discord,
// absence de secret et de donnée personnelle, et couverture de ce que le cahier des charges demande (critère 3).
import { describe, expect, it } from 'vitest'
import MESSAGES, { CONTEXTE_REFERENCE, MESSAGES_REFERENCE } from '../fixtures/messages-reference.js'
import { LIMITES, compter } from '../../src/discord/limits.js'

const JSON_TOUS = JSON.stringify(MESSAGES)
const embedsDe = (m) => m.corps.embeds ?? []
const contenu = (m) => m.corps.content ?? ''
const tousLesEmbeds = MESSAGES.flatMap(embedsDe)

function caracteresEmbed(e) {
  return [e.title, e.description, e.footer?.text, e.author?.name, ...(e.fields ?? []).flatMap((f) => [f.name, f.value])]
    .filter(Boolean)
    .reduce((n, s) => n + compter(s), 0)
}

describe('messages de référence : forme', () => {
  it('exporte exactement 10 messages { id, titre, but, corps }', () => {
    expect(MESSAGES).toHaveLength(10)
    expect(MESSAGES_REFERENCE).toBe(MESSAGES)
    for (const m of MESSAGES) {
      expect(Object.keys(m).sort()).toEqual(['but', 'corps', 'id', 'titre'])
      expect(m.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      expect(m.titre.length).toBeGreaterThan(3)
      expect(m.but.length).toBeGreaterThan(30)
    }
    expect(new Set(MESSAGES.map((m) => m.id)).size).toBe(10)
  })

  it('chaque corps est un JSON valide, protégé contre les notifications, avec du contenu', () => {
    for (const m of MESSAGES) {
      expect(JSON.parse(JSON.stringify(m.corps))).toEqual(m.corps)
      expect(m.corps.allowed_mentions).toEqual({ parse: [] })
      expect(contenu(m) !== '' || embedsDe(m).length > 0).toBe(true)
      expect(Object.keys(m.corps).every((k) => ['content', 'embeds', 'allowed_mentions'].includes(k))).toBe(true)
    }
  })

  it('les dates sont des horodatages ISO 8601 et les couleurs des entiers 0xRRGGBB', () => {
    for (const e of tousLesEmbeds) {
      if (e.timestamp !== undefined) expect(new Date(e.timestamp).toISOString()).toBe(e.timestamp)
      if (e.color !== undefined) {
        expect(Number.isInteger(e.color)).toBe(true)
        expect(e.color).toBeGreaterThanOrEqual(0)
        expect(e.color).toBeLessThanOrEqual(0xffffff)
      }
    }
    expect(new Date(CONTEXTE_REFERENCE.horodatage).toISOString()).toBe(CONTEXTE_REFERENCE.horodatage)
  })
})

describe('messages de référence : limites de Discord (limits.js)', () => {
  it('respecte chaque limite', () => {
    for (const m of MESSAGES) {
      expect(compter(contenu(m))).toBeLessThanOrEqual(LIMITES.contenu)
      const embeds = embedsDe(m)
      expect(embeds.length).toBeLessThanOrEqual(LIMITES.embeds)
      expect(embeds.reduce((n, e) => n + caracteresEmbed(e), 0)).toBeLessThanOrEqual(LIMITES.embedsTotal)
      for (const e of embeds) {
        expect(compter(e.title ?? '')).toBeLessThanOrEqual(LIMITES.embedTitre)
        expect(compter(e.description ?? '')).toBeLessThanOrEqual(LIMITES.embedDescription)
        expect(compter(e.footer?.text ?? '')).toBeLessThanOrEqual(LIMITES.embedPied)
        expect(compter(e.author?.name ?? '')).toBeLessThanOrEqual(LIMITES.embedAuteur)
        expect((e.fields ?? []).length).toBeLessThanOrEqual(LIMITES.embedChamps)
        for (const f of e.fields ?? []) {
          expect(compter(f.name)).toBeGreaterThan(0)
          expect(compter(f.value)).toBeGreaterThan(0)
          expect(compter(f.name)).toBeLessThanOrEqual(LIMITES.champNom)
          expect(compter(f.value)).toBeLessThanOrEqual(LIMITES.champValeur)
        }
      }
    }
  })

  it('chaque embed a quelque chose à afficher', () => {
    for (const e of tousLesEmbeds) {
      expect(e.title || e.description || e.author?.name || e.fields?.length || e.image || e.thumbnail || e.footer).toBeTruthy()
    }
  })
})

describe('messages de référence : aucune donnée sensible', () => {
  it('ni webhook, ni jeton, ni adresse e-mail, ni numéro de téléphone', () => {
    expect(JSON_TOUS).not.toMatch(/webhooks?\//i)
    expect(JSON_TOUS).not.toMatch(/discord(app)?\.com/i)
    expect(JSON_TOUS).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i)
    expect(JSON_TOUS).not.toMatch(/\b(?:\+33|0)[1-9](?:[ .-]?\d{2}){4}\b/)
    expect(JSON_TOUS).not.toMatch(/[A-Za-z0-9_-]{60,}\.[A-Za-z0-9_-]{10,}/) // forme d'un jeton
  })

  it('toutes les adresses sont en https, sur example.com, example.org ou placehold.co', () => {
    const adresses = JSON_TOUS.match(/https?:\/\/[^\s"\\)<>]+/g) ?? []
    expect(adresses.length).toBeGreaterThan(10)
    for (const a of adresses) {
      const u = new URL(a)
      expect(u.protocol).toBe('https:')
      expect(['example.com', 'example.org', 'placehold.co']).toContain(u.hostname)
    }
  })
})

describe('messages de référence : couverture demandée', () => {
  const [m1, m2, m3, m4, m5, m6, m7, m8, m9, m10] = MESSAGES

  it('1. texte seul mis en forme', () => {
    expect(embedsDe(m1)).toHaveLength(0)
    for (const motif of [/\*\*[^*]+\*\*/, /(?<!\*)\*[^*\n]+\*(?!\*)/, /__[^_]+__/, /~~[^~]+~~/, /^# /m, /^## /m, /^### /m, /^-# /m]) {
      expect(contenu(m1)).toMatch(motif)
    }
  })

  it('2. listes et citation', () => {
    expect(contenu(m2)).toMatch(/^- /m)
    expect(contenu(m2)).toMatch(/^ {2}- /m)
    expect(contenu(m2)).toMatch(/^1\. /m)
    expect(contenu(m2)).toMatch(/^> /m)
    expect(contenu(m2)).toMatch(/^>>> /m)
  })

  it('3. code en ligne, bloc avec langage, spoiler', () => {
    expect(contenu(m3)).toMatch(/`[^`\n]+`/)
    expect(contenu(m3)).toMatch(/```json\n/)
    expect(contenu(m3)).toMatch(/```js\n/)
    expect(contenu(m3)).toMatch(/\|\|[^|]+\|\|/)
  })

  it('4. lien masqué, mentions écrites et zones', () => {
    expect(contenu(m4)).toMatch(/\[[^\]]+\]\(https:\/\/[^)]+\)/)
    for (const mention of ['<@1', '<@&2', '<#3', '@everyone', '@here']) expect(contenu(m4)).toContain(mention)
    const e = embedsDe(m4)[0]
    expect(e.description).toMatch(/\]\(https:/)
    expect(e.fields[0].value).toMatch(/\]\(https:/)
    expect(e.fields[1].name).toMatch(/\]\(https:/)
    expect(e.author.name).toContain('**')
    expect(e.footer.text).toContain('**')
  })

  it('5. un embed complet', () => {
    const [e] = embedsDe(m5)
    expect(embedsDe(m5)).toHaveLength(1)
    expect(e.title && e.url && e.description && e.color !== undefined).toBeTruthy()
    expect(e.author.name && e.author.url && e.author.icon_url).toBeTruthy()
    expect(e.fields).toHaveLength(3)
    expect(e.fields.filter((f) => f.inline)).toHaveLength(2)
    expect(e.thumbnail.url && e.image.url && e.footer.text && e.timestamp).toBeTruthy()
  })

  it('6. champs en ligne avec et sans miniature, champ non en ligne au milieu', () => {
    const [sans, avec] = embedsDe(m6)
    expect(sans.thumbnail).toBeUndefined()
    expect(avec.thumbnail).toBeTruthy()
    const motif = (e) => e.fields.map((f) => (f.inline ? 'L' : 'N')).join('')
    expect(motif(sans)).toMatch(/LLLN(LL)N/) // une rangée de 3, un non en ligne, une rangée de 2, un non en ligne
    expect(motif(avec)).toMatch(/LLLNLL/)
  })

  it('7. embeds empilés de couleurs différentes, dont un sans couleur', () => {
    const embeds = embedsDe(m7)
    expect(embeds.length).toBeGreaterThanOrEqual(2)
    expect(embeds.length).toBeLessThanOrEqual(3)
    const couleurs = embeds.map((e) => e.color)
    expect(couleurs.some((c) => c === undefined)).toBe(true)
    const definies = couleurs.filter((c) => c !== undefined)
    expect(new Set(definies).size).toBe(definies.length)
    expect(definies.length).toBeGreaterThanOrEqual(2)
  })

  it('8. embed minimal et embed sans titre avec seulement un auteur', () => {
    const embeds = embedsDe(m8)
    expect(embeds.some((e) => Object.keys(e).join() === 'description')).toBe(true)
    expect(embeds.some((e) => !e.title && !e.description && e.author?.name && !e.fields)).toBe(true)
  })

  it('9. textes longs et émojis', () => {
    const tout = JSON.stringify(m9.corps)
    expect(tout).toMatch(/[^\s"\\]{60,}/) // un mot de 60 caractères sans espace au moins
    expect(contenu(m9)).toMatch(/\n\n/)
    expect(tout).toMatch(/\p{Extended_Pictographic}/u)
    expect(embedsDe(m9)[0].fields.some((f) => f.inline && /[^\s]{60,}/.test(f.value))).toBe(true)
  })

  it('10. dix embeds, la limite', () => {
    expect(embedsDe(m10)).toHaveLength(LIMITES.embeds)
  })
})
