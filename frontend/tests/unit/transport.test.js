import { describe, expect, it, vi } from 'vitest'
import { construireCorps, envoyerMessage, messageEnvoi, premierMessageDiscord, verifierWebhook } from '../../src/discord/transport.js'
import { analyserLien } from '../../src/discord/webhook.js'

const ID = '123456789012345678'
const JETON = 'SecretTokenAbc123_-xyz'
const LIEN = `https://discord.com/api/webhooks/${ID}/${JETON}`

const reponse = (status, corps, entetes = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: (k) => entetes[k.toLowerCase()] ?? null },
  json: async () => {
    if (corps === undefined) throw new Error('pas de JSON')
    return corps
  },
})
const faux = (status, corps, entetes) => vi.fn(async () => reponse(status, corps, entetes))

describe('corps envoyé', () => {
  it('sans nom ni avatar personnalisés : ni username ni avatar_url', () => {
    expect(construireCorps({ content: 'Salut', username: '  ', avatar_url: '' })).toEqual({
      content: 'Salut',
      allowed_mentions: { parse: [] },
    })
    expect('username' in construireCorps({ content: 'a' })).toBe(false)
  })
  it('avec nom et avatar personnalisés', () => {
    expect(construireCorps({ content: 'Salut', username: ' Forge Bot ', avatar_url: 'https://a.fr/x.png' })).toEqual({
      content: 'Salut',
      username: 'Forge Bot',
      avatar_url: 'https://a.fr/x.png',
      allowed_mentions: { parse: [] },
    })
  })
  it('un nom ou un avatar invalide n’est jamais envoyé', () => {
    const c = construireCorps({ content: 'a', username: 'Discord', avatar_url: 'http://a.fr/x.png' })
    expect(c).toEqual({ content: 'a', allowed_mentions: { parse: [] } })
  })
})

describe('envoi', () => {
  it('POST sur l’URL canonique avec ?wait=true, JSON exact, sans cookies ni référent', async () => {
    const f = faux(200, { id: '1' })
    const r = await envoyerMessage(`  ${LIEN}/ `, { content: '@everyone salut', username: 'Forge Bot', avatar_url: '' }, { fetch: f })
    expect(r).toEqual({ ok: true })
    expect(f).toHaveBeenCalledTimes(1)
    const [url, opts] = f.mock.calls[0]
    expect(url).toBe(LIEN + '?wait=true')
    expect(opts.method).toBe('POST')
    expect(opts.credentials).toBe('omit')
    expect(opts.referrerPolicy).toBe('no-referrer')
    expect(opts.headers['Content-Type']).toBe('application/json')
    expect(JSON.parse(opts.body)).toEqual({ content: '@everyone salut', username: 'Forge Bot', allowed_mentions: { parse: [] } })
  })

  const cas = [
    [400, { message: 'Invalid Form Body', errors: { content: { _errors: [{ message: 'Must be 2000 or fewer in length.' }] } } }, 'refuse'],
    [401, { message: 'Invalid Webhook Token' }, 'supprime'],
    [404, { message: 'Unknown Webhook' }, 'supprime'],
    [413, undefined, 'lourd'],
    [429, { retry_after: 2.3 }, 'limite'],
    [500, undefined, 'autre'],
  ]
  it.each(cas)('code %i → %s', async (status, corps, erreur) => {
    const r = await envoyerMessage(LIEN, { content: 'x' }, { fetch: faux(status, corps) })
    expect(r.ok).toBe(false)
    expect(r.erreur).toBe(erreur)
  })

  it('erreur réseau (CORS compris) → reseau', async () => {
    const r = await envoyerMessage(LIEN, { content: 'x' }, { fetch: vi.fn(async () => { throw new TypeError('Failed to fetch') }) })
    expect(r).toEqual({ ok: false, erreur: 'reseau' })
  })

  it('refuse d’envoyer vers un lien mal formé, sans appeler le réseau', async () => {
    const f = faux(200, {})
    expect((await envoyerMessage('http://exemple.fr', { content: 'x' }, { fetch: f })).erreur).toBe('format')
    expect(f).not.toHaveBeenCalled()
  })

  it('429 : attente en secondes arrondie, depuis retry_after puis l’en-tête', async () => {
    expect((await envoyerMessage(LIEN, { content: 'x' }, { fetch: faux(429, { retry_after: 2.3 }) })).attente).toBe(3)
    expect((await envoyerMessage(LIEN, { content: 'x' }, { fetch: faux(429, undefined, { 'retry-after': '7' }) })).attente).toBe(7)
  })
})

describe('messages d’interface de l’envoi', () => {
  it('réussite : role=status', () => {
    expect(messageEnvoi({ ok: true })).toMatchObject({ role: 'status', niveau: 'ok', titre: 'Message envoyé', texte: '' })
  })
  it('400 : refus, suivi du premier message de Discord', () => {
    const m = messageEnvoi({ ok: false, erreur: 'refuse', detail: 'Must be 2000 or fewer in length.' })
    expect(m).toMatchObject({ role: 'alert', niveau: 'er' })
    expect(m.titre).toBe('Envoi impossible.')
    expect(m.texte).toBe('Discord a refusé le message. Vérifiez le texte, le nom, l’avatar et les embeds, puis réessayez. Détail donné par Discord : Must be 2000 or fewer in length.')
    expect(messageEnvoi({ ok: false, erreur: 'refuse', detail: '' }).texte).toBe('Discord a refusé le message. Vérifiez le texte, le nom, l’avatar et les embeds, puis réessayez.')
  })
  it('401 et 404 : webhook supprimé', () => {
    expect(messageEnvoi({ ok: false, erreur: 'supprime' }).texte).toMatch(/n’existe plus/)
  })
  it('413 : trop lourd', () => {
    expect(messageEnvoi({ ok: false, erreur: 'lourd' })).toMatchObject({ niveau: 'wa', titre: 'Message trop lourd.' })
  })
  it('429 : attente annoncée, message conservé, réessai possible', () => {
    const m = messageEnvoi({ ok: false, erreur: 'limite', attente: 5 })
    expect(m.titre).toBe('Trop d’envois d’affilée.')
    expect(m.texte).toBe('Réessayez dans 5 secondes : votre message est conservé.')
    expect(m.reessayer).toBe(true)
    expect(messageEnvoi({ ok: false, erreur: 'limite', attente: 1 }).texte).toContain('1 seconde :')
  })
  it('réseau : réessai proposé', () => {
    const m = messageEnvoi({ ok: false, erreur: 'reseau' })
    expect(m.titre).toBe('Discord ne répond pas.')
    expect(m.reessayer).toBe(true)
  })
  it('le détail de Discord est expurgé du jeton et reste du texte', () => {
    const d = premierMessageDiscord({ message: `Bad ${JETON} <b>x</b>` }, JETON)
    expect(d).not.toContain(JETON)
    expect(d).toContain('<b>x</b>') // affiché comme texte par Vue ({{ }}), jamais en HTML
  })
  it('aucun message d’erreur ne contient le jeton ni le lien', async () => {
    for (const status of [400, 401, 404, 413, 429, 500]) {
      const r = await envoyerMessage(LIEN, { content: 'x' }, { fetch: faux(status, { message: `err ${LIEN}`, errors: { a: { _errors: [{ message: `m ${JETON}` }] } } }) })
      const t = JSON.stringify(messageEnvoi(r))
      expect(t).not.toContain(JETON)
      expect(t).not.toContain('/api/webhooks/')
    }
    const r = await envoyerMessage(LIEN, { content: 'x' }, { fetch: vi.fn(async () => { throw new TypeError(`échec ${LIEN}`) }) })
    expect(JSON.stringify(messageEnvoi(r))).not.toContain(JETON)
  })
})

describe('vérification du lien (GET)', () => {
  it('succès : nom et avatar du webhook', async () => {
    const f = faux(200, { id: ID, name: 'Forge Bot', avatar: 'abc123' })
    const r = await verifierWebhook(analyserLien(LIEN), { fetch: f })
    expect(r).toEqual({ ok: true, nom: 'Forge Bot', avatar: `https://cdn.discordapp.com/avatars/${ID}/abc123.png?size=128` })
    const [url, opts] = f.mock.calls[0]
    expect(url).toBe(LIEN)
    expect(opts).toMatchObject({ method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer' })
  })
  it('sans avatar : avatar par défaut', async () => {
    const r = await verifierWebhook(LIEN, { fetch: faux(200, { id: ID, name: 'X', avatar: null }) })
    expect(r.avatar).toMatch(/^https:\/\/cdn\.discordapp\.com\/embed\/avatars\/[0-5]\.png$/)
  })
  it('401/404 → supprime ; 429 → limite avec attente ; autres → reseau', async () => {
    expect((await verifierWebhook(LIEN, { fetch: faux(404, {}) })).erreur).toBe('supprime')
    expect((await verifierWebhook(LIEN, { fetch: faux(401, {}) })).erreur).toBe('supprime')
    expect(await verifierWebhook(LIEN, { fetch: faux(429, { retry_after: 4 }) })).toEqual({ ok: false, erreur: 'limite', attente: 4 })
    expect((await verifierWebhook(LIEN, { fetch: faux(502, {}) })).erreur).toBe('reseau')
    expect((await verifierWebhook(LIEN, { fetch: vi.fn(async () => { throw new TypeError('CORS') }) })).erreur).toBe('reseau')
  })
  it('annulation : erreur « annule »', async () => {
    const c = new AbortController()
    const f = vi.fn(async () => { c.abort(); throw new DOMException('abort', 'AbortError') })
    expect((await verifierWebhook(LIEN, { fetch: f, signal: c.signal })).erreur).toBe('annule')
  })
})
