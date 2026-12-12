// Parcours v0.3 de bout en bout, sans compte : 2 embeds complets → aperçu → envoi → erreurs → brouillon.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import App from '../../src/App.vue'
import { message, reinitialiser, appliquer } from '../../src/state/message.js'
import { demarrerVerification, utiliserFetch } from '../../src/state/webhook.js'
import { utiliserFetchEnvoi, reinitialiserEnvoi } from '../../src/state/envoi.js'
import { remplacer } from '../../src/state/route.js'
import { CLE_BROUILLON, ecrireBrouillon, restaurerBrouillon } from '../../src/state/brouillon.js'
import { champVide, embedVide } from '../../src/discord/embeds.js'

globalThis.__APP_VERSION__ = '0.3.0'

const ID = '123456789012345678'
const JETON = 'SecretTokenAbc123_-xyz'
const LIEN = `https://discord.com/api/webhooks/${ID}/${JETON}`
const reponse = (status, corps) => ({ ok: status < 300, status, headers: { get: () => null }, json: async () => corps })

function embedComplet(n) {
  const e = embedVide()
  Object.assign(e, {
    title: `Titre ${n}`, url: 'https://example.com/' + n, description: `Description **${n}**`, color: n === 1 ? '#2563b8' : '#1b7f4b',
    author: { name: `Auteur ${n}`, url: 'https://example.com/a', icon_url: 'https://example.com/i.png' },
    image_url: `https://example.com/image${n}.png`, thumbnail_url: `https://example.com/mini${n}.png`,
    footer_text: `Pied ${n}`, timestamp: '2026-12-18T20:00',
  })
  e.fields = [1, 2, 3].map((k) => Object.assign(champVide(), { name: `Champ ${k}`, value: `Valeur ${k}`, inline: k < 3 }))
  return e
}

let w, arret, appels, post
const monter = async () => {
  w = mount(App, { attachTo: document.body })
  arret = demarrerVerification()
  await flushPromises()
}
beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  reinitialiser()
  reinitialiserEnvoi()
  remplacer('editeur')
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('hors-ligne') }))
  appels = []
  post = [reponse(200, { id: '1' })]
  const f = vi.fn(async (url, opts) => {
    appels.push({ url, opts })
    return opts.method === 'GET' ? reponse(200, { id: ID, name: 'Forge Bot', avatar: null }) : post[0]
  })
  utiliserFetch(f)
  utiliserFetchEnvoi(f)
  vi.spyOn(console, 'log').mockImplementation(() => {})
})
afterEach(() => {
  arret && arret()
  w && w.unmount()
  w = null
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function composer() {
  await monter()
  await w.find('#lien').setValue(LIEN)
  await vi.advanceTimersByTimeAsync(600)
  await flushPromises()
  await w.find('#texte').setValue('Bonjour tout le monde')
  message.embeds.push(embedComplet(1), embedComplet(2))
  await flushPromises()
}

describe('v0.3 : texte + 2 embeds complets', () => {
  it('l’aperçu montre les 2 embeds, les compteurs indiquent 2 / 10, et l’envoi transmet le format Discord', async () => {
    await composer()
    expect(w.findAll('.pv .em')).toHaveLength(2)
    expect(w.find('.pv').text()).toContain('Titre 2')
    for (const zone of ['.bar', '.sendbox']) {
      const t = w.findAll(`${zone} .lim .cnt`).map((x) => x.text().replace(/[\u202f\u00a0]/g, ' '))
      expect(t[2]).toBe('2 / 10')
      expect(t[3]).toMatch(/^\d+ \/ 6 000$/)
    }
    await w.find('.bar button.pri').trigger('click')
    await flushPromises()
    expect(w.find('.page-envoi .cnts').text()).toContain('Embeds')
    expect(w.find('.page-envoi .cnts').text().replace(/[\u202f\u00a0]/g, ' ')).toContain('2 / 10')
    await w.find('.bar-envoi button.pri').trigger('click')
    await flushPromises()
    const posts = appels.filter((a) => a.opts.method === 'POST')
    expect(posts).toHaveLength(1)
    const corps = JSON.parse(posts[0].opts.body)
    expect(corps.content).toBe('Bonjour tout le monde')
    expect(corps.allowed_mentions).toEqual({ parse: [] })
    expect(corps.embeds).toHaveLength(2)
    const e = corps.embeds[0]
    expect(e).toMatchObject({
      title: 'Titre 1', url: 'https://example.com/1', description: 'Description **1**', color: 0x2563b8,
      author: { name: 'Auteur 1', url: 'https://example.com/a', icon_url: 'https://example.com/i.png' },
      image: { url: 'https://example.com/image1.png' }, thumbnail: { url: 'https://example.com/mini1.png' },
      footer: { text: 'Pied 1' },
    })
    expect(e.fields).toEqual([
      { name: 'Champ 1', value: 'Valeur 1', inline: true }, { name: 'Champ 2', value: 'Valeur 2', inline: true }, { name: 'Champ 3', value: 'Valeur 3' },
    ])
    expect(e.timestamp).toMatch(/^2026-12-1[89]T\d\d:\d\d:\d\d(\.\d+)?Z$/)
    expect(corps.embeds[1].color).toBe(0x1b7f4b)
    expect(JSON.stringify(corps)).not.toContain('"id"')
    expect(w.find('.page-envoi [role=status].note.ok').text()).toContain('Message envoyé')
  })

  it('erreur 400 sur un embed : français, embed et champ désignés, jamais le jeton', async () => {
    await composer()
    post = [reponse(400, {
      message: 'Invalid Form Body',
      errors: { embeds: { 1: { fields: { 2: { value: { _errors: [{ message: `Must be 1024 or fewer in length. ${JETON}` }] } } } } } },
    })]
    await w.find('.bar button.pri').trigger('click')
    await flushPromises()
    await w.find('.bar-envoi button.pri').trigger('click')
    await flushPromises()
    const t = w.find('.page-envoi [role=alert]').text()
    expect(t).toContain('Discord a refusé le message')
    expect(t).toContain('l’embed 2, champ 3, la valeur')
    expect(t).not.toContain(JETON)
    expect(w.html()).not.toContain(JETON)
  })

  it('un message sans texte mais avec un embed s’envoie ; trop d’embeds grise le bouton, avec la raison', async () => {
    await monter()
    await w.find('#lien').setValue(LIEN)
    await vi.advanceTimersByTimeAsync(600)
    await flushPromises()
    message.embeds.push(embedComplet(1))
    await flushPromises()
    expect(w.find('.bar button.pri').attributes('aria-disabled')).toBe('false')
    for (let i = 0; i < 10; i++) message.embeds.push(embedComplet(1))
    await flushPromises()
    expect(w.find('.bar button.pri').attributes('aria-disabled')).toBe('true')
    expect(w.find('.bar .why').text()).toMatch(/embeds/i)
    expect(w.find('.bar .lim.over').exists()).toBe(true)
    expect(w.find('.sendbox button.pri').attributes('aria-disabled')).toBe('true')
  })
})

describe('v0.3 : brouillon', () => {
  it('les embeds sont retrouvés intacts après rechargement ; le lien n’est jamais enregistré', async () => {
    await composer()
    expect(ecrireBrouillon()).toBe(true)
    const brut = localStorage.getItem(CLE_BROUILLON)
    expect(brut).not.toContain(JETON)
    expect(brut).not.toContain('webhooks')
    const avant = JSON.parse(JSON.stringify(message.embeds))
    w.unmount(); w = null
    reinitialiser()
    expect(message.embeds).toHaveLength(0)
    expect(restaurerBrouillon()).toBe(true)
    expect(message.webhookUrl).toBe('')
    expect(message.embeds).toHaveLength(2)
    const sansId = (l) => JSON.parse(JSON.stringify(l, (k, v) => (k === 'id' ? undefined : v)))
    expect(sansId(message.embeds)).toEqual(sansId(avant))
  })

  it('brouillon v1 (v0.2) repris ; « Nouveau message » efface aussi les embeds et le dit', async () => {
    localStorage.setItem(CLE_BROUILLON, JSON.stringify({ v: 1, content: 'Ancien', username: 'Bot', avatar_url: '' }))
    await monter()
    expect(message.content).toBe('Ancien')
    expect(message.embeds).toEqual([])
    message.embeds.push(embedComplet(1))
    await flushPromises()
    await w.findAll('button').find((b) => b.text().includes('Nouveau message')).trigger('click')
    expect(w.find('#nouveau-texte').text()).toContain('embeds')
    await w.findAll('.cf button').find((b) => b.text().includes('Oui')).trigger('click')
    await flushPromises()
    expect(message.embeds).toEqual([])
    expect(message.content).toBe('')
    expect(localStorage.getItem(CLE_BROUILLON)).toBeNull()
  })
})
