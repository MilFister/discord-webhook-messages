import { describe, expect, it } from 'vitest'
import { empreinteSuivi, etatVersCorpsPatch, isoVersDateSuivi, messageVersEtatSuivi, raisonSuivi } from '../../src/discord/conversionSuivi.js'

const WID = '1203947561820330099'
const embedRiche = {
  type: 'rich',
  title: 'Règlement',
  url: 'https://exemple.fr/regles',
  description: 'Soyez **sympas**.',
  color: 0x2563b8,
  timestamp: '2026-12-03T19:05:07.000000+00:00',
  author: { name: 'Équipe', url: 'https://exemple.fr', icon_url: 'https://exemple.fr/a.png', proxy_icon_url: 'https://media.discordapp.net/x' },
  fields: [{ name: 'Règle 1', value: 'Respect', inline: true }, { name: 'Règle 2', value: 'Calme' }],
  thumbnail: { url: 'https://exemple.fr/t.png', proxy_url: 'https://media.discordapp.net/t', width: 10, height: 10 },
  image: { url: 'https://exemple.fr/i.png', width: 1, height: 1 },
  footer: { text: 'Pied', icon_url: 'https://exemple.fr/f.png' },
}
const lien = { type: 'link', url: 'https://exemple.fr', title: 'Aperçu' }
const message = (extra = {}) => ({
  id: '1203947561820336615',
  webhook_id: WID,
  content: 'Bonjour @tous',
  author: { id: WID, username: 'Annonces', avatar: 'abc_123', bot: true },
  timestamp: '2026-12-03T19:05:00.000000+00:00',
  edited_timestamp: null,
  embeds: [embedRiche, lien],
  attachments: [{ id: '1203947561820339001', filename: 'plan.png', size: 2048, content_type: 'image/png', url: 'https://cdn.discordapp.com/attachments/1/1203947561820339001/plan.png' }],
  components: [], reactions: [], mentions: [],
  ...extra,
})

describe('messageVersEtatSuivi', () => {
  it('convertit texte et embeds rich, ignore les aperçus de liens', () => {
    const r = messageVersEtatSuivi(message())
    expect(r.ok).toBe(true)
    expect(r.etat.content).toBe('Bonjour @tous')
    expect(r.etat.embeds).toHaveLength(1)
    expect(r.ignores).toEqual({ apercus: 1 })
    const e = r.etat.embeds[0]
    expect(e).toMatchObject({ title: 'Règlement', url: 'https://exemple.fr/regles', description: 'Soyez **sympas**.', color: '#2563b8', thumbnail_url: 'https://exemple.fr/t.png', image_url: 'https://exemple.fr/i.png', footer_text: 'Pied' })
    expect(e.author).toEqual({ name: 'Équipe', url: 'https://exemple.fr', icon_url: 'https://exemple.fr/a.png' })
    expect(e.fields.map(({ name, value, inline }) => ({ name, value, inline }))).toEqual([{ name: 'Règle 1', value: 'Respect', inline: true }, { name: 'Règle 2', value: 'Calme', inline: false }])
    expect(e.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:07$/) // secondes gardées
  })

  it('un embed sans type est un embed rich', () => {
    const { type, ...sans } = embedRiche
    expect(messageVersEtatSuivi(message({ embeds: [sans] })).etat.embeds).toHaveLength(1)
  })

  it('garde nom et avatar en lecture seule, pièces jointes listées, dates du message', () => {
    const r = messageVersEtatSuivi(message({ edited_timestamp: '2026-12-04T08:00:00.000000+00:00' }))
    expect(r.identite).toEqual({ nom: 'Annonces', avatar: `https://cdn.discordapp.com/avatars/${WID}/abc_123.png?size=128` })
    expect(r.piecesJointes).toEqual([{ id: '1203947561820339001', nom: 'plan.png', taille: 2048, type: 'image/png' }])
    expect(r.horodatage).toBe('2026-12-03T19:05:00.000000+00:00')
    expect(r.modifieLe).toBe('2026-12-04T08:00:00.000000+00:00')
    expect(r.etat).not.toHaveProperty('username')
    expect(r.etat).not.toHaveProperty('avatar_url')
  })

  it('avatar par défaut si le hash est absent ou invalide', () => {
    const r = messageVersEtatSuivi(message({ author: { id: WID, username: 'W', avatar: null } }))
    expect(r.identite.avatar).toMatch(/^https:\/\/cdn\.discordapp\.com\/embed\/avatars\/\d\.png$/)
    expect(messageVersEtatSuivi(message({ author: { id: WID, username: 'W', avatar: '../x' } })).identite.avatar).toMatch(/embed\/avatars/)
  })

  it('refuse les composants v2', () => {
    expect(messageVersEtatSuivi(message({ flags: 32768 }))).toEqual({ ok: false, erreur: 'nonModifiable' })
    expect(messageVersEtatSuivi(null).ok).toBe(false)
  })

  it('au plus 10 embeds et 25 champs', () => {
    const champs = Array.from({ length: 30 }, (_, i) => ({ name: `n${i}`, value: 'v' }))
    const r = messageVersEtatSuivi(message({ embeds: Array.from({ length: 12 }, () => ({ type: 'rich', title: 'x', fields: champs })) }))
    expect(r.etat.embeds).toHaveLength(10)
    expect(r.etat.embeds[0].fields).toHaveLength(25)
  })
})

describe('aller-retour sans modification', () => {
  it('redonne les mêmes content et embeds ; les embeds non rich ne sont pas renvoyés', () => {
    const m = message()
    const r = messageVersEtatSuivi(m)
    const corps = etatVersCorpsPatch(r.etat, r.conserves)
    expect(corps.content).toBe(m.content)
    expect(corps.embeds).toHaveLength(1)
    const attendu = {
      title: 'Règlement', url: 'https://exemple.fr/regles', description: 'Soyez **sympas**.', color: 0x2563b8,
      timestamp: new Date('2026-12-03T19:05:07Z').toISOString(),
      author: { name: 'Équipe', url: 'https://exemple.fr', icon_url: 'https://exemple.fr/a.png' },
      fields: [{ name: 'Règle 1', value: 'Respect', inline: true }, { name: 'Règle 2', value: 'Calme' }],
      thumbnail: { url: 'https://exemple.fr/t.png' }, image: { url: 'https://exemple.fr/i.png' },
      footer: { text: 'Pied', icon_url: 'https://exemple.fr/f.png' },
    }
    expect(corps.embeds[0]).toEqual(attendu)
    expect(JSON.stringify(corps)).not.toContain('Aperçu')
    expect(Object.keys(corps).sort()).toEqual(['allowed_mentions', 'content', 'embeds'])
    // second tour : idempotent
    const r2 = messageVersEtatSuivi({ ...m, embeds: corps.embeds.map((e) => ({ type: 'rich', ...e })) })
    expect(etatVersCorpsPatch(r2.etat, r2.conserves)).toEqual(corps)
  })

  it('pas d’embed : embeds vide ; l’icône du pied est conservée mais pas affichée dans l’éditeur', () => {
    const r = messageVersEtatSuivi(message({ embeds: [] }))
    expect(etatVersCorpsPatch(r.etat, r.conserves).embeds).toEqual([])
    const r2 = messageVersEtatSuivi(message({ embeds: [embedRiche] }))
    expect(Object.values(r2.conserves)[0].footer_icon_url).toBe('https://exemple.fr/f.png')
  })

  it('l’icône du pied disparaît si le pied est vidé', () => {
    const r = messageVersEtatSuivi(message({ embeds: [embedRiche] }))
    r.etat.embeds[0].footer_text = ''
    expect(etatVersCorpsPatch(r.etat, r.conserves).embeds[0]).not.toHaveProperty('footer')
  })

  it('image venue d’une pièce jointe : attachment:// tant qu’elle n’est pas changée', () => {
    const signee = 'https://cdn.discordapp.com/attachments/1203947561820330002/1203947561820339001/plan.png?ex=1&is=2&hm=3'
    const r = messageVersEtatSuivi(message({ embeds: [{ type: 'rich', title: 'T', image: { url: signee } }] }))
    expect(r.etat.embeds[0].image_url).toBe(signee) // affichée telle quelle
    expect(etatVersCorpsPatch(r.etat, r.conserves).embeds[0].image).toEqual({ url: 'attachment://plan.png' })
    r.etat.embeds[0].image_url = 'https://exemple.fr/autre.png'
    expect(etatVersCorpsPatch(r.etat, r.conserves).embeds[0].image).toEqual({ url: 'https://exemple.fr/autre.png' })
  })

  it('une adresse de pièce inconnue n’est pas réécrite', () => {
    const u = 'https://cdn.discordapp.com/attachments/1/777/x.png?ex=1'
    const r = messageVersEtatSuivi(message({ embeds: [{ type: 'rich', title: 'T', image: { url: u } }] }))
    expect(etatVersCorpsPatch(r.etat, r.conserves).embeds[0].image.url).toBe(u)
  })

  it('les modifications se voient dans l’empreinte', () => {
    const r = messageVersEtatSuivi(message())
    const avant = empreinteSuivi(r.etat, r.conserves)
    expect(empreinteSuivi(r.etat, r.conserves)).toBe(avant)
    r.etat.content = 'autre'
    expect(empreinteSuivi(r.etat, r.conserves)).not.toBe(avant)
  })
})

describe('divers', () => {
  it('isoVersDateSuivi : minutes seules ou avec secondes', () => {
    expect(isoVersDateSuivi('x')).toBe('')
    expect(isoVersDateSuivi(undefined)).toBe('')
    const d = new Date(2026, 11, 3, 19, 5, 0)
    expect(isoVersDateSuivi(d.toISOString())).toBe('2026-12-03T19:05')
    expect(isoVersDateSuivi(new Date(2026, 11, 3, 19, 5, 9).toISOString())).toBe('2026-12-03T19:05:09')
  })

  it('raisonSuivi : message vide bloqué sauf avec pièce jointe', () => {
    expect(raisonSuivi({ content: '  ', embeds: [] })).toMatch(/serait vide/)
    expect(raisonSuivi({ content: '', embeds: [] }, { nbPiecesJointes: 1 })).toBeNull()
    expect(raisonSuivi({ content: 'x'.repeat(2001), embeds: [] })).toMatch(/dépasse/)
    expect(raisonSuivi({ content: 'ok', embeds: [] })).toBeNull()
  })
})
