import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MESSAGE_RESEAU, adresse, appelApi, surNonAuthentifie, utiliserFetchApi, utiliserJeton } from '../../src/api/client.js'

function reponse(statut, corps) {
  return { ok: statut >= 200 && statut < 300, status: statut, json: async () => corps, blob: async () => new Blob([JSON.stringify(corps)]) }
}

beforeEach(() => {
  utiliserJeton(null)
  surNonAuthentifie(null)
})
afterEach(() => utiliserFetchApi(null))

describe('client API', () => {
  it('construit des adresses relatives, sans slash initial', () => {
    expect(adresse('moi')).toBe('api/index.php?route=moi')
    expect(adresse('message', { id: 12 })).toBe('api/index.php?route=message&id=12')
    expect(adresse('moi').startsWith('/')).toBe(false)
  })

  it('GET : relatif, cookies du même site, pas de corps ni de jeton', async () => {
    const f = vi.fn().mockResolvedValue(reponse(200, { ok: true, data: { a: 1 } }))
    utiliserFetchApi(f)
    utiliserJeton('abc')
    const r = await appelApi('moi')
    expect(r).toEqual({ ok: true, statut: 200, donnees: { a: 1 } })
    const [url, opt] = f.mock.calls[0]
    expect(url).toBe('api/index.php?route=moi')
    expect(opt.credentials).toBe('same-origin')
    expect(opt.cache).toBe('no-store')
    expect(opt.body).toBeUndefined()
    expect(opt.headers['X-CSRF-Token']).toBeUndefined()
  })

  it('POST : JSON et jeton CSRF', async () => {
    const f = vi.fn().mockResolvedValue(reponse(200, { ok: true, data: {} }))
    utiliserFetchApi(f)
    utiliserJeton('jeton-1')
    await appelApi('compte-theme', { methode: 'POST', corps: { theme: 'dark' } })
    const [, opt] = f.mock.calls[0]
    expect(opt.method).toBe('POST')
    expect(opt.headers['Content-Type']).toBe('application/json')
    expect(opt.headers['X-CSRF-Token']).toBe('jeton-1')
    expect(JSON.parse(opt.body)).toEqual({ theme: 'dark' })
  })

  it('POST sans jeton : pas d’en-tête, corps {} par défaut', async () => {
    const f = vi.fn().mockResolvedValue(reponse(200, { ok: true, data: {} }))
    utiliserFetchApi(f)
    await appelApi('compte-connexion', { methode: 'POST' })
    const [, opt] = f.mock.calls[0]
    expect(opt.headers['X-CSRF-Token']).toBeUndefined()
    expect(opt.body).toBe('{}')
  })

  it('erreur du serveur : message français, code et détails', async () => {
    const f = vi.fn().mockResolvedValue(
      reponse(401, { ok: false, error: { code: 'invalid_credentials', message: 'Identifiant ou mot de passe incorrect.', remaining_attempts: 2 } }),
    )
    utiliserFetchApi(f)
    const r = await appelApi('compte-connexion', { methode: 'POST', corps: {} })
    expect(r).toMatchObject({ ok: false, statut: 401, code: 'invalid_credentials', message: 'Identifiant ou mot de passe incorrect.' })
    expect(r.details).toEqual({ remaining_attempts: 2 })
  })

  it('réseau en panne : message générique', async () => {
    utiliserFetchApi(vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const r = await appelApi('moi')
    expect(r).toMatchObject({ ok: false, code: 'network', message: MESSAGE_RESEAU })
  })

  it('réponse illisible : message générique, pas de plantage', async () => {
    utiliserFetchApi(vi.fn().mockResolvedValue({ ok: false, status: 502, json: async () => { throw new Error('html') } }))
    const r = await appelApi('moi')
    expect(r.ok).toBe(false)
    expect(r.message).toMatch(/erreur est survenue/)
  })

  it('403 csrf_failed : recharge « moi » puis rejoue UNE fois avec le nouveau jeton', async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(reponse(403, { ok: false, error: { code: 'csrf_failed', message: 'La page a expiré.' } }))
      .mockResolvedValueOnce(reponse(200, { ok: true, data: { authenticated: true, csrf_token: 'neuf' } }))
      .mockResolvedValueOnce(reponse(200, { ok: true, data: { theme: 'dark' } }))
    utiliserFetchApi(f)
    utiliserJeton('vieux')
    const r = await appelApi('compte-theme', { methode: 'POST', corps: { theme: 'dark' } })
    expect(r.ok).toBe(true)
    expect(f).toHaveBeenCalledTimes(3)
    expect(f.mock.calls[1][0]).toBe('api/index.php?route=moi')
    expect(f.mock.calls[2][1].headers['X-CSRF-Token']).toBe('neuf')
  })

  it('403 csrf_failed deux fois : on s’arrête, une seule relance', async () => {
    const csrf = reponse(403, { ok: false, error: { code: 'csrf_failed', message: 'Expiré.' } })
    const f = vi
      .fn()
      .mockResolvedValueOnce(csrf)
      .mockResolvedValueOnce(reponse(200, { ok: true, data: { csrf_token: 'x' } }))
      .mockResolvedValueOnce(csrf)
    utiliserFetchApi(f)
    const r = await appelApi('compte-theme', { methode: 'POST', corps: {} })
    expect(r.code).toBe('csrf_failed')
    expect(f).toHaveBeenCalledTimes(3)
  })

  it('401 not_authenticated prévient l’état ; un mauvais mot de passe (401) non', async () => {
    const surFin = vi.fn()
    surNonAuthentifie(surFin)
    utiliserFetchApi(vi.fn().mockResolvedValue(reponse(401, { ok: false, error: { code: 'wrong_password', message: 'Le mot de passe actuel est incorrect.' } })))
    await appelApi('compte-mot-de-passe', { methode: 'POST', corps: {} })
    expect(surFin).not.toHaveBeenCalled()
    utiliserFetchApi(vi.fn().mockResolvedValue(reponse(401, { ok: false, error: { code: 'not_authenticated', message: 'Votre session a pris fin. Reconnectez-vous.' } })))
    await appelApi('webhooks')
    expect(surFin).toHaveBeenCalledTimes(1)
  })

  it('brut : renvoie le fichier en Blob', async () => {
    utiliserFetchApi(vi.fn().mockResolvedValue(reponse(200, { format: 'x' })))
    const r = await appelApi('compte-export', { methode: 'POST', brut: true })
    expect(r.ok).toBe(true)
    expect(r.donnees).toBeInstanceOf(Blob)
  })
})
