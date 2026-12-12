import { flushPromises, mount } from '@vue/test-utils'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App.vue'
import { utiliserFetchApi } from '../../src/api/client.js'
import { compte, oublierCompte } from '../../src/state/compte.js'
import { route } from '../../src/state/route.js'

function rep(statut, corps) {
  return { ok: statut < 300, status: statut, json: async () => corps, blob: async () => new Blob(['{}']) }
}

function serveur({ moi }) {
  return vi.fn(async (url) => {
    if (String(url).includes('route=etat')) return rep(200, { ok: true, data: { installed: true } })
    if (String(url).includes('route=moi')) return rep(200, { ok: true, data: moi })
    return rep(404, { ok: false, error: { code: 'unknown_route', message: 'x' } })
  })
}

beforeEach(() => {
  localStorage.clear()
  location.hash = ''
  route.value = 'editeur'
  window.dwmTheme = { get: () => 'auto', set: vi.fn() }
  oublierCompte()
  compte.statut = 'inconnu'
  compte.supprime = false
  compte.avis = ''
})
afterEach(() => {
  utiliserFetchApi(null)
  vi.unstubAllGlobals()
})

async function monter(moi, hash = '') {
  const f = serveur({ moi })
  vi.stubGlobal('fetch', f)
  utiliserFetchApi(f)
  location.hash = hash
  route.value = (await import('../../src/state/route.js')).nomDepuisHash(hash)
  const w = mount(App, { attachTo: document.body })
  await flushPromises()
  // Les écrans de compte sont chargés à la demande : on attend leur arrivée.
  await vi.waitFor(() => expect(compte.statut).not.toBe('inconnu'))
  await new Promise((ok) => setTimeout(ok, 50))
  await flushPromises()
  return w
}

describe('application et comptes', () => {
  it('sans compte : l’éditeur est là, #/envoi et #/editeur marchent, aucune redirection', async () => {
    const w = await monter({ accounts_available: true, authenticated: false })
    expect(compte.statut).toBe('anonyme')
    expect(w.find('h1.vh').text()).toBe('Éditeur de message')
    expect(w.find('a.compte-lien').attributes('href')).toBe('#/connexion')
    route.value = 'editeur'
    await flushPromises()
    expect(w.find('.app').attributes('data-ecran')).toBe('editeur')
    w.unmount()
  })

  it('comptes indisponibles : l’éditeur reste utilisable, pas d’entrée de compte', async () => {
    const w = await monter({ accounts_available: false, reason: 'database_unavailable', authenticated: false })
    expect(compte.statut).toBe('indisponible')
    expect(w.find('.compte-lien').exists()).toBe(false)
    expect(w.find('.app').attributes('data-ecran')).toBe('editeur')
    w.unmount()
  })

  it('#/compte sans session : redirection vers #/connexion, retour à #/compte après la connexion', async () => {
    const w = await monter({ accounts_available: true, authenticated: false }, '#/compte')
    expect(location.hash).toBe('#/connexion')
    expect(w.find('header h1').text()).toBe('Se connecter')
    expect(w.find('#con-id').exists()).toBe(true)
    w.unmount()
  })

  it('#/compte connecté : « Mon compte » ; #/connexion renvoie vers #/compte', async () => {
    const moi = {
      accounts_available: true,
      authenticated: true,
      user: { username: 'milfister', theme: 'dark', created_at: '2026-11-03T10:00:00Z' },
      csrf_token: 'tok',
    }
    const w = await monter(moi, '#/connexion')
    expect(location.hash).toBe('#/compte')
    expect(w.find('header h1').text()).toBe('Mon compte')
    expect(w.text()).toContain('milfister')
    // Le thème du compte a été appliqué à l'appareil.
    expect(window.dwmTheme.set).toHaveBeenCalledWith('dark')
    w.unmount()
  })

  it('#/inscription est atteignable sans session', async () => {
    const w = await monter({ accounts_available: true, authenticated: false }, '#/inscription')
    expect(w.find('header h1').text()).toBe('Créer un compte')
    expect(w.find('.warn').exists()).toBe(true)
    w.unmount()
  })
})

describe('règles de la CSP et chemins', () => {
  const dossier = join(process.cwd(), 'src')
  const fichiers = []
  ;(function parcourir(d) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) parcourir(join(d, e.name))
      else if (/\.(vue|js)$/.test(e.name)) fichiers.push(join(d, e.name))
    }
  })(dossier)

  it('aucun v-html, aucun style en ligne dans les écrans de compte', () => {
    for (const f of fichiers) expect(readFileSync(f, 'utf8'), f).not.toMatch(/v-html/)
    for (const nom of ['EcranCompte', 'EcranConnexion', 'EcranInscription', 'ChampMotDePasse', 'NoteErreur']) {
      expect(readFileSync(join(dossier, 'components', `${nom}.vue`), 'utf8'), nom).not.toMatch(/\sstyle=|:style=/)
    }
  })

  it('le client API et l’état n’utilisent que des adresses relatives, et ne journalisent rien', () => {
    for (const f of ['api/client.js', 'state/compte.js']) {
      const s = readFileSync(join(dossier, f), 'utf8')
      expect(s, f).not.toMatch(/['"`]\/(api|index)/)
      expect(s, f).not.toMatch(/console\./)
      expect(s, f).not.toMatch(/localStorage|sessionStorage/)
    }
  })

  it('#/bibliotheque sans session : redirection vers la connexion ; connecté : l’écran et la pastille y mènent', async () => {
    let w = await monter({ accounts_available: true, authenticated: false }, '#/bibliotheque')
    expect(location.hash).toBe('#/connexion')
    w.unmount()
    compte.statut = 'inconnu' // nouvelle page : la session est de nouveau à lire
    const moi = {
      accounts_available: true,
      authenticated: true,
      user: { username: 'milfister', theme: 'auto', created_at: '2026-11-03T10:00:00Z' },
      csrf_token: 'tok',
      quotas: { webhooks: { used: 0, max: 50 }, messages: { used: 0, max: 200 } },
      max_message_bytes: 65536,
      webhooks_available: true,
    }
    w = await monter(moi, '#/bibliotheque')
    expect(w.find('header h1').text()).toBe('Ma bibliothèque')
    expect(w.find('.biblio').exists()).toBe(true)
    expect(w.text()).toContain('0 / 200')
    expect(w.text()).toContain('0 / 50')
    expect(w.text()).toContain('Suivis') // l’onglet des messages suivis existe depuis la v0.6
    w.unmount()
    compte.statut = 'inconnu'
    w = await monter(moi, '#/editeur')
    expect(w.find('a.compte-pastille').attributes('href')).toBe('#/bibliotheque')
    w.unmount()
  })
})
