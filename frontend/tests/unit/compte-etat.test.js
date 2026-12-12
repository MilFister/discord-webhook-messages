import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { utiliserFetchApi, utiliserJeton } from '../../src/api/client.js'
import {
  MESSAGE_SESSION_FINIE,
  chargerSession,
  choisirTheme,
  compte,
  connecter,
  deconnecter,
  exporter,
  inscrire,
  minutesRestantes,
  oublierCompte,
  supprimerCompte,
} from '../../src/state/compte.js'

const script = readFileSync(resolve(process.cwd(), 'static/theme-init.js'), 'utf8')

function rep(statut, corps) {
  return { ok: statut < 300, status: statut, json: async () => corps, blob: async () => new Blob(['{}']) }
}
const moiConnecte = (theme = 'auto') => ({
  ok: true,
  data: {
    accounts_available: true,
    authenticated: true,
    user: { username: 'milfister', theme, created_at: '2026-11-03T10:00:00Z' },
    csrf_token: 'tok',
    quotas: { webhooks: { used: 0, max: 50 }, messages: { used: 0, max: 200 } },
    max_message_bytes: 65536,
    webhooks_available: true,
  },
})

beforeEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  window.matchMedia = () => ({ matches: false, addEventListener() {} })
  new Function(script)() // installe window.dwmTheme, comme dans la page
  oublierCompte()
  compte.statut = 'inconnu'
  compte.avis = ''
  compte.supprime = false
})
afterEach(() => utiliserFetchApi(null))

describe('état du compte', () => {
  it('commence « inconnu » puis passe « anonyme » sans session', async () => {
    expect(compte.statut).toBe('inconnu')
    utiliserFetchApi(vi.fn().mockResolvedValue(rep(200, { ok: true, data: { accounts_available: true, authenticated: false } })))
    await chargerSession()
    expect(compte.statut).toBe('anonyme')
    expect(compte.utilisateur).toBeNull()
  })

  it('session ouverte : identifiant, quotas et jeton', async () => {
    const f = vi.fn().mockResolvedValueOnce(rep(200, moiConnecte())).mockResolvedValueOnce(rep(200, { ok: true, data: { theme: 'dark' } }))
    utiliserFetchApi(f)
    await chargerSession()
    expect(compte.statut).toBe('connecte')
    expect(compte.utilisateur.username).toBe('milfister')
    expect(compte.webhooksDisponibles).toBe(true)
    await choisirTheme('dark')
    expect(f.mock.calls[1][1].headers['X-CSRF-Token']).toBe('tok')
  })

  it('comptes indisponibles ou réseau coupé : l’éditeur n’est pas bloqué', async () => {
    utiliserFetchApi(vi.fn().mockResolvedValue(rep(200, { ok: true, data: { accounts_available: false, reason: 'not_installed', authenticated: false } })))
    await chargerSession()
    expect(compte.statut).toBe('indisponible')
    utiliserFetchApi(vi.fn().mockRejectedValue(new Error('off')))
    await expect(chargerSession()).resolves.toBe('indisponible')
  })

  it('un 401 en cours de route efface le compte et garde un avis', async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(rep(200, moiConnecte()))
      .mockResolvedValueOnce(rep(401, { ok: false, error: { code: 'not_authenticated', message: MESSAGE_SESSION_FINIE } }))
    utiliserFetchApi(f)
    await chargerSession()
    await choisirTheme('dark')
    expect(compte.statut).toBe('anonyme')
    expect(compte.utilisateur).toBeNull()
    expect(compte.avis).toBe(MESSAGE_SESSION_FINIE)
  })

  it('connexion et inscription : appels corrects (honeypot, thème de l’appareil)', async () => {
    window.dwmTheme.set('dark')
    const f = vi.fn().mockResolvedValue(rep(201, moiConnecte('dark')))
    utiliserFetchApi(f)
    await inscrire({ username: 'milfister', password: 'abcdefghij', acceptation: true, piege: '' })
    expect(f.mock.calls[0][0]).toBe('api/index.php?route=compte-inscription')
    expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({
      username: 'milfister',
      password: 'abcdefghij',
      accept_terms: true,
      theme: 'dark',
      honeypot: '',
    })
    expect(compte.statut).toBe('connecte')
    await connecter({ username: 'milfister', password: 'abcdefghij' })
    expect(f.mock.calls[1][0]).toBe('api/index.php?route=compte-connexion')
  })

  it('déconnexion : l’appareil oublie le compte même si le réseau tombe, et garde dwm.theme', async () => {
    utiliserFetchApi(vi.fn().mockResolvedValueOnce(rep(200, moiConnecte('dark'))).mockRejectedValueOnce(new Error('off')))
    await chargerSession()
    await deconnecter()
    expect(compte.statut).toBe('anonyme')
    expect(compte.utilisateur).toBeNull()
    expect(localStorage.getItem('dwm.theme')).toBe('dark')
  })

  it('suppression : état anonyme et marque l’écran de fin ; mauvais mot de passe : rien ne change', async () => {
    utiliserFetchApi(
      vi
        .fn()
        .mockResolvedValueOnce(rep(200, moiConnecte()))
        .mockResolvedValueOnce(rep(401, { ok: false, error: { code: 'wrong_password', message: 'Le mot de passe actuel est incorrect.' } }))
        .mockResolvedValueOnce(rep(200, { ok: true, data: { deleted: true } })),
    )
    await chargerSession()
    const raté = await supprimerCompte({ password: 'faux' })
    expect(raté.ok).toBe(false)
    expect(compte.statut).toBe('connecte')
    await supprimerCompte({ password: 'bon' })
    expect(compte.statut).toBe('anonyme')
    expect(compte.supprime).toBe(true)
  })

  it('export : télécharge un fichier via un lien temporaire libéré aussitôt', async () => {
    utiliserFetchApi(vi.fn().mockResolvedValueOnce(rep(200, moiConnecte())).mockResolvedValueOnce(rep(200, { format: 'x' })))
    await chargerSession()
    URL.createObjectURL = vi.fn(() => 'blob:test')
    URL.revokeObjectURL = vi.fn()
    let telecharge = null
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      telecharge = this.download
    })
    const r = await exporter()
    await new Promise((ok) => setTimeout(ok, 5))
    expect(r.ok).toBe(true)
    expect(telecharge).toMatch(/^mes-donnees-milfister-\d{4}-\d{2}-\d{2}\.json$/)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test')
    clic.mockRestore()
  })

  it('minutesRestantes : délai arrondi au-dessus, au moins 1', () => {
    const t = Date.parse('2026-12-12T18:42:00Z')
    expect(minutesRestantes('2026-12-12T18:57:00Z', t)).toBe(15)
    expect(minutesRestantes('2026-12-12T18:42:10Z', t)).toBe(1)
    expect(minutesRestantes('2026-12-12T18:00:00Z', t)).toBe(1)
  })
})

describe('thème lié au compte', () => {
  it('la connexion applique le thème du compte et le recopie dans dwm.theme', async () => {
    expect(localStorage.getItem('dwm.theme')).toBeNull()
    utiliserFetchApi(vi.fn().mockResolvedValue(rep(200, moiConnecte('dark'))))
    await connecter({ username: 'milfister', password: 'abcdefghij' })
    expect(localStorage.getItem('dwm.theme')).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('le thème « auto » du compte efface dwm.theme sur un appareil resté en sombre', async () => {
    window.dwmTheme.set('dark')
    utiliserFetchApi(vi.fn().mockResolvedValue(rep(200, moiConnecte('auto'))))
    await chargerSession()
    expect(localStorage.getItem('dwm.theme')).toBeNull()
    expect(document.documentElement.getAttribute('data-theme-choice')).toBe('auto')
  })

  it('un changement connecté est enregistré dans le compte (POST compte-theme)', async () => {
    const f = vi.fn().mockResolvedValueOnce(rep(200, moiConnecte())).mockResolvedValueOnce(rep(200, { ok: true, data: { theme: 'light' } }))
    utiliserFetchApi(f)
    await chargerSession()
    await choisirTheme('light')
    expect(f.mock.calls[1][0]).toBe('api/index.php?route=compte-theme')
    expect(JSON.parse(f.mock.calls[1][1].body)).toEqual({ theme: 'light' })
    expect(localStorage.getItem('dwm.theme')).toBe('light')
    expect(compte.utilisateur.theme).toBe('light')
  })

  it('échec d’enregistrement : thème gardé sur l’appareil, note discrète', async () => {
    utiliserFetchApi(
      vi.fn().mockResolvedValueOnce(rep(200, moiConnecte())).mockResolvedValueOnce(rep(500, { ok: false, error: { code: 'internal_error', message: 'Erreur.' } })),
    )
    await chargerSession()
    await choisirTheme('dark')
    expect(localStorage.getItem('dwm.theme')).toBe('dark')
    expect(compte.themeNonEnregistre).toBe(true)
  })

  it('sans compte : aucun appel réseau, comportement inchangé', async () => {
    const f = vi.fn()
    utiliserFetchApi(f)
    compte.statut = 'anonyme'
    await choisirTheme('dark')
    expect(f).not.toHaveBeenCalled()
    expect(localStorage.getItem('dwm.theme')).toBe('dark')
  })
})
