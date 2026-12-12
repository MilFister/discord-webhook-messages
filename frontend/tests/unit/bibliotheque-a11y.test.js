// Accessibilité de la bibliothèque et de l'enregistrement d'un message : focus, erreurs reliées aux champs, aria-disabled.
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { utiliserFetchApi } from '../../src/api/client.js'
import ChoixWebhook from '../../src/components/ChoixWebhook.vue'
import EcranBibliotheque from '../../src/components/EcranBibliotheque.vue'
import EcranCompte from '../../src/components/EcranCompte.vue'
import EnregistrerMessage from '../../src/components/EnregistrerMessage.vue'
import { bibliotheque, utiliserFetchBibliotheque } from '../../src/state/bibliotheque.js'
import { compte, oublierCompte } from '../../src/state/compte.js'
import { viderFichiers } from '../../src/state/fichiers.js'
import { message, reinitialiser } from '../../src/state/message.js'
import { route } from '../../src/state/route.js'

globalThis.__APP_VERSION__ = 'test'
const ici = dirname(fileURLToPath(import.meta.url))

const rep = (statut, corps) => ({ ok: statut < 300, status: statut, headers: { get: () => null }, json: async () => corps })
const ok = (data) => rep(200, { ok: true, data })
const ko = (statut, code, texte) => rep(statut, { ok: false, error: { code, message: texte } })
const MSG = (id, nom) => ({ id, name: nom, embed_count: 0, size_bytes: 400, created_at: '2026-11-03T10:00:00Z', updated_at: '2026-11-03T10:00:00Z' })
const WH = (id, nom, hint) => ({ id, name: nom, hint, created_at: '2026-11-03T10:00:00Z', updated_at: '2026-11-03T10:00:00Z' })

let serveur
function installerApi(routes = {}) {
  serveur = routes
  utiliserFetchApi(
    vi.fn(async (url, opts) => {
      const route = new URL(url, 'http://localhost/').searchParams.get('route')
      const appel = { route, corps: opts.body ? JSON.parse(opts.body) : null }
      const r = serveur[route]
      if (!r) return ko(404, 'unknown_route', 'Route inconnue.')
      return typeof r === 'function' ? r(appel) : r
    }),
  )
}
const LISTES = (messages = [], webhooks = []) => ({
  messages: ok({ messages, quota: { used: messages.length, max: 200 }, max_size_bytes: 65536 }),
  webhooks: ok({ webhooks, quota: { used: webhooks.length, max: 50 } }),
})
function connecter() {
  compte.statut = 'connecte'
  compte.utilisateur = { username: 'milfister', theme: 'auto', created_at: '2026-11-03T10:00:00Z' }
  compte.quotas = { webhooks: { used: 0, max: 50 }, messages: { used: 0, max: 200 } }
  compte.maxOctets = 65536
  compte.webhooksDisponibles = true
}
// Une promesse qu'on résout à la main : garde une requête « en cours » le temps de vérifier l'état de la page.
function enAttente() {
  let fin
  const p = new Promise((r) => (fin = r))
  return { p, fin }
}
const bouton = (w, debut) => w.findAll('button').find((b) => b.text().startsWith(debut))

beforeEach(() => {
  localStorage.clear()
  location.hash = ''
  window.dwmTheme = { get: () => 'auto', set: vi.fn() }
  utiliserFetchApi(null)
  utiliserFetchBibliotheque(null)
  oublierCompte()
  reinitialiser()
  viderFichiers()
  compte.statut = 'anonyme'
  compte.avis = ''
  route.value = 'bibliotheque'
})
afterEach(() => {
  utiliserFetchApi(null)
  utiliserFetchBibliotheque(null)
  document.body.innerHTML = ''
})

describe('bibliothèque : panneaux Renommer et Supprimer', () => {
  async function monter(messages, webhooks = [], ecran = 'bibliotheque') {
    connecter()
    installerApi({ ...LISTES(messages, webhooks), 'message-renommage': (a) => ok({ message: MSG(a.corps.id, a.corps.name) }), 'webhook-renommage': (a) => ok({ webhook: WH(a.corps.id, a.corps.name, 'a1b2') }) })
    route.value = ecran
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    return w
  }

  it('« Supprimer » (message) : le focus va sur la boîte de confirmation, qui est focalisable', async () => {
    const w = await monter([MSG(3, 'Règlement')])
    await bouton(w, '🗑 Supprimer').trigger('click')
    await flushPromises()
    const dialogue = document.querySelector('[role="alertdialog"]')
    expect(dialogue.getAttribute('tabindex')).toBe('-1')
    expect(document.activeElement).toBe(dialogue)
    expect(dialogue.getAttribute('aria-label')).toContain('Règlement')
    w.unmount()
  })

  it('« Supprimer » (webhook) : le focus va sur la boîte de confirmation', async () => {
    const w = await monter([], [WH(1, 'Annonces', 'a1b2')], 'bibliotheque-webhooks')
    await bouton(w, '🗑 Supprimer').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(document.querySelector('[role="alertdialog"]'))
    w.unmount()
  })

  it('« Renommer » : le focus va toujours sur le champ', async () => {
    const w = await monter([MSG(3, 'Règlement')])
    await bouton(w, 'Renommer').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(document.getElementById('nom-m-3'))
    w.unmount()
  })

  it.each([
    ['message', 'Renommer', 'bibliotheque', [MSG(3, 'Règlement')], []],
    ['message', '🗑 Supprimer', 'bibliotheque', [MSG(3, 'Règlement')], []],
    ['webhook', 'Renommer', 'bibliotheque-webhooks', [], [WH(1, 'Annonces', 'a1b2')]],
    ['webhook', '🗑 Supprimer', 'bibliotheque-webhooks', [], [WH(1, 'Annonces', 'a1b2')]],
  ])('« Annuler » (%s, %s) rend le focus au bouton qui a ouvert le panneau', async (_genre, libelle, ecran, messages, webhooks) => {
    const w = await monter(messages, webhooks, ecran)
    const declencheur = bouton(w, libelle)
    await declencheur.trigger('click')
    await flushPromises()
    expect(document.querySelector('.pnl')).not.toBeNull()
    await bouton(w, 'Annuler').trigger('click')
    await flushPromises()
    expect(document.querySelector('.pnl')).toBeNull()
    expect(document.activeElement).toBe(declencheur.element)
    expect(declencheur.attributes('aria-expanded')).toBe('false')
    w.unmount()
  })

  it('« Annuler » d’un panneau ne rend pas le focus à un autre message de la liste', async () => {
    const w = await monter([MSG(3, 'Règlement'), MSG(4, 'Annonce')])
    const renommer = w.findAll('button').filter((b) => b.text().startsWith('Renommer'))
    await renommer[1].trigger('click')
    await flushPromises()
    await bouton(w, 'Annuler').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(renommer[1].element)
    w.unmount()
  })

  it('renommage réussi d’un webhook : le focus va sur le titre de la liste', async () => {
    const w = await monter([], [WH(1, 'Annonces', 'a1b2')], 'bibliotheque-webhooks')
    await bouton(w, 'Renommer').trigger('click')
    await w.find('#nom-w-1').setValue('Annonces v2')
    await w.find('form.pnl').trigger('submit')
    await flushPromises()
    const titre = document.getElementById('t-webhooks')
    expect(w.find('h3').text()).toBe('Annonces v2')
    expect(document.activeElement).toBe(titre)
    expect(titre.getAttribute('tabindex')).toBe('-1')
    expect(w.find('[role="status"]').text()).toContain('Webhook renommé en « Annonces v2 »')
    w.unmount()
  })

  it('renommage réussi d’un message : le focus va aussi sur le titre de la liste', async () => {
    const w = await monter([MSG(3, 'Règlement')])
    await bouton(w, 'Renommer').trigger('click')
    await w.find('#nom-m-3').setValue('Règlement v2')
    await w.find('form.pnl').trigger('submit')
    await flushPromises()
    expect(document.activeElement).toBe(document.getElementById('t-messages'))
    w.unmount()
  })

  it.each([
    ['message', 'bibliotheque', [MSG(3, 'Règlement')], [], 'nom-m-3', 'err-nom-m-3'],
    ['webhook', 'bibliotheque-webhooks', [], [WH(1, 'Annonces', 'a1b2')], 'nom-w-1', 'err-nom-w-1'],
  ])('nom vide (%s) : l’erreur est dans le panneau et reliée au champ', async (_g, ecran, messages, webhooks, idChamp, idErreur) => {
    const w = await monter(messages, webhooks, ecran)
    await bouton(w, 'Renommer').trigger('click')
    const champ = w.find(`#${idChamp}`)
    expect(champ.attributes('aria-invalid')).toBeUndefined()
    expect(champ.attributes('aria-describedby')).toBeUndefined()
    await champ.setValue('   ')
    await w.find('form.pnl').trigger('submit')
    await flushPromises()
    const erreur = w.find(`form.pnl #${idErreur}`)
    expect(erreur.exists()).toBe(true)
    expect(erreur.attributes('role')).toBe('alert')
    expect(erreur.text()).toContain('Donnez un nom de 1 à 80 caractères.')
    expect(champ.attributes('aria-invalid')).toBe('true')
    expect(champ.attributes('aria-describedby')).toBe(idErreur)
    // Pas de doublon en haut de l'écran.
    expect(w.findAll('[role="alert"]')).toHaveLength(1)
    // Fermer puis rouvrir : l'erreur ne revient pas.
    await bouton(w, 'Annuler').trigger('click')
    await bouton(w, 'Renommer').trigger('click')
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(w.find(`#${idChamp}`).attributes('aria-invalid')).toBeUndefined()
    w.unmount()
  })

  it('erreur du serveur au renommage : dans le panneau, le panneau reste ouvert', async () => {
    connecter()
    installerApi({ ...LISTES([MSG(3, 'Règlement')]), 'message-renommage': ko(409, 'conflict', 'Ce nom est déjà pris.') })
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    await bouton(w, 'Renommer').trigger('click')
    await w.find('#nom-m-3').setValue('Autre')
    await w.find('form.pnl').trigger('submit')
    await flushPromises()
    expect(w.find('form.pnl [role="alert"]').text()).toContain('Ce nom est déjà pris.')
    expect(w.find('#nom-m-3').attributes('aria-invalid')).toBe('true')
    expect(w.findAll('[role="alert"]')).toHaveLength(1)
    w.unmount()
  })
})

describe('bibliothèque : erreurs de « Ajouter un webhook »', () => {
  const ID = '123456789012345678'
  const LIEN = `https://discord.com/api/webhooks/${ID}/${'a'.repeat(68)}`
  const ouvrirAjout = async (routes = {}, discord = async () => rep(200, { id: ID, name: 'Forge Bot' })) => {
    connecter()
    installerApi({ ...LISTES(), ...routes })
    utiliserFetchBibliotheque(discord)
    route.value = 'bibliotheque-webhooks'
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    await bouton(w, '＋ Ajouter un webhook').trigger('click')
    return w
  }
  const soumettre = async (w, lien) => {
    await w.find('#webhook-lien').setValue(lien)
    await w.find('form.pnl').trigger('submit')
    await flushPromises()
  }
  const quota = 'Vous avez atteint 50 webhooks enregistrés. Supprimez-en un pour en ajouter un autre.'

  it.each([
    ['lien invalide', 'https://exemple.fr/pas-un-webhook', undefined, '/api/webhooks/'],
    ['webhook supprimé', LIEN, async () => rep(404, {}), 'n’existe plus'],
    ['déjà enregistré', LIEN, undefined, 'déjà', { 'webhook-ajout': ko(409, 'duplicate', 'Ce webhook est déjà enregistré.') }],
    ['quota de 50', LIEN, undefined, 'atteint 50 webhooks', { 'webhook-ajout': ko(409, 'quota_exceeded', quota) }],
    ['clé indisponible', LIEN, undefined, 'clé de chiffrement', { 'webhook-ajout': ko(503, 'encryption_key_missing', 'Les webhooks enregistrés sont indisponibles : la clé de chiffrement manque.') }],
  ])('%s : erreur sous le champ du lien, reliée par aria-invalid et aria-describedby, focus sur le champ', async (_n, lien, discord, extrait, routes) => {
    const w = await ouvrirAjout(routes, discord)
    const champ = w.find('#webhook-lien')
    expect(champ.attributes('aria-invalid')).toBeUndefined()
    expect(champ.attributes('aria-describedby')).toBe('webhook-aide')
    await soumettre(w, lien)
    const erreur = w.find('form.pnl #err-webhook-lien')
    expect(erreur.exists()).toBe(true)
    expect(erreur.attributes('role')).toBe('alert')
    expect(erreur.text()).toContain(extrait)
    expect(champ.attributes('aria-invalid')).toBe('true')
    expect(champ.attributes('aria-describedby')).toBe('err-webhook-lien webhook-aide')
    expect(document.getElementById('webhook-aide')).not.toBeNull()
    // L'erreur suit le champ dans le formulaire et il n'y a pas de doublon en haut de l'écran.
    const f = w.find('form.pnl').element
    expect(f.querySelector('#webhook-lien').compareDocumentPosition(f.querySelector('#err-webhook-lien')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(w.findAll('[role="alert"]')).toHaveLength(1)
    expect(document.activeElement).toBe(champ.element)
    w.unmount()
  })

  it('l’erreur disparaît à la fermeture du panneau et à la nouvelle tentative', async () => {
    const w = await ouvrirAjout({ 'webhook-ajout': ok({ webhook: WH(5, 'Général', 'a1b2'), quota: { used: 1, max: 50 } }) })
    await soumettre(w, 'n’importe quoi')
    expect(w.find('#err-webhook-lien').exists()).toBe(true)
    await soumettre(w, LIEN) // seconde tentative réussie
    expect(w.find('#err-webhook-lien').exists()).toBe(false)
    expect(w.find('#webhook-lien').exists()).toBe(false)
    await bouton(w, '＋ Ajouter un webhook').trigger('click')
    expect(w.find('#err-webhook-lien').exists()).toBe(false)
    expect(w.find('#webhook-lien').attributes('aria-invalid')).toBeUndefined()
    await soumettre(w, 'encore faux')
    await bouton(w, '＋ Ajouter un webhook').trigger('click') // referme
    await bouton(w, '＋ Ajouter un webhook').trigger('click') // rouvre
    expect(w.find('[role="alert"]').exists()).toBe(false)
    w.unmount()
  })
})

describe('bibliothèque : aria-disabled au lieu de disabled', () => {
  it('« ＋ Ajouter un webhook » sans clé : aria-disabled, focalisable, relié à l’explication, sans effet', async () => {
    connecter()
    compte.webhooksDisponibles = false
    installerApi(LISTES())
    route.value = 'bibliotheque-webhooks'
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    const b = bouton(w, '＋ Ajouter un webhook')
    expect(b.attributes('disabled')).toBeUndefined()
    expect(b.attributes('aria-disabled')).toBe('true')
    b.element.focus()
    expect(document.activeElement).toBe(b.element)
    for (const id of b.attributes('aria-describedby').split(' ')) expect(document.getElementById(id)).not.toBeNull()
    expect(document.getElementById('webhook-ajout-aide').textContent).toContain('clé de chiffrement')
    await b.trigger('click')
    expect(w.find('form.pnl').exists()).toBe(false)
    expect(b.attributes('aria-expanded')).toBe('false')
    w.unmount()
  })

  it('« Ouvrir » et « Dupliquer » : le focus reste sur le bouton pendant le traitement, un second clic est ignoré', async () => {
    connecter()
    const duplication = enAttente()
    let nDup = 0
    installerApi({
      ...LISTES([MSG(3, 'Règlement')]),
      'message-duplication': () => {
        nDup++
        return duplication.p
      },
    })
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    const dupliquer = bouton(w, '⧉ Dupliquer')
    const ouvrir = bouton(w, '✎ Ouvrir')
    dupliquer.element.focus()
    await dupliquer.trigger('click')
    expect(dupliquer.attributes('disabled')).toBeUndefined()
    expect(dupliquer.attributes('aria-disabled')).toBe('true')
    expect(ouvrir.attributes('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(dupliquer.element)
    await dupliquer.trigger('click')
    await ouvrir.trigger('click')
    expect(nDup).toBe(1)
    duplication.fin(ok({ message: MSG(9, 'Règlement (copie)'), quota: { used: 2, max: 200 } }))
    await flushPromises()
    expect(document.activeElement).toBe(dupliquer.element)
    expect(dupliquer.attributes('aria-disabled')).toBeUndefined()
    w.unmount()
  })

  it('« Ouvrir » : le focus reste sur le bouton pendant le chargement du message', async () => {
    connecter()
    const chargement = enAttente()
    installerApi({ ...LISTES([MSG(3, 'Règlement')]), message: () => chargement.p })
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    const ouvrir = bouton(w, '✎ Ouvrir')
    ouvrir.element.focus()
    await ouvrir.trigger('click')
    expect(ouvrir.attributes('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(ouvrir.element)
    chargement.fin(ko(404, 'not_found', 'Introuvable.'))
    await flushPromises()
    expect(ouvrir.attributes('aria-disabled')).toBeUndefined()
    w.unmount()
  })

  it('suppression en cours : « Oui, supprimer » garde le focus et ne se déclenche qu’une fois', async () => {
    connecter()
    const suppression = enAttente()
    let n = 0
    installerApi({
      ...LISTES([MSG(3, 'Règlement')]),
      'message-suppression': () => {
        n++
        return suppression.p
      },
    })
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    await bouton(w, '🗑 Supprimer').trigger('click')
    const oui = bouton(w, 'Oui, supprimer')
    oui.element.focus()
    await oui.trigger('click')
    await oui.trigger('click')
    expect(n).toBe(1)
    expect(oui.attributes('disabled')).toBeUndefined()
    expect(document.activeElement).toBe(oui.element)
    suppression.fin(ok({ deleted: true, quota: { used: 0, max: 200 } }))
    await flushPromises()
    w.unmount()
  })
})

describe('choix de webhook enregistré indisponible', () => {
  it('les options grisées restent désactivées et reliées au bandeau', () => {
    connecter()
    compte.webhooksDisponibles = false
    bibliotheque.webhooks = [WH(1, 'Annonces', 'a1b2')]
    const w = mount(ChoixWebhook, { attachTo: document.body })
    const radios = w.findAll('input[type="radio"]')
    expect(radios[0].attributes('disabled')).toBeDefined()
    expect(radios[1].attributes('disabled')).toBeUndefined()
    expect(w.findAll('label.opt')).toHaveLength(2)
    w.unmount()
  })
})

describe('feuille de styles : choix de webhook désactivés', () => {
  it('un style visuel distinct (pas seulement la couleur) existe pour .opt avec une entrée désactivée', async () => {
    const css = readFileSync(resolve(ici, '../../src/styles/bibliotheque.css'), 'utf8')
    const regle = css.match(/\.opt:has\(input:disabled\)\s*\{([^}]*)\}/)
    expect(regle).not.toBeNull()
    expect(regle[1]).toMatch(/border-style:\s*dashed/)
    expect(regle[1]).toMatch(/cursor:\s*not-allowed/)
    expect(regle[1]).toContain('var(--sf2)')
    expect(css).toMatch(/forced-colors[\s\S]*GrayText/)
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/) // aucune couleur en dur
  })
})

describe('EnregistrerMessage : accessibilité', () => {
  function monterEnreg() {
    connecter()
    message.content = 'Bonjour'
    return mount(EnregistrerMessage, { attachTo: document.body })
  }

  it('nom vide : l’erreur est reliée au champ (aria-invalid, aria-describedby), l’aide reste lue', async () => {
    installerApi({})
    const w = monterEnreg()
    await bouton(w, '💾 Enregistrer dans ma bibliothèque').trigger('click')
    const champ = w.find('#enreg-nom')
    expect(champ.attributes('aria-invalid')).toBeUndefined()
    expect(champ.attributes('aria-describedby')).toBe('enreg-aide')
    await champ.setValue('  ')
    await w.find('form.pnl').trigger('submit')
    await flushPromises()
    const erreur = w.find('#enreg-erreur')
    expect(erreur.attributes('role')).toBe('alert')
    expect(erreur.text()).toContain('Donnez un nom de 1 à 80 caractères.')
    expect(champ.attributes('aria-invalid')).toBe('true')
    expect(champ.attributes('aria-describedby').split(' ')).toEqual(['enreg-aide', 'enreg-erreur'])
    w.unmount()
  })

  it('l’erreur du serveur à l’enregistrement du nom est aussi reliée au champ', async () => {
    installerApi({ 'message-creation': ko(422, 'invalid', 'Message trop lourd.') })
    const w = monterEnreg()
    await bouton(w, '💾 Enregistrer dans ma bibliothèque').trigger('click')
    await w.find('#enreg-nom').setValue('Mon nom')
    await w.find('form.pnl').trigger('submit')
    await flushPromises()
    expect(w.find('#enreg-erreur').text()).toContain('Message trop lourd.')
    expect(w.find('#enreg-nom').attributes('aria-invalid')).toBe('true')
    w.unmount()
  })

  it('une erreur d’« Enregistrer » (hors champ) n’invalide pas le champ du nom', async () => {
    installerApi({ 'message-modification': ko(500, 'server', 'Échec de l’enregistrement.') })
    bibliotheque.ouvert = { id: 7, nom: 'Règlement', empreinte: 'ancienne' }
    const w = monterEnreg()
    await bouton(w, '💾 Enregistrer').trigger('click')
    await flushPromises()
    expect(w.find('#enreg-erreur').exists()).toBe(true)
    await bouton(w, 'Enregistrer comme nouveau').trigger('click')
    expect(w.find('#enreg-nom').attributes('aria-invalid')).toBeUndefined()
    expect(w.find('#enreg-nom').attributes('aria-describedby')).toBe('enreg-aide')
    w.unmount()
  })

  it('après l’enregistrement sous un nom, le focus va sur le message de réussite', async () => {
    installerApi({ 'message-creation': ok({ message: MSG(5, 'Mon nom'), quota: { used: 1, max: 200 } }) })
    const w = monterEnreg()
    await bouton(w, '💾 Enregistrer dans ma bibliothèque').trigger('click')
    await w.find('#enreg-nom').setValue('Mon nom')
    await w.find('form.pnl').trigger('submit')
    await flushPromises()
    const reussite = document.querySelector('.note.ok')
    expect(reussite.textContent).toContain('Message enregistré sous « Mon nom »')
    expect(reussite.getAttribute('tabindex')).toBe('-1')
    expect(document.activeElement).toBe(reussite)
    expect(w.find('form.pnl').exists()).toBe(false)
    w.unmount()
  })

  it('après « Enregistrer » d’un message ouvert, le focus va sur le message de réussite', async () => {
    installerApi({ 'message-modification': ok({ message: MSG(7, 'Règlement') }) })
    bibliotheque.ouvert = { id: 7, nom: 'Règlement', empreinte: 'ancienne' }
    const w = monterEnreg()
    const b = bouton(w, '💾 Enregistrer')
    b.element.focus()
    await b.trigger('click')
    await flushPromises()
    const reussite = document.querySelector('.note.ok')
    expect(reussite.textContent).toContain('Modifications enregistrées.')
    expect(document.activeElement).toBe(reussite)
    w.unmount()
  })

  it('pendant la requête : les boutons sont aria-disabled (pas disabled), le focus ne se perd pas', async () => {
    const attente = enAttente()
    installerApi({ 'message-modification': () => attente.p })
    bibliotheque.ouvert = { id: 7, nom: 'Règlement', empreinte: 'ancienne' }
    const w = monterEnreg()
    const sauver = bouton(w, '💾 Enregistrer')
    sauver.element.focus()
    await sauver.trigger('click')
    expect(sauver.attributes('disabled')).toBeUndefined()
    expect(sauver.attributes('aria-disabled')).toBe('true')
    expect(bouton(w, 'Enregistrer comme nouveau').attributes('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(sauver.element)
    attente.fin(ok({ message: MSG(7, 'Règlement') }))
    await flushPromises()
    w.unmount()
  })
})

describe('EcranCompte : déconnexion avec modifications non enregistrées', () => {
  it('« Annuler » (bouton ou Échap) rend le focus au bouton « Se déconnecter »', async () => {
    connecter()
    route.value = 'compte'
    bibliotheque.ouvert = { id: 7, nom: 'Règlement', empreinte: 'ancienne' }
    message.content = 'Bonjour'
    const w = mount(EcranCompte, { attachTo: document.body })
    const seDeconnecter = w.findAll('button').find((b) => b.text().startsWith('Se déconnecter'))
    seDeconnecter.element.focus()
    await seDeconnecter.trigger('click')
    await flushPromises()
    const dialogue = document.querySelector('.dlg')
    expect(dialogue).not.toBeNull()
    expect(document.activeElement.textContent).toBe('Annuler')
    document.activeElement.click()
    await flushPromises()
    expect(document.querySelector('.dlg')).toBeNull()
    expect(document.activeElement).toBe(seDeconnecter.element)
    // Échap : même retour du focus.
    await seDeconnecter.trigger('click')
    await flushPromises()
    document.querySelector('.dlg').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(document.querySelector('.dlg')).toBeNull()
    expect(document.activeElement).toBe(seDeconnecter.element)
    w.unmount()
  })
})
