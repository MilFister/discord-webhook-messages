import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { utiliserFetchApi, utiliserJeton } from '../../src/api/client.js'
import { CLE_BROUILLON } from '../../src/state/brouillon.js'
import { oublierCompte } from '../../src/state/compte.js'
import { aDesModifications, corpsAEnvoyer, edition, etatSuivi, fermerEdition, marquerEnregistre, ouvrirEdition } from '../../src/state/modificationSuivi.js'
import { message } from '../../src/state/message.js'
import { chargerSuivis, declarerSuivi, lienDuSuivi, noterVerification, oublier, renommerSuivi, retirerSuivi, suivis } from '../../src/state/suivis.js'

const rep = (statut, corps) => ({ ok: statut < 300, status: statut, json: async () => corps })
const ok = (data, statut = 200) => rep(statut, { ok: true, data })
const suivi = (id, name, extra = {}) => ({ id, name, webhook: { id: 3, name: 'Annonces', hint: 'a1b2' }, message_id: '1203947561820336615', thread_id: null, last_checked_at: null, created_at: 'x', updated_at: 'x', ...extra })
const LIEN = 'https://discord.com/api/webhooks/1203947561820330099/SECRETtoken_abc'

let f
beforeEach(() => {
  f = vi.fn()
  utiliserFetchApi(f)
  utiliserJeton('csrf-1')
  oublier()
  fermerEdition()
  localStorage.clear()
})
afterEach(() => utiliserFetchApi(null))

describe('client des routes de suivi', () => {
  it('liste et quota, triés par nom', async () => {
    f.mockResolvedValue(ok({ suivis: [suivi(2, 'Zèbre'), suivi(1, 'abeille')], quota: { used: 2, max: 100 } }))
    expect((await chargerSuivis()).ok).toBe(true)
    expect(f.mock.calls[0][0]).toBe('api/index.php?route=suivis')
    expect(suivis.liste.map((s) => s.name)).toEqual(['abeille', 'Zèbre'])
    expect(suivis.quota).toEqual({ used: 2, max: 100 })
    expect(suivis.charge).toBe(true)
  })

  it('erreur de chargement : message du serveur', async () => {
    f.mockResolvedValue(rep(503, { ok: false, error: { code: 'db', message: 'Base indisponible.' } }))
    expect(await chargerSuivis()).toMatchObject({ ok: false, message: 'Base indisponible.' })
    expect(suivis.erreur).toBe('Base indisponible.')
  })

  it('déclaration avec webhook enregistré : POST JSON avec CSRF, identifiants en chaînes', async () => {
    f.mockResolvedValue(ok({ suivi: suivi(7, 'Règlement'), quota: { used: 1, max: 100 }, webhook: { id: 3 }, webhook_created: false }, 201))
    const r = await declarerSuivi({ nom: 'Règlement', messageId: '1203947561820336615', threadId: '1203947561820332216', verifie: true, webhook: { id: 3 } })
    expect(r).toMatchObject({ ok: true, webhookCree: false })
    const [url, opt] = f.mock.calls[0]
    expect(url).toBe('api/index.php?route=suivi-ajout')
    expect(opt.method).toBe('POST')
    expect(opt.headers['X-CSRF-Token']).toBe('csrf-1')
    expect(JSON.parse(opt.body)).toEqual({ name: 'Règlement', message_id: '1203947561820336615', thread_id: '1203947561820332216', verified: true, webhook_id: 3 })
    expect(suivis.liste).toHaveLength(1)
    expect(suivis.quota.used).toBe(1)
  })

  it('déclaration avec lien collé : webhook_url envoyé, lien non gardé', async () => {
    f.mockResolvedValue(ok({ suivi: suivi(8, 'X'), quota: { used: 1, max: 100 }, webhook: { id: 9 }, webhook_created: true }, 201))
    const r = await declarerSuivi({ nom: 'X', messageId: '1203947561820336615', webhook: { url: LIEN, nom: 'Forge Bot' } })
    expect(r.webhookCree).toBe(true)
    const corps = JSON.parse(f.mock.calls[0][1].body)
    expect(corps).toMatchObject({ webhook_url: LIEN, webhook_name: 'Forge Bot', verified: false })
    expect(corps).not.toHaveProperty('webhook_id')
    expect(corps).not.toHaveProperty('thread_id')
    expect(JSON.stringify(suivis)).not.toContain('SECRETtoken')
  })

  it('déclaration refusée : code et message du serveur', async () => {
    f.mockResolvedValue(rep(409, { ok: false, error: { code: 'tracked_exists', message: 'Déjà suivi.', existing: { id: 1, name: 'A' } } }))
    expect(await declarerSuivi({ nom: 'A', messageId: '1203947561820336615', webhook: { id: 3 } })).toMatchObject({ ok: false, code: 'tracked_exists', details: { existing: { id: 1, name: 'A' } } })
  })

  it('renommage, vérification et retrait mettent la liste à jour', async () => {
    suivis.liste = [suivi(1, 'A'), suivi(2, 'B')]
    f.mockResolvedValueOnce(ok({ suivi: suivi(1, 'Z') }))
    await renommerSuivi(1, 'Z')
    expect(suivis.liste.map((s) => s.name)).toEqual(['B', 'Z'])
    f.mockResolvedValueOnce(ok({ suivi: suivi(2, 'B', { last_checked_at: '2026-12-12T08:12:00Z' }) }))
    await noterVerification(2)
    expect(JSON.parse(f.mock.calls[1][1].body)).toEqual({ id: 2 }) // jamais de date envoyée par le client
    expect(suivis.liste.find((s) => s.id === 2).last_checked_at).toBe('2026-12-12T08:12:00Z')
    f.mockResolvedValueOnce(ok({ removed: true, quota: { used: 1, max: 100 } }))
    await retirerSuivi(1)
    expect(suivis.liste.map((s) => s.id)).toEqual([2])
    expect(suivis.quota.used).toBe(1)
  })

  it('le lien du webhook est renvoyé sans être gardé : ni état, ni localStorage, ni adresse', async () => {
    f.mockResolvedValue(ok({ url: LIEN, message_id: '1203947561820336615', thread_id: null }))
    const hashAvant = window.location.hash
    const r = await lienDuSuivi(7)
    expect(r).toEqual({ ok: true, url: LIEN, messageId: '1203947561820336615', threadId: null })
    expect(f.mock.calls[0][0]).toBe('api/index.php?route=suivi-lien')
    expect(f.mock.calls[0][0]).not.toContain('SECRET')
    expect(JSON.stringify(suivis)).not.toContain('SECRETtoken')
    for (let i = 0; i < localStorage.length; i++) expect(localStorage.getItem(localStorage.key(i))).not.toContain('SECRETtoken')
    expect(window.location.hash).toBe(hashAvant)
    expect(window.location.href).not.toContain('SECRET')
  })

  it('lien : erreur du serveur transmise (webhook supprimé)', async () => {
    f.mockResolvedValue(rep(409, { ok: false, error: { code: 'tracked_webhook_missing', message: 'Webhook supprimé.' } }))
    expect(await lienDuSuivi(7)).toMatchObject({ ok: false, code: 'tracked_webhook_missing' })
  })

  it('oublier le compte vide la liste', async () => {
    suivis.liste = [suivi(1, 'A')]
    suivis.quota = { used: 1, max: 100 }
    oublierCompte()
    expect(suivis.liste).toEqual([])
    expect(suivis.quota).toBeNull()
  })
})

describe('édition d’un message suivi : état séparé', () => {
  const messageDiscord = () => ({
    webhook_id: '1203947561820330099', content: 'Texte suivi', author: { id: '1203947561820330099', username: 'Annonces', avatar: null },
    embeds: [{ type: 'rich', title: 'Titre', color: 255 }], attachments: [{ id: '1', filename: 'a.png', size: 1, content_type: 'image/png' }],
  })

  it('ne touche ni au brouillon, ni à dwm.ouvert, ni au message de l’éditeur', () => {
    message.content = 'Mon brouillon'
    const brouillon = JSON.stringify({ v: 3, content: 'Mon brouillon' })
    localStorage.setItem(CLE_BROUILLON, brouillon)
    localStorage.setItem('dwm.ouvert', '{"v":1,"id":1,"nom":"X"}')
    const avant = JSON.stringify(message)

    expect(ouvrirEdition({ id: 7, name: 'Règlement' }, messageDiscord()).ok).toBe(true)
    expect(etatSuivi.content).toBe('Texte suivi')
    etatSuivi.content = 'Modifié'
    etatSuivi.embeds[0].title = 'Autre'
    expect(corpsAEnvoyer().content).toBe('Modifié')
    marquerEnregistre()
    fermerEdition()

    expect(localStorage.getItem(CLE_BROUILLON)).toBe(brouillon)
    expect(localStorage.getItem('dwm.ouvert')).toBe('{"v":1,"id":1,"nom":"X"}')
    expect(JSON.stringify(message)).toBe(avant)
    expect(message.content).toBe('Mon brouillon')
    message.content = ''
  })

  it('n’écrit rien dans le stockage local', () => {
    ouvrirEdition({ id: 7, name: 'R' }, messageDiscord())
    etatSuivi.content = 'x'
    expect(localStorage.length).toBe(0)
  })

  it('suit les modifications, garde nom/avatar/pièces en lecture seule', () => {
    ouvrirEdition({ id: 7, name: 'Règlement' }, messageDiscord())
    expect(aDesModifications()).toBe(false)
    expect(edition).toMatchObject({ actif: true, suiviId: 7, nom: 'Règlement' })
    expect(edition.identite.nom).toBe('Annonces')
    expect(edition.piecesJointes).toHaveLength(1)
    etatSuivi.content = 'autre'
    expect(aDesModifications()).toBe(true)
    marquerEnregistre()
    expect(aDesModifications()).toBe(false)
    expect(Object.keys(corpsAEnvoyer()).sort()).toEqual(['allowed_mentions', 'content', 'embeds'])
  })

  it('refuse un message à composants v2 sans changer l’état', () => {
    expect(ouvrirEdition({ id: 1, name: 'A' }, { ...messageDiscord(), flags: 32768 })).toMatchObject({ ok: false, erreur: 'nonModifiable' })
    expect(edition.actif).toBe(false)
  })
})
