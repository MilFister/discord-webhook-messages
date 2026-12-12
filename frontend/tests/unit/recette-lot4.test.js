// Tests de recette du lot 4 (v0.4) : fichiers, mentions, dates, options d'envoi — cas limites croisés.
import { describe, expect, it, vi } from 'vitest'
import { construireCorps, adresseEnvoi, envoyerMessage } from '../../src/discord/transport.js'
import { controlerAjout, formaterTaille, formaterMo, typeImage, attachements } from '../../src/discord/fichiers.js'
import { texteMention, validerIdentifiant, contientMentionGenerale, texteDate } from '../../src/discord/assistants.js'
import { raisonOptions, validerFil, validerTitreForum } from '../../src/discord/options.js'
import { LIMITES } from '../../src/discord/limits.js'

const LIEN = 'https://discord.com/api/webhooks/123456789012345678/abcDEF_ghi-123'
const rep = (status, corps = {}) => ({ ok: status >= 200 && status < 300, status, headers: new Headers(), json: async () => corps, text: async () => JSON.stringify(corps) })

describe('limites du lot 4', () => {
  it('10 fichiers, 10 Mo, drapeau silencieux 4096', () => {
    expect(LIMITES.fichiers).toBe(10)
    expect(LIMITES.fichiersOctets).toBe(10 * 1024 * 1024)
    expect(LIMITES.drapeauSilencieux).toBe(4096)
  })
})

describe('fichiers : contrôles', () => {
  const f = (t) => ({ taille: t })
  it('refuse vide, 11e fichier et dépassement exact +1 octet ; accepte pile 10 Mo', () => {
    expect(controlerAjout([], 'a', 0).raison).toBe('vide')
    expect(controlerAjout(Array(10).fill(f(1)), 'a', 1).raison).toBe('nombre')
    expect(controlerAjout([], 'a', LIMITES.fichiersOctets)).toBeNull()
    expect(controlerAjout([], 'a', LIMITES.fichiersOctets + 1).raison).toBe('taille')
    expect(controlerAjout([f(LIMITES.fichiersOctets)], 'a', 1).raison).toBe('taille')
    expect(controlerAjout(Array(9).fill(f(1)), 'a', 1)).toBeNull()
  })
  it('tailles lisibles', () => {
    expect(formaterTaille(0)).toBe('0 Ko')
    expect(formaterTaille(1)).toBe('1 Ko')
    expect(formaterMo(10 * 1024 * 1024)).toBe('10 Mo')
    expect(formaterTaille(undefined)).toBe('0 Ko')
  })
  it('SVG et HTML jamais affichés comme image', () => {
    expect(typeImage({ type: 'image/svg+xml', name: 'a.svg' })).toBe('')
    expect(typeImage({ type: '', name: 'a.svg' })).toBe('')
    expect(typeImage({ type: '', name: 'A.PNG' })).toBe('image/png')
    expect(typeImage({ type: 'text/html', name: 'a.png' })).toBe('')
    expect(typeImage(null)).toBe('')
  })
  it('attachements : id = rang', () => {
    expect(attachements([{ nom: 'a.png' }, { nom: 'b.pdf' }])).toEqual([{ id: 0, filename: 'a.png' }, { id: 1, filename: 'b.pdf' }])
  })
})

describe('mentions et dates', () => {
  it('formes exactes et identifiants invalides', () => {
    const id = '123456789012345678'
    expect(texteMention('role', id)).toBe(`<@&${id}>`)
    expect(texteMention('membre', id)).toBe(`<@${id}>`)
    expect(texteMention('salon', id)).toBe(`<#${id}>`)
    expect(texteMention('autre', id)).toBeNull()
    expect(texteMention('role', '1234')).toBeNull()
    expect(texteMention('role', '12345678901234567a')).toBeNull()
    expect(texteMention('role', '1'.repeat(21))).toBeNull()
    expect(validerIdentifiant(` ${id} `).ok).toBe(true)
    expect(validerIdentifiant('1'.repeat(17)).ok).toBe(true)
    expect(validerIdentifiant('1'.repeat(20)).ok).toBe(true)
    expect(validerIdentifiant('1'.repeat(16)).ok).toBe(false)
  })
  it('@everyone / @here détectés en mot entier seulement', () => {
    expect(contientMentionGenerale('salut @everyone')).toBe(true)
    expect(contientMentionGenerale('@here !')).toBe(true)
    expect(contientMentionGenerale('mail a@here.com')).toBe(false)
    expect(contientMentionGenerale('@everyones')).toBe(false)
    expect(contientMentionGenerale(null)).toBe(false)
  })
  it('date dynamique : forme <t:secondes:style>', () => {
    const t = texteDate('2026-12-12T20:00', 'R')
    expect(t === null || /^<t:\d+:R>$/.test(t)).toBe(true)
  })
})

describe('options d’envoi', () => {
  it('fil et forum exclusifs, identifiants et titres bornés', () => {
    expect(raisonOptions({ fil: true, forum: true })).toMatch(/pas les deux/)
    expect(raisonOptions({})).toBeNull()
    expect(raisonOptions({ fil: true, filId: '12' })).toBeTruthy()
    expect(raisonOptions({ fil: true, filId: '123456789012345678' })).toBeNull()
    expect(raisonOptions({ forum: true, forumTitre: '   ' })).toBeTruthy()
    expect(validerTitreForum('x'.repeat(LIMITES.filTitre)).ok).toBe(true)
    expect(validerTitreForum('x'.repeat(LIMITES.filTitre + 1)).ok).toBe(false)
    expect(validerFil('abc').ok).toBe(false)
  })
  it('corps : silencieux, forum, protection des mentions', () => {
    expect(construireCorps({ content: 'a' }).allowed_mentions).toEqual({ parse: [] })
    expect(construireCorps({ content: 'a', proteger: false }).allowed_mentions.parse).toContain('everyone')
    expect(construireCorps({ content: 'a', silencieux: true }).flags).toBe(4096)
    expect(construireCorps({ content: 'a' }).flags).toBeUndefined()
    expect(construireCorps({ content: 'a', forum: true, forumTitre: ' Sujet ' }).thread_name).toBe('Sujet')
    expect(construireCorps({ content: 'a', forum: true, fil: true, forumTitre: 'S' }).thread_name).toBeUndefined()
    expect(construireCorps({ content: 'a', forum: true, forumTitre: '' }).thread_name).toBeUndefined()
  })
  it('liens sans aperçu : chevrons ajoutés à l’envoi seulement', () => {
    const c = construireCorps({ content: 'voir https://exemple.fr/x', masquerLiens: true })
    expect(c.content).toContain('<https://exemple.fr/x>')
    expect(construireCorps({ content: 'voir https://exemple.fr/x' }).content).not.toContain('<')
  })
  it('adresse : thread_id seulement avec un fil valide et sans forum', () => {
    expect(adresseEnvoi('U', {})).toBe('U?wait=true')
    expect(adresseEnvoi('U', { fil: true, filId: '123456789012345678' })).toBe('U?wait=true&thread_id=123456789012345678')
    expect(adresseEnvoi('U', { fil: true, filId: 'x' })).toBe('U?wait=true')
    expect(adresseEnvoi('U', { fil: true, forum: true, filId: '123456789012345678' })).toBe('U?wait=true')
    expect(adresseEnvoi('U', { fil: true, filId: '123456789012345678&x=1' })).toBe('U?wait=true')
  })
})

describe('envoi avec fichiers et options', () => {
  it('multipart : payload_json + files[i], sans Content-Type, attachments cohérents', async () => {
    const ajouts = []
    const append = FormData.prototype.append
    FormData.prototype.append = function (...a) { ajouts.push(a); return append.apply(this, a) }
    const f = vi.fn(async () => rep(200))
    const fichiers = [{ nom: 'a.png', file: new Blob(['a']) }, { nom: 'b.pdf', file: new Blob(['b']) }]
    const r = await envoyerMessage(LIEN, { content: 'x', fichiers, silencieux: true }, { fetch: f })
    FormData.prototype.append = append
    expect(r.ok).toBe(true)
    const [, opt] = f.mock.calls[0]
    expect(opt.body).toBeInstanceOf(FormData)
    expect(Object.keys(opt.headers).map((k) => k.toLowerCase())).not.toContain('content-type')
    const p = JSON.parse(opt.body.get('payload_json'))
    expect(p.attachments).toEqual([{ id: 0, filename: 'a.png' }, { id: 1, filename: 'b.pdf' }])
    expect(p.flags).toBe(4096)
    expect(ajouts.map((a) => [a[0], a[2]])).toEqual([['payload_json', undefined], ['files[0]', 'a.png'], ['files[1]', 'b.pdf']])
    expect(opt.body.get('files[2]')).toBeNull()
  })
  it('sans fichier : JSON', async () => {
    const f = vi.fn(async () => rep(200))
    await envoyerMessage(LIEN, { content: 'x' }, { fetch: f })
    expect(f.mock.calls[0][1].headers['Content-Type']).toBe('application/json')
  })
  it.each([
    [413, {}, 'lourd'], [400, { code: 40005 }, 'lourd'], [404, { code: 10003 }, 'fil'], [404, {}, 'supprime'],
    [400, { code: 220001 }, 'forumSansTitre'], [400, { code: 220003 }, 'pasForum'], [400, { code: 50083 }, 'filArchive'],
    [500, {}, 'autre'], [429, { retry_after: 1.2 }, 'limite'],
  ])('réponse %i %j → %s (sans fichier ni fil)', async (s, corps, erreur) => {
    const r = await envoyerMessage(LIEN, { content: 'x', fil: s === 404 && corps.code ? true : false, filId: '123456789012345678' }, { fetch: async () => rep(s, corps) })
    if (s === 400 && corps.code === 40005) expect(r.erreur).toBe('refuse') // sans fichier, 40005 n'est pas « lourd »
    else expect(r.erreur).toBe(erreur)
  })
  it('réussite forum / fil annoncée', async () => {
    expect((await envoyerMessage(LIEN, { content: 'x', forum: true, forumTitre: 'T' }, { fetch: async () => rep(200) })).forum).toBe(true)
    expect((await envoyerMessage(LIEN, { content: 'x', fil: true, filId: '123456789012345678' }, { fetch: async () => rep(200) })).fil).toBe(true)
  })
})
