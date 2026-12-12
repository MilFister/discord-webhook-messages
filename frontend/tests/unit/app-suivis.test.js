// Les messages suivis dans l'application complète : routes, adresse, redirection, identifiants uniques, sortie confirmée.
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App.vue'
import { utiliserFetchApi } from '../../src/api/client.js'
import { compte, oublierCompte } from '../../src/state/compte.js'
import { edition, fermerSuivi } from '../../src/state/modificationSuivi.js'
import { nomDepuisHash, route } from '../../src/state/route.js'

globalThis.__APP_VERSION__ = 'test'
const WID = '1203947561820330099'
const MID = '1203947561820334821'
const LIEN = `https://discord.com/api/webhooks/${WID}/SECRETtoken_abc`
const rep = (statut, corps) => ({ ok: statut < 300, status: statut, headers: { get: () => null }, json: async () => corps })
const ok = (data) => rep(200, { ok: true, data })
const SUIVI = { id: 7, name: 'Règlement', webhook: { id: 3, name: 'Annonces', hint: 'a1b2' }, message_id: MID, thread_id: null, last_checked_at: null, created_at: 'x', updated_at: 'x' }
const MOI = {
  accounts_available: true, authenticated: true, user: { username: 'milfister', theme: 'auto', created_at: '2026-11-03T10:00:00Z' }, csrf_token: 'tok',
  quotas: { webhooks: { used: 0, max: 50 }, messages: { used: 0, max: 200 }, tracked_messages: { used: 1, max: 100 } }, max_message_bytes: 65536, webhooks_available: true,
}
let discord

beforeEach(() => {
  localStorage.clear()
  location.hash = ''
  window.dwmTheme = { get: () => 'auto', set: vi.fn() }
  oublierCompte()
  fermerSuivi()
  compte.statut = 'inconnu'
  discord = []
  const api = vi.fn(async (url) => {
    const nom = new URL(String(url), 'http://x/').searchParams.get('route')
    const r = {
      etat: ok({ installed: true }), moi: ok(MOI), suivis: ok({ suivis: [SUIVI], quota: { used: 1, max: 100 } }),
      messages: ok({ messages: [], quota: { used: 0, max: 200 }, max_size_bytes: 65536 }), webhooks: ok({ webhooks: [], quota: { used: 0, max: 50 } }),
      'suivi-lien': ok({ url: LIEN, message_id: MID, thread_id: null }), 'suivi-verification': ok({ suivi: SUIVI }),
    }[nom]
    return r || rep(404, { ok: false, error: { code: 'unknown_route', message: 'x' } })
  })
  utiliserFetchApi(api)
  vi.stubGlobal('fetch', vi.fn(async (url, opts = {}) => {
    if (String(url).includes('discord.com')) {
      discord.push({ url: String(url), methode: opts.method })
      return rep(200, { id: MID, webhook_id: WID, flags: 0, content: 'Texte publié', embeds: [], attachments: [], author: { id: WID, username: 'Forge Bot', avatar: null }, timestamp: '2026-12-03T19:05:00+00:00' })
    }
    return api(url, opts)
  }))
})
afterEach(() => {
  utiliserFetchApi(null)
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

async function monter(hash) {
  location.hash = hash
  route.value = nomDepuisHash(hash)
  const w = mount(App, { attachTo: document.body })
  await flushPromises()
  await vi.waitFor(() => expect(compte.statut).not.toBe('inconnu'))
  await new Promise((r) => setTimeout(r, 50))
  await flushPromises()
  return w
}
const idsEnDouble = () => {
  const vus = new Map()
  for (const e of document.querySelectorAll('[id]')) vus.set(e.id, (vus.get(e.id) || 0) + 1)
  return [...vus].filter(([, n]) => n > 1).map(([id]) => id)
}

describe('messages suivis dans l’application', () => {
  it('#/bibliotheque/suivis : la liste ; « Modifier » ouvre #/suivi/modification sans rien d’autre dans l’adresse', async () => {
    const w = await monter('#/bibliotheque/suivis')
    expect(w.find('header h1').text()).toBe('Messages suivis')
    expect(w.text()).toContain('1 / 100')
    await w.findAll('button').find((b) => b.text().startsWith('✎ Modifier')).trigger('click')
    await flushPromises()
    await new Promise((r) => setTimeout(r, 50))
    await flushPromises()
    expect(route.value).toBe('suivi-modification')
    expect(location.hash).toBe('#/suivi/modification')
    expect(w.find('header h1').text()).toBe('Modifier « Règlement »')
    expect(w.find('header a.back').attributes('href')).toBe('#/bibliotheque/suivis')
    expect(w.find('.app').attributes('data-ecran')).toBe('suivi')
    expect(w.find('#suivi-texte').element.value).toBe('Texte publié')
    expect(discord.map((d) => d.methode)).toEqual(['GET'])
    expect(location.href).not.toContain('SECRETtoken')
    w.unmount()
  })

  it('l’éditeur normal reste monté sous l’écran de modification : aucun identifiant en double', async () => {
    const w = await monter('#/bibliotheque/suivis')
    await w.findAll('button').find((b) => b.text().startsWith('✎ Modifier')).trigger('click')
    await flushPromises()
    await new Promise((r) => setTimeout(r, 50))
    await flushPromises()
    expect(w.find('#suivi-texte').exists()).toBe(true)
    expect(w.find('#texte').exists()).toBe(true) // l'éditeur normal, masqué
    expect(idsEnDouble()).toEqual([])
    w.unmount()
  })

  it('#/suivi/modification sans suivi ouvert (rechargement, lien direct) : retour à la liste', async () => {
    const w = await monter('#/suivi/modification')
    expect(route.value).toBe('bibliotheque-suivis')
    expect(location.hash).toBe('#/bibliotheque/suivis')
    w.unmount()
  })

  it('quitter avec des changements : confirmation « Quitter sans enregistrer ? », puis tout est vidé', async () => {
    const w = await monter('#/bibliotheque/suivis')
    await w.findAll('button').find((b) => b.text().startsWith('✎ Modifier')).trigger('click')
    await flushPromises()
    await new Promise((r) => setTimeout(r, 50))
    await flushPromises()
    await w.find('#suivi-texte').setValue('Texte changé')
    await w.find('header a.back').trigger('click')
    await flushPromises()
    const d = w.find('[role="alertdialog"]')
    expect(d.text()).toContain('Quitter sans enregistrer ?')
    expect(d.text()).toContain('« Règlement »')
    expect(route.value).toBe('suivi-modification') // pas encore parti
    await d.findAll('button').find((b) => b.text() === 'Annuler').trigger('click')
    expect(w.find('#suivi-texte').element.value).toBe('Texte changé') // rien perdu
    await w.find('header a.back').trigger('click')
    await flushPromises()
    await w.find('[role="alertdialog"]').findAll('button').find((b) => b.text() === 'Oui, quitter').trigger('click')
    await flushPromises()
    expect(w.find('#suivi-texte').exists()).toBe(false)
    expect(localStorage.length).toBe(0) // rien n'a été écrit dans le stockage local
    w.unmount()
  })

  it('sans modification, quitter ne demande rien', async () => {
    const w = await monter('#/bibliotheque/suivis')
    await w.findAll('button').find((b) => b.text().startsWith('✎ Modifier')).trigger('click')
    await flushPromises()
    await new Promise((r) => setTimeout(r, 50))
    await flushPromises()
    await w.find('header a.back').trigger('click')
    await flushPromises()
    expect(w.find('[role="alertdialog"]').exists()).toBe(false)
    w.unmount()
  })

  async function ouvrirSuivi() {
    const w = await monter('#/bibliotheque/suivis')
    await w.findAll('button').find((b) => b.text().startsWith('✎ Modifier')).trigger('click')
    await flushPromises()
    await new Promise((r) => setTimeout(r, 50))
    await flushPromises()
    return w
  }
  const retour = async (hash) => {
    location.hash = hash
    window.dispatchEvent(new Event('hashchange'))
    await flushPromises()
  }

  it('Retour du navigateur avec des changements : confirmation, Annuler garde tout, « Oui, quitter » vide', async () => {
    const w = await ouvrirSuivi()
    await w.find('#suivi-texte').setValue('Texte changé')
    await retour('#/bibliotheque/suivis')
    const d = w.find('[role="alertdialog"]')
    expect(d.text()).toContain('Quitter sans enregistrer ?')
    expect(w.find('#suivi-texte').element.value).toBe('Texte changé')
    expect(route.value).toBe('suivi-modification')
    expect(location.hash).toBe('#/suivi/modification')
    await d.findAll('button').find((b) => b.text() === 'Annuler').trigger('click')
    expect(w.find('[role="alertdialog"]').exists()).toBe(false)
    expect(w.find('#suivi-texte').element.value).toBe('Texte changé')
    await retour('#/bibliotheque/suivis')
    await w.find('[role="alertdialog"]').findAll('button').find((b) => b.text() === 'Oui, quitter').trigger('click')
    await flushPromises()
    await vi.waitFor(() => expect(route.value).toBe('bibliotheque-suivis'))
    expect(w.find('#suivi-texte').exists()).toBe(false)
    expect(edition.actif).toBe(false)
    expect(localStorage.length).toBe(0)
    expect(location.href).not.toContain('SECRETtoken')
    w.unmount()
  })

  it('vrai Retour : la garde ré-empile l\'écran, Annuler puis un second Retour redemande, « Oui, quitter » mène à la liste', async () => {
    const w = await ouvrirSuivi()
    const attendreHash = () => new Promise((r) => window.addEventListener('hashchange', r, { once: true }))
    const reculer = async () => {
      const p = attendreHash()
      history.back()
      await p
      await flushPromises()
    }
    await w.find('#suivi-texte').setValue('Texte changé')
    await reculer()
    expect(w.find('[role="alertdialog"]').text()).toContain('Quitter sans enregistrer ?')
    expect(location.hash).toBe('#/suivi/modification')
    await w.find('[role="alertdialog"]').findAll('button').find((b) => b.text() === 'Annuler').trigger('click')
    expect(w.find('[role="alertdialog"]').exists()).toBe(false)
    // L'entrée de la liste est conservée : un second Retour redéclenche la confirmation.
    await reculer()
    expect(w.find('[role="alertdialog"]').text()).toContain('Quitter sans enregistrer ?')
    expect(route.value).toBe('suivi-modification')
    await w.find('[role="alertdialog"]').findAll('button').find((b) => b.text() === 'Oui, quitter').trigger('click')
    await flushPromises()
    await vi.waitFor(() => expect(route.value).toBe('bibliotheque-suivis'))
    expect(location.hash).toBe('#/bibliotheque/suivis')
    w.unmount()
  })

  it('garde déclenchée par une adresse tapée, Annuler, puis « ‹ Retour » et « Oui, quitter » : on arrive sur la liste, pas sur l\'adresse tapée', async () => {
    const w = await ouvrirSuivi()
    await w.find('#suivi-texte').setValue('Texte changé')
    await retour('#/compte')
    expect(w.find('[role="alertdialog"]').text()).toContain('Quitter sans enregistrer ?')
    await w.find('[role="alertdialog"]').findAll('button').find((b) => b.text() === 'Annuler').trigger('click')
    expect(w.find('[role="alertdialog"]').exists()).toBe(false)
    await w.find('header a.back').trigger('click')
    await flushPromises()
    await w.find('[role="alertdialog"]').findAll('button').find((b) => b.text() === 'Oui, quitter').trigger('click')
    await flushPromises()
    await vi.waitFor(() => expect(route.value).toBe('bibliotheque-suivis'))
    expect(location.hash).toBe('#/bibliotheque/suivis')
    expect(location.hash).not.toBe('#/compte')
    w.unmount()
  })

  it('Retour puis « Oui, quitter » : on revient dans l\'historique, un nouveau Retour mène à l\'écran d\'avant la liste', async () => {
    const attendreHash = () => new Promise((r) => window.addEventListener('hashchange', r, { once: true }))
    const reculer = async () => {
      const p = attendreHash()
      history.back()
      await p
      await flushPromises()
    }
    const p = attendreHash()
    location.hash = '#/compte'
    await p
    const w = await ouvrirSuivi()
    await w.find('#suivi-texte').setValue('Texte changé')
    await reculer()
    await w.find('[role="alertdialog"]').findAll('button').find((b) => b.text() === 'Oui, quitter').trigger('click')
    await flushPromises()
    await vi.waitFor(() => expect(route.value).toBe('bibliotheque-suivis'))
    expect(w.find('#suivi-texte').exists()).toBe(false)
    expect(location.hash).toBe('#/bibliotheque/suivis')
    await reculer()
    await vi.waitFor(() => expect(location.hash).toBe('#/compte'))
    expect(route.value).toBe('compte')
    w.unmount()
  })

  it('Retour du navigateur sans modification : on quitte sans rien demander', async () => {
    const w = await ouvrirSuivi()
    await retour('#/bibliotheque/suivis')
    expect(w.find('[role="alertdialog"]').exists()).toBe(false)
    await vi.waitFor(() => expect(route.value).toBe('bibliotheque-suivis'))
    expect(w.find('#suivi-texte').exists()).toBe(false)
    w.unmount()
  })
})
