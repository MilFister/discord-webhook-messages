// Écrans des messages suivis (lot 6) : liste, déclaration, modification sur place, retrait de la liste.
// Les appels à notre API et à Discord sont simulés ; on vérifie ce que la personne voit ET ce qui part sur le réseau.
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { utiliserFetchApi, utiliserJeton } from '../../src/api/client.js'
import EcranBibliotheque from '../../src/components/EcranBibliotheque.vue'
import EcranModificationSuivi from '../../src/components/EcranModificationSuivi.vue'
import OngletSuivis from '../../src/components/OngletSuivis.vue'
import { bibliotheque } from '../../src/state/bibliotheque.js'
import { compte, oublierCompte } from '../../src/state/compte.js'
import { declaration, reinitialiserDeclaration } from '../../src/state/declarationSuivi.js'
import { message } from '../../src/state/message.js'
import { CLE_BROUILLON } from '../../src/state/brouillon.js'
import { destination } from '../../src/state/destination.js'
import { aDesModifications, edition, etatSuivi, fermerSuivi, ouvrirSuivi } from '../../src/state/modificationSuivi.js'
import { route } from '../../src/state/route.js'
import { chargerSuivis, suivis } from '../../src/state/suivis.js'

globalThis.__APP_VERSION__ = 'test'

const WID = '1203947561820330099'
const TOKEN = 'SECRETtoken_abc'
const LIEN = `https://discord.com/api/webhooks/${WID}/${TOKEN}`
const MID = '1203947561820334821'
const TID = '1203947561820332216'

const repApi = (statut, corps) => ({ ok: statut < 300, status: statut, headers: { get: () => null }, json: async () => corps })
const ok = (data, statut = 200) => repApi(statut, { ok: true, data })
const ko = (statut, code, texte) => repApi(statut, { ok: false, error: { code, message: texte } })
const repDiscord = (statut, corps = {}) => ({ ok: statut >= 200 && statut < 300, status: statut, headers: { get: () => null }, json: async () => corps })

const suivi = (id, name, extra = {}) => ({
  id, name, webhook: { id: 3, name: 'Annonces', hint: 'a1b2' }, message_id: MID, thread_id: null,
  last_checked_at: '2026-12-12T08:12:00Z', created_at: '2026-12-10T17:20:00Z', updated_at: '2026-12-10T17:20:00Z', ...extra,
})
const messageDiscord = (extra = {}) => ({
  id: MID, webhook_id: WID, flags: 0, timestamp: '2026-12-03T19:05:00+00:00', edited_timestamp: null,
  content: '📜 Règlement du serveur',
  embeds: [{ type: 'rich', title: 'Dernière mise à jour', description: 'Règlement mis à jour', color: 0x2563b8 }],
  attachments: [{ id: '1111111111111111111', filename: 'reglement.pdf', size: 300000, content_type: 'application/pdf' }],
  author: { id: WID, username: 'Forge Bot', avatar: null },
  ...extra,
})

let appelsApi
let appelsDiscord
let reponseDiscord // (url, options) => réponse
let routesApi

function installer({ liste = [suivi(7, 'Règlement')], quota = { used: liste.length, max: 100 }, webhooks = [] } = {}) {
  appelsApi = []
  appelsDiscord = []
  reponseDiscord = () => repDiscord(200, messageDiscord())
  routesApi = {
    suivis: () => ok({ suivis: liste, quota }),
    webhooks: () => ok({ webhooks, quota: { used: webhooks.length, max: 50 } }),
    messages: () => ok({ messages: [], quota: { used: 0, max: 200 }, max_size_bytes: 65536 }),
    'suivi-lien': () => ok({ url: LIEN, message_id: MID, thread_id: null }),
    'suivi-verification': (a) => ok({ suivi: suivi(a.corps.id, 'Règlement') }),
    'webhook-lien': () => ok({ url: LIEN }),
  }
  utiliserFetchApi(
    vi.fn(async (url, opts) => {
      const nom = new URL(url, 'http://localhost/').searchParams.get('route')
      const appel = { route: nom, methode: opts.method, corps: opts.body ? JSON.parse(opts.body) : null }
      appelsApi.push(appel)
      const r = routesApi[nom]
      return r ? r(appel) : ko(404, 'unknown_route', 'Route inconnue.')
    }),
  )
  globalThis.fetch = vi.fn(async (url, opts = {}) => {
    appelsDiscord.push({ url: String(url), methode: opts.method, corps: opts.body ? JSON.parse(opts.body) : null })
    return reponseDiscord(String(url), opts)
  })
}
function connecter() {
  compte.statut = 'connecte'
  compte.utilisateur = { username: 'milfister', theme: 'auto', created_at: '2026-11-03T10:00:00Z' }
  compte.quotas = { webhooks: { used: 0, max: 50 }, messages: { used: 0, max: 200 } }
  compte.maxOctets = 65536
  compte.webhooksDisponibles = true
}
const texteBoutons = (w) => [...w.findAll('button, a.btn')].map((b) => b.text())
const bouton = (w, debut) => w.findAll('button, a.btn').find((b) => b.text().startsWith(debut))
const MOTS_INTERDITS = /Envoyer|Renvoyer|Dupliquer|Supprimer|Nouveau message|Ouvrir dans l’éditeur|Enregistrer dans ma bibliothèque/i

beforeEach(() => {
  localStorage.clear()
  location.hash = ''
  window.dwmTheme = { get: () => 'auto', set: vi.fn() }
  utiliserJeton('csrf-1')
  oublierCompte()
  fermerSuivi()
  reinitialiserDeclaration()
  connecter()
  installer()
})
afterEach(() => {
  utiliserFetchApi(null)
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

/* ───────────────────────── La liste ───────────────────────── */

describe('onglet « Suivis » : la liste', () => {
  async function monterListe(liste, options = {}) {
    installer({ liste, ...options })
    await chargerSuivis()
    const w = mount(OngletSuivis, { attachTo: document.body })
    await flushPromises()
    return w
  }

  it('compteur « n / 100 », encadré « on peut seulement modifier », cartes et actions de la maquette', async () => {
    const w = await monterListe([
      suivi(1, 'Règlement'),
      suivi(2, 'Horaires du serveur', { message_id: '1203947561820337730', thread_id: TID, webhook: { id: 4, name: 'Événements', hint: '9f3c' } }),
      suivi(3, 'Planning tournoi', { message_id: '1203947561820330958', thread_id: '1203947561820330958', last_checked_at: null }),
    ])
    const t = w.text()
    expect(t).toContain('Messages suivis')
    expect(t).toContain('3 / 100')
    expect(t).toContain('Sur un message suivi, on peut seulement modifier.')
    expect(t).toContain('Webhook « Annonces »')
    expect(t).toContain('…4821')
    expect(t).toContain('dans un fil')
    expect(t).toContain('fil …2216')
    expect(t).toContain('post de forum')
    expect(t).toContain('post …0958')
    expect(t).toContain('Dernière vérification : ')
    expect(t).toContain('Jamais vérifié')
    expect(w.findAll('button').filter((b) => b.text().startsWith('✎ Modifier'))).toHaveLength(3)
    expect(w.findAll('button').filter((b) => b.text().startsWith('Renommer'))).toHaveLength(3)
    expect(w.findAll('button').filter((b) => b.text().startsWith('Retirer de la liste'))).toHaveLength(3)
    expect(w.text()).toContain('Retirer ne supprime rien sur Discord : le message reste en place.')
    w.unmount()
  })

  it('aucun bouton ni lien de renvoi, d’envoi, de duplication ou de suppression sur Discord', async () => {
    const w = await monterListe([suivi(1, 'Règlement')])
    for (const t of texteBoutons(w)) expect(t).not.toMatch(MOTS_INTERDITS)
    expect(w.findAll('a').filter((a) => /envoi|dupliquer/i.test(a.attributes('href') || ''))).toHaveLength(0)
    w.unmount()
  })

  it('« Retirer de la liste » : la confirmation dit que le message reste sur Discord, et Discord n’est jamais appelé', async () => {
    const w = await monterListe([suivi(1, 'Règlement'), suivi(2, 'Horaires')])
    const carte = w.findAll('article').find((a) => a.text().includes('Règlement'))
    await carte.findAll('button').find((b) => b.text().startsWith('Retirer de la liste')).trigger('click')
    await flushPromises()
    const dialogue = w.find('[role="alertdialog"]')
    expect(dialogue.text()).toContain('Retirer « Règlement » de la liste ?')
    expect(dialogue.text()).toContain('reste en place sur Discord')
    expect(dialogue.text()).toContain('rien n’y est supprimé ni modifié')
    expect(appelsApi.filter((a) => a.route === 'suivi-retrait')).toHaveLength(0) // pas avant la confirmation
    routesApi['suivi-retrait'] = () => ok({ removed: true, quota: { used: 1, max: 100 } })
    await dialogue.findAll('button').find((b) => b.text() === 'Oui, retirer de la liste').trigger('click')
    await flushPromises()
    expect(appelsApi.filter((a) => a.route === 'suivi-retrait')).toEqual([{ route: 'suivi-retrait', methode: 'POST', corps: { id: 1 } }])
    expect(appelsDiscord).toHaveLength(0)
    expect(suivis.liste.map((s) => s.name)).toEqual(['Horaires'])
    expect(w.text()).toContain('1 / 100')
    w.unmount()
  })

  it('« Annuler » ne retire rien', async () => {
    const w = await monterListe([suivi(1, 'Règlement')])
    await bouton(w, 'Retirer de la liste').trigger('click')
    await bouton(w, 'Annuler').trigger('click')
    expect(w.find('[role="alertdialog"]').exists()).toBe(false)
    expect(appelsApi.filter((a) => a.route === 'suivi-retrait')).toHaveLength(0)
    expect(suivis.liste).toHaveLength(1)
    w.unmount()
  })

  it('« Renommer » appelle seulement notre API', async () => {
    const w = await monterListe([suivi(1, 'Règlement')])
    routesApi['suivi-renommage'] = (a) => ok({ suivi: suivi(a.corps.id, a.corps.name) })
    await bouton(w, 'Renommer').trigger('click')
    await w.find('input[id^="suivi-nom-"]').setValue('Règles')
    await w.find('form.pnl').trigger('submit')
    await flushPromises()
    expect(appelsApi.find((a) => a.route === 'suivi-renommage').corps).toEqual({ id: 1, name: 'Règles' })
    expect(appelsDiscord).toHaveLength(0)
    expect(suivis.liste[0].name).toBe('Règles')
    w.unmount()
  })

  it('après un renommage réussi, le focus revient sur « Renommer » de la même carte et l’annonce est lue', async () => {
    const w = await monterListe([suivi(1, 'Règlement'), suivi(2, 'Horaires')])
    routesApi['suivi-renommage'] = (a) => ok({ suivi: suivi(a.corps.id, a.corps.name) })
    const carte = w.findAll('article').find((a) => a.text().includes('Horaires'))
    await carte.findAll('button').find((b) => b.text().startsWith('Renommer')).trigger('click')
    await carte.find('input[id^="suivi-nom-"]').setValue('Planning')
    await carte.find('form.pnl').trigger('submit')
    await flushPromises()
    expect(document.activeElement).toBe(document.querySelector("[data-ouvre='suivi-renommer-2']"))
    expect(document.activeElement.textContent).toContain('Renommer')
    expect(carte.find('form.pnl').exists()).toBe(false)
    expect(w.find('[role="status"]').text()).toBe('Message suivi renommé en « Planning ».')
    w.unmount()
  })

  it('quota atteint : compteur, explication et bouton de vérification grisé', async () => {
    const w = await monterListe([suivi(1, 'Règlement')], { quota: { used: 100, max: 100 } })
    expect(w.text()).toContain('100 / 100')
    expect(w.text()).toContain('100 / 100 messages suivis.')
    expect(w.text()).toContain('Rien ne sera supprimé sur Discord.')
    const verifier = bouton(w, 'Vérifier le message')
    expect(verifier.attributes('aria-disabled')).toBe('true')
    expect(w.text()).toContain('Le bouton se réactive dès qu’une place se libère.')
    w.unmount()
  })

  it('une erreur d’ouverture (message supprimé) grise « Modifier » et propose de retirer le suivi', async () => {
    const w = await monterListe([suivi(1, 'Règlement')])
    reponseDiscord = () => repDiscord(404, { code: 10008, message: 'Unknown Message' })
    await ouvrirSuivi(1)
    await flushPromises()
    expect(suivis.erreursOuverture[1].titre).toBe('Message introuvable ou supprimé.')
    expect(w.text()).toContain('Vous pouvez le retirer de la liste.')
    const modifier = bouton(w, '✎ Modifier')
    expect(modifier.attributes('aria-disabled')).toBe('true')
    const avant = appelsDiscord.length
    await modifier.trigger('click')
    expect(appelsDiscord.length).toBe(avant)
    w.unmount()
  })

  it('un suivi dont le webhook a été supprimé du site ne peut plus être modifié', async () => {
    const w = await monterListe([suivi(1, 'Règlement', { webhook: null })])
    expect(w.text()).toContain('Webhook supprimé')
    expect(bouton(w, '✎ Modifier').attributes('aria-disabled')).toBe('true')
    w.unmount()
  })

  it('dans la bibliothèque : l’onglet « Suivis » existe, avec le résumé dans « Messages »', async () => {
    installer({ liste: [suivi(1, 'Règlement')] })
    route.value = 'bibliotheque'
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    expect(w.find('nav.biblio-onglets').text()).toMatch(/Messages\s*Suivis\s*Webhooks\s*Compte/)
    expect(w.text()).toContain('Gérer les messages suivis ›')
    expect(w.text()).toContain('1 / 100')
    w.unmount()
    route.value = 'bibliotheque-suivis'
    const w2 = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    expect(w2.find('nav.biblio-onglets a[aria-current="page"]').text()).toBe('Suivis')
    expect(w2.text()).toContain('Sur un message suivi, on peut seulement modifier.')
    w2.unmount()
  })

  it('suppression d’un webhook : la phrase sur les messages suivis rattachés', async () => {
    installer({ liste: [suivi(1, 'Règlement', { webhook: { id: 3, name: 'Annonces', hint: 'a1b2' } })], webhooks: [{ id: 3, name: 'Annonces', hint: 'a1b2', created_at: 'x', updated_at: 'x' }] })
    route.value = 'bibliotheque-webhooks'
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    await bouton(w, '🗑 Supprimer').trigger('click')
    expect(w.find('[role="alertdialog"]').text()).toContain('1 message suivi (« Règlement ») ne pourra plus être modifié.')
    w.unmount()
  })
})

/* ───────────────────────── La déclaration ───────────────────────── */

describe('déclaration d’un message suivi', () => {
  async function monter({ webhooks = [{ id: 3, name: 'Annonces', hint: 'a1b2' }], quota } = {}) {
    installer({ liste: [], webhooks, quota })
    bibliotheque.webhooks = webhooks
    bibliotheque.webhooksCharges = true
    await chargerSuivis()
    const w = mount(OngletSuivis, { attachTo: document.body })
    await flushPromises()
    return w
  }
  // GET webhook (nom, salon, serveur) puis GET message.
  function discordOk(message = messageDiscord(), salon = '1190000000000000001') {
    reponseDiscord = (url) =>
      url.includes('/messages/') ? repDiscord(200, message) : repDiscord(200, { id: WID, name: 'Annonces', channel_id: salon, guild_id: '1184000000000000001', avatar: null })
  }
  async function remplir(w, { nom = 'Liste des rôles', saisie = `https://discord.com/channels/1184000000000000001/1190000000000000001/${MID}` } = {}) {
    await w.find('#suivi-nom').setValue(nom)
    await w.find('#suivi-message').setValue(saisie)
  }

  it('lien collé : vérification auprès de Discord, puis aperçu à confirmer ; rien n’est enregistré avant', async () => {
    const w = await monter()
    discordOk()
    await remplir(w)
    expect(w.text()).toContain('Lien reconnu.')
    expect(w.text()).toContain('…4821')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(appelsDiscord.map((a) => a.methode)).toEqual(['GET', 'GET']) // webhook, message : lecture seulement
    expect(appelsDiscord[1].url).toContain(`/messages/${MID}`)
    expect(w.text()).toContain('C’est bien celui-ci ?')
    const titre = w.find('#decl-trouve')
    expect(titre.element.tagName).toBe('H3')
    expect(titre.attributes('tabindex')).toBe('-1')
    expect(w.find('section.sec[aria-labelledby="decl-trouve"]').exists()).toBe(true)
    expect(document.activeElement).toBe(titre.element) // le focus va au titre après « Vérifier le message »
    expect(w.text()).toContain('Message trouvé')
    expect(w.text()).toContain('posté par le webhook « Annonces »')
    expect(w.text()).toContain('Règlement du serveur') // aperçu
    expect(w.text()).toContain('Aperçu indicatif')
    expect(appelsApi.filter((a) => a.route === 'suivi-ajout')).toHaveLength(0)
    // « Oui, le suivre » : enregistre, marqué vérifié
    routesApi['suivi-ajout'] = (a) => ok({ suivi: suivi(9, a.corps.name), quota: { used: 1, max: 100 }, webhook: { id: 3, name: 'Annonces', hint: 'a1b2' }, webhook_created: false, webhooks_quota: { used: 1, max: 50 } }, 201)
    await bouton(w, 'Oui, le suivre').trigger('click')
    await flushPromises()
    const ajout = appelsApi.find((a) => a.route === 'suivi-ajout')
    expect(ajout.corps).toEqual({ name: 'Liste des rôles', message_id: MID, verified: true, webhook_id: 3 })
    expect(suivis.liste.map((s) => s.name)).toEqual(['Liste des rôles'])
    expect(w.text()).toContain('Message « Liste des rôles » ajouté à votre liste.')
    expect(appelsDiscord.every((a) => a.methode === 'GET')).toBe(true)
    w.unmount()
  })

  it('un lien du fil : le fil est déduit du lien et la mention « dans le fil … » apparaît', async () => {
    const w = await monter()
    discordOk(messageDiscord(), '1190000000000000001')
    await remplir(w, { saisie: `https://discord.com/channels/1184000000000000001/${TID}/${MID}` })
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(appelsDiscord[1].url).toContain(`thread_id=${TID}`)
    expect(w.text()).toContain('dans le fil …2216')
    w.unmount()
  })

  it('aria-describedby du champ du message ne référence que des éléments présents', async () => {
    const w = await monter()
    const refs = () => (w.find('#suivi-message').attributes('aria-describedby') || '').split(' ').filter(Boolean)
    expect(refs().length).toBeGreaterThan(0)
    for (const id of refs()) expect(w.find('#' + id).exists()).toBe(true)
    expect(refs()).not.toContain('suivi-message-ok')
    await w.find('#suivi-message').setValue(MID)
    expect(w.find('#suivi-message-ok').exists()).toBe(true)
    expect(refs()).toContain('suivi-message-ok')
    for (const id of refs()) expect(w.find('#' + id).exists()).toBe(true)
    w.unmount()
  })

  it('identifiant seul : le champ du fil apparaît ; « Non, changer » revient au formulaire sans rien écrire', async () => {
    const w = await monter()
    await w.find('#suivi-nom').setValue('Règlement')
    expect(w.find('#suivi-fil').exists()).toBe(false)
    await w.find('#suivi-message').setValue(MID)
    expect(w.find('#suivi-fil').exists()).toBe(true)
    expect(w.text()).toContain('Identifiant reconnu :')
    discordOk()
    await w.find('form').trigger('submit')
    await flushPromises()
    await bouton(w, 'Non, changer').trigger('click')
    await flushPromises()
    expect(w.find('#suivi-message').exists()).toBe(true)
    expect(appelsApi.filter((a) => a.route === 'suivi-ajout')).toHaveLength(0)
    w.unmount()
  })

  it('webhook collé à la main : le lien part dans suivi-ajout et l’ajout aux webhooks est annoncé', async () => {
    const w = await monter({ webhooks: [] })
    expect(w.find('#suivi-lien-webhook').exists()).toBe(true)
    discordOk()
    await remplir(w)
    await w.find('#suivi-lien-webhook').setValue(LIEN)
    await w.find('form').trigger('submit')
    await flushPromises()
    routesApi['suivi-ajout'] = (a) => ok({ suivi: suivi(9, a.corps.name), quota: { used: 1, max: 100 }, webhook: { id: 8, name: 'Annonces', hint: 'c_ab' }, webhook_created: true, webhooks_quota: { used: 1, max: 50 } }, 201)
    await bouton(w, 'Oui, le suivre').trigger('click')
    await flushPromises()
    expect(appelsApi.find((a) => a.route === 'suivi-ajout').corps).toMatchObject({ webhook_url: LIEN, webhook_name: 'Annonces', verified: true })
    expect(w.text()).toContain('Le webhook « Annonces » a été ajouté à vos webhooks enregistrés.')
    expect(w.find('#suivi-lien-webhook').exists() ? w.find('#suivi-lien-webhook').element.value : '').toBe('') // lien effacé
    w.unmount()
  })

  it('erreurs en français : lien non reconnu, nom manquant, message d’un autre auteur, message introuvable', async () => {
    const w = await monter()
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain('Donnez un nom de 1 à 80 caractères.')
    expect(w.text()).toContain('Collez le lien du message, ou son identifiant.')
    await remplir(w, { saisie: 'https://discord.com/channels/1184' })
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('#suivi-message-er').text()).toContain('Un lien de message Discord contient trois séries de chiffres.')
    expect(w.find('#suivi-message').attributes('aria-invalid')).toBe('true')
    expect(appelsDiscord).toHaveLength(0)

    await w.find('#suivi-message').setValue(MID)
    discordOk(messageDiscord({ webhook_id: '999999999999999999' }))
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('.note.er[role="alert"]').text()).toContain('Ce message n’a pas été envoyé par ce webhook.')

    reponseDiscord = (url) => (url.includes('/messages/') ? repDiscord(404, { code: 10008, message: 'Unknown Message' }) : repDiscord(200, { id: WID, name: 'Annonces', channel_id: '1190000000000000001', guild_id: '1184000000000000001' }))
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('.note.er[role="alert"]').text()).toContain('Message introuvable ou supprimé.')
    expect(appelsApi.filter((a) => a.route === 'suivi-ajout')).toHaveLength(0)
    w.unmount()
  })

  it('Discord injoignable : « Suivre sans vérification » avec verified à false', async () => {
    const w = await monter()
    await remplir(w, { saisie: MID })
    reponseDiscord = (url) => {
      if (url.includes('/messages/')) throw new TypeError('Failed to fetch')
      return repDiscord(200, { id: WID, name: 'Annonces', channel_id: '1190000000000000001', guild_id: '1184000000000000001' })
    }
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain('Discord ne répond pas.')
    routesApi['suivi-ajout'] = (a) => ok({ suivi: suivi(9, a.corps.name, { last_checked_at: null }), quota: { used: 1, max: 100 }, webhook: { id: 3, name: 'Annonces', hint: 'a1b2' }, webhook_created: false }, 201)
    await bouton(w, 'Suivre sans vérification').trigger('click')
    await flushPromises()
    expect(appelsApi.find((a) => a.route === 'suivi-ajout').corps.verified).toBe(false)
    w.unmount()
  })

  it('quota de suivis atteint côté serveur : le message du serveur est affiché', async () => {
    const w = await monter()
    discordOk()
    await remplir(w)
    await w.find('form').trigger('submit')
    await flushPromises()
    routesApi['suivi-ajout'] = () => ko(409, 'quota_exceeded', 'Vous suivez déjà 100 messages. Retirez-en un de la liste pour en suivre un nouveau : rien ne sera supprimé sur Discord.')
    await bouton(w, 'Oui, le suivre').trigger('click')
    await flushPromises()
    expect(w.find('.note.er').text()).toContain('Vous suivez déjà 100 messages.')
    expect(declaration.phase).toBe('trouve')
    w.unmount()
  })
})

/* ───────────────────────── La modification ───────────────────────── */

describe('écran de modification', () => {
  async function ouvrir(extra = {}) {
    installer({ liste: [suivi(7, 'Règlement')] })
    await chargerSuivis()
    const r = await ouvrirSuivi(7)
    const w = mount(EcranModificationSuivi, { attachTo: document.body })
    await flushPromises()
    return { w, r, ...extra }
  }

  it('recharge texte et embeds depuis Discord, avec nom et avatar en lecture seule', async () => {
    const { w, r } = await ouvrir()
    expect(r.ok).toBe(true)
    expect(appelsApi.map((a) => a.route)).toContain('suivi-lien')
    expect(appelsDiscord.map((a) => a.methode)).toEqual(['GET'])
    expect(w.find('#suivi-texte').element.value).toBe('📜 Règlement du serveur')
    expect(w.find('input[id$="-titre"]').element.value).toBe('Dernière mise à jour')
    expect(w.text()).toContain('Vous modifiez le message suivi « Règlement »')
    expect(w.text()).toContain('Contenu rechargé depuis Discord')
    expect(w.text()).toContain('↻ Recharger depuis Discord')
    expect(w.text()).toContain('reglement.pdf')
    expect(w.text()).toContain('conservée')
    w.unmount()
  })

  it('en mise en page large, un enregistrement bloqué donne le focus à la raison de la colonne d’aperçu', async () => {
    const { w } = await ouvrir()
    await w.find('#suivi-texte').setValue('x'.repeat(2001))
    await bouton(w, 'Enregistrer la modification').trigger('click')
    await flushPromises()
    expect(w.find('#why-suivi').text()).not.toBe('')
    expect(document.activeElement).toBe(w.find('#why-suivi').element)
    expect(w.find('[role="alertdialog"]').exists()).toBe(false)
    w.unmount()
  })

  it('nom et avatar ne sont pas modifiables', async () => {
    const { w } = await ouvrir()
    const nom = w.find('#suivi-nom-affiche')
    expect(nom.attributes('readonly')).toBeDefined()
    expect(nom.attributes('aria-readonly')).toBe('true')
    expect(nom.element.value).toBe('Forge Bot')
    nom.element.value = 'Pirate'
    await nom.trigger('input')
    expect(edition.identite.nom).toBe('Forge Bot')
    expect(w.text()).toContain('Lecture seule. Discord ne permet pas de changer le nom ni l’avatar')
    expect(w.find('#suivi-nom-affiche').element.closest('.lockrow').querySelector('input[type="file"], input[type="url"]')).toBeNull()
    w.unmount()
  })

  it('aucun bouton ni lien de renvoi, d’envoi, de duplication vers un envoi ou de suppression sur Discord', async () => {
    const { w } = await ouvrir()
    const interdits = texteBoutons(w).filter((t) => /Envoyer|Renvoyer|Supprimer sur Discord|Nouveau message|Ouvrir dans l’éditeur|dans ma bibliothèque/i.test(t))
    expect(interdits).toEqual([])
    // Les seuls « Dupliquer » sont ceux de l'édition d'un embed (copie DANS le message), jamais vers un envoi.
    for (const t of texteBoutons(w).filter((x) => /Dupliquer/.test(x))) expect(t).toMatch(/^⧉ Dupliquer/)
    expect(w.findAll('a').filter((a) => /#\/envoi/.test(a.attributes('href') || ''))).toHaveLength(0)
    // Pas de choix de webhook, de fichiers, ni d'options d'envoi.
    expect(w.text()).not.toContain('Où envoyer')
    expect(w.text()).not.toContain('Lien du webhook')
    expect(w.text()).not.toContain('Options d’envoi')
    expect(w.text()).not.toContain('Envoi silencieux')
    expect(w.text()).not.toContain('Publier dans un fil')
    expect(w.text()).not.toContain('Ajouter une photo ou un fichier')
    expect(w.text()).not.toContain('Empêcher @everyone')
    w.unmount()
  })

  it('le PATCH ne part qu’après la confirmation, qui rappelle le nom du suivi', async () => {
    const { w } = await ouvrir()
    await w.find('#suivi-texte').setValue('Nouveau règlement')
    expect(appelsDiscord.filter((a) => a.methode === 'PATCH')).toHaveLength(0)
    await bouton(w, 'Enregistrer la modification').trigger('click')
    await flushPromises()
    const dialogue = w.find('[role="alertdialog"]')
    expect(dialogue.text()).toContain('Modifier le message « Règlement » ?')
    expect(dialogue.text()).toContain('Texte du message modifié')
    expect(dialogue.text()).toContain('webhook « Annonces »')
    expect(dialogue.text()).toContain('Le nom, l’avatar et la pièce jointe ne changent pas.')
    expect(appelsDiscord.filter((a) => a.methode === 'PATCH')).toHaveLength(0) // toujours rien avant « Oui, modifier »
    await dialogue.findAll('button').find((b) => b.text() === 'Annuler').trigger('click')
    await flushPromises()
    expect(appelsDiscord.filter((a) => a.methode === 'PATCH')).toHaveLength(0)
    expect(w.find('[role="alertdialog"]').exists()).toBe(false)
    expect(etatSuivi.content).toBe('Nouveau règlement') // les changements sont gardés
    w.unmount()
  })

  it('« Oui, modifier » : relit Discord juste avant, puis PATCH à la même place avec le seul contenu permis', async () => {
    const { w } = await ouvrir()
    await w.find('#suivi-texte').setValue('Nouveau règlement')
    await bouton(w, 'Enregistrer la modification').trigger('click')
    await flushPromises()
    reponseDiscord = (url, opts) => repDiscord(200, messageDiscord(opts.method === 'PATCH' ? { content: 'Nouveau règlement', edited_timestamp: '2026-12-12T09:00:00+00:00' } : {}))
    await w.find('[role="alertdialog"]').findAll('button').find((b) => b.text() === 'Oui, modifier').trigger('click')
    await flushPromises()
    const methodes = appelsDiscord.map((a) => a.methode)
    expect(methodes).toEqual(['GET', 'GET', 'PATCH']) // ouverture, relecture avant l'écriture, modification
    const patch = appelsDiscord[2]
    expect(patch.url).toBe(`https://discord.com/api/v10/webhooks/${WID}/${TOKEN}/messages/${MID}`)
    expect(Object.keys(patch.corps).sort()).toEqual(['allowed_mentions', 'content', 'embeds'])
    expect(patch.corps.allowed_mentions).toEqual({ parse: [] })
    expect(patch.corps.content).toBe('Nouveau règlement')
    expect(appelsDiscord.every((a) => ['GET', 'PATCH'].includes(a.methode))).toBe(true)
    expect(w.text()).toContain('Message « Règlement » modifié sur Discord.')
    expect(w.text()).toContain('aucun nouveau message n’a été publié, et la pièce jointe est conservée')
    expect(w.text()).toContain('‹ Retour aux messages suivis')
    expect(w.text()).toContain('Continuer à modifier')
    expect(w.text()).toContain('(modifié)')
    expect(aDesModifications()).toBe(false)
    expect(appelsApi.filter((a) => a.route === 'suivi-verification').length).toBeGreaterThanOrEqual(2)
    w.unmount()
  })

  it('message modifié ailleurs entre-temps : rien n’est écrit, puis « Remplacer quand même »', async () => {
    const { w } = await ouvrir()
    await w.find('#suivi-texte').setValue('Ma version')
    await bouton(w, 'Enregistrer la modification').trigger('click')
    await flushPromises()
    reponseDiscord = (url, opts) => repDiscord(200, messageDiscord({ content: opts.method === 'PATCH' ? 'Ma version' : 'Quelqu’un d’autre a écrit ici' }))
    await w.find('[role="alertdialog"]').findAll('button').find((b) => b.text() === 'Oui, modifier').trigger('click')
    await flushPromises()
    expect(appelsDiscord.filter((a) => a.methode === 'PATCH')).toHaveLength(0)
    expect(w.text()).toContain('Ce message a changé sur Discord depuis que vous l’avez ouvert')
    expect(w.text()).toContain('Voir la version actuelle')
    await bouton(w, 'Remplacer quand même').trigger('click')
    await flushPromises()
    expect(appelsDiscord.filter((a) => a.methode === 'PATCH')).toHaveLength(1)
    expect(w.text()).toContain('modifié sur Discord.')
    w.unmount()
  })

  it('refus de Discord : message en français et changements gardés', async () => {
    const { w } = await ouvrir()
    await w.find('#suivi-texte').setValue('Mon texte')
    await bouton(w, 'Enregistrer la modification').trigger('click')
    await flushPromises()
    reponseDiscord = (url, opts) => (opts.method === 'PATCH' ? repDiscord(404, { code: 10008, message: 'Unknown Message' }) : repDiscord(200, messageDiscord()))
    await w.find('[role="alertdialog"]').findAll('button').find((b) => b.text() === 'Oui, modifier').trigger('click')
    await flushPromises()
    const alerte = w.find('.note.er[role="alert"]')
    expect(alerte.text()).toContain('Modification impossible.')
    expect(alerte.text()).toContain('Vos changements restent dans cet écran')
    expect(w.find('#suivi-texte').element.value).toBe('Mon texte')
    w.unmount()
  })

  describe('focus rendu au bouton qui a ouvert la boîte', () => {
    const dialogue = (w) => w.find('[role="alertdialog"]')
    const dans = (w, texte) => dialogue(w).findAll('button').find((b) => b.text() === texte)
    const appuyerEchap = async (w) => {
      await dialogue(w).trigger('keydown', { key: 'Escape' })
      await flushPromises()
    }

    it('confirmation de modification : Annuler, Échap et refus de Discord rendent le focus à « Enregistrer la modification »', async () => {
      const { w } = await ouvrir()
      await w.find('#suivi-texte').setValue('Mon texte')
      const ouvreur = bouton(w, 'Enregistrer la modification')
      for (const fermer of [(x) => dans(x, 'Annuler').trigger('click'), appuyerEchap]) {
        await ouvreur.trigger('click')
        await flushPromises()
        expect(dialogue(w).exists()).toBe(true)
        expect(document.activeElement).toBe(dans(w, 'Annuler').element) // la boîte prend le focus
        await fermer(w)
        await flushPromises()
        expect(dialogue(w).exists()).toBe(false)
        expect(document.activeElement).toBe(ouvreur.element)
      }
      // refus de Discord : la boîte se ferme, le focus revient au bouton
      reponseDiscord = (url, opts) => (opts.method === 'PATCH' ? repDiscord(404, { code: 10008, message: 'Unknown Message' }) : repDiscord(200, messageDiscord()))
      await ouvreur.trigger('click')
      await flushPromises()
      await dans(w, 'Oui, modifier').trigger('click')
      await flushPromises()
      expect(w.find('.note.er[role="alert"]').exists()).toBe(true)
      expect(document.activeElement).toBe(w.find('.note.er[role="alert"]').element) // échec : la note d'erreur
      w.unmount()
    })

    it('confirmation de modification : le bouton de la barre du téléphone récupère le focus quand l’écran n’est pas large', async () => {
      const { w } = await ouvrir()
      await w.find('#suivi-texte').setValue('Mon texte')
      const barre = w.find('.bar button.pri')
      w.vm.$.setupState.large = false
      await barre.trigger('click')
      await flushPromises()
      await dans(w, 'Annuler').trigger('click')
      await flushPromises()
      expect(document.activeElement).toBe(barre.element)
      w.unmount()
    })

    it('message modifié ailleurs : le focus va sur le bandeau « Ce message a changé sur Discord »', async () => {
      const { w } = await ouvrir()
      await w.find('#suivi-texte').setValue('Ma version')
      await bouton(w, 'Enregistrer la modification').trigger('click')
      await flushPromises()
      reponseDiscord = (url, opts) => repDiscord(200, messageDiscord({ content: opts.method === 'PATCH' ? 'Ma version' : 'Quelqu’un d’autre' }))
      await dans(w, 'Oui, modifier').trigger('click')
      await flushPromises()
      const bandeau = w.findAll('.note.wa').find((n) => n.text().includes('Ce message a changé sur Discord'))
      expect(bandeau.attributes('tabindex')).toBe('-1')
      expect(document.activeElement).toBe(bandeau.element)
      w.unmount()
    })

    it('« Oui, recharger » : le focus va sur la note « Contenu rechargé »', async () => {
      const { w } = await ouvrir()
      await w.find('#suivi-texte').setValue('Changé')
      await bouton(w, '↻ Recharger depuis Discord').trigger('click')
      await flushPromises()
      await dans(w, 'Oui, recharger').trigger('click')
      await flushPromises()
      expect(document.activeElement.textContent).toContain('Contenu rechargé depuis Discord')
      w.unmount()
    })

    it('sortie par le bouton Retour du navigateur : Annuler rend le focus à la zone de texte', async () => {
      const { w } = await ouvrir()
      await w.find('#suivi-texte').setValue('Changé')
      w.vm.$.setupState.sortie = '#/bibliotheque'
      await flushPromises()
      await dans(w, 'Annuler').trigger('click')
      await flushPromises()
      expect(document.activeElement).toBe(w.find('#suivi-texte').element)
      w.unmount()
    })

    it('rechargement depuis Discord : Annuler et Échap rendent le focus à « Recharger depuis Discord », un échec le donne à la note d’erreur', async () => {
      const { w } = await ouvrir()
      await w.find('#suivi-texte').setValue('Changé')
      const ouvreur = bouton(w, '↻ Recharger depuis Discord')
      for (const fermer of [(x) => dans(x, 'Annuler').trigger('click'), appuyerEchap]) {
        await ouvreur.trigger('click')
        await flushPromises()
        expect(dans(w, 'Annuler').element).toBe(document.activeElement)
        await fermer(w)
        await flushPromises()
        expect(dialogue(w).exists()).toBe(false)
        expect(document.activeElement).toBe(ouvreur.element)
      }
      // refus de Discord au rechargement : le bouton (même si l'écran est passé en repli) retrouve le focus
      reponseDiscord = () => repDiscord(500, {})
      await ouvreur.trigger('click')
      await flushPromises()
      await dans(w, 'Oui, recharger').trigger('click')
      await flushPromises()
      expect(dialogue(w).exists()).toBe(false)
      expect(document.activeElement.classList.contains('note')).toBe(true) // échec : la note d'erreur
      expect(document.activeElement.getAttribute('tabindex')).toBe('-1')
      w.unmount()
    })

    it('sortie sans enregistrer : Annuler et Échap rendent le focus au lien qui a déclenché la sortie', async () => {
      const { w } = await ouvrir()
      await w.find('#suivi-texte').setValue('Changé')
      const lien = document.createElement('a')
      lien.href = '#/bibliotheque'
      lien.textContent = 'Bibliothèque'
      document.body.appendChild(lien)
      for (const fermer of [(x) => dans(x, 'Annuler').trigger('click'), appuyerEchap]) {
        lien.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
        await flushPromises()
        expect(dialogue(w).text()).toContain('Quitter sans enregistrer ?')
        await fermer(w)
        await flushPromises()
        expect(dialogue(w).exists()).toBe(false)
        expect(document.activeElement).toBe(lien)
      }
      lien.remove()
      w.unmount()
    })
  })

  it('la limite dépassée bloque le bouton principal, avec la raison', async () => {
    const { w } = await ouvrir()
    await w.find('#suivi-texte').setValue('x'.repeat(2001))
    const boutons = w.findAll('button').filter((b) => b.text() === 'Enregistrer la modification')
    expect(boutons.length).toBeGreaterThan(0)
    for (const b of boutons) expect(b.attributes('aria-disabled')).toBe('true')
    expect(w.text()).toContain('Le texte dépasse de 1 caractère')
    await boutons[0].trigger('click')
    expect(w.find('[role="alertdialog"]').exists()).toBe(false)
    w.unmount()
  })

  it('« Recharger depuis Discord » demande confirmation quand il y a des changements', async () => {
    const { w } = await ouvrir()
    await w.find('#suivi-texte').setValue('Changé')
    await bouton(w, '↻ Recharger depuis Discord').trigger('click')
    await flushPromises()
    expect(w.find('[role="alertdialog"]').text()).toContain('Vos modifications non enregistrées')
    expect(appelsDiscord).toHaveLength(1)
    await w.find('[role="alertdialog"]').findAll('button').find((b) => b.text() === 'Oui, recharger').trigger('click')
    await flushPromises()
    expect(appelsDiscord.map((a) => a.methode)).toEqual(['GET', 'GET'])
    expect(w.find('#suivi-texte').element.value).toBe('📜 Règlement du serveur')
    w.unmount()
  })

  it('le contenu relu depuis Discord reste du texte : jamais de HTML interprété', async () => {
    installer({ liste: [suivi(7, 'Règlement')] })
    reponseDiscord = () => repDiscord(200, messageDiscord({
      content: '<img src=x onerror=alert(1)> <b>gras</b>',
      author: { id: WID, username: '<script>alert(2)</script>', avatar: null },
      attachments: [{ id: '1111111111111111111', filename: '<i>piece</i>.pdf', size: 10, content_type: 'application/pdf' }],
    }))
    await chargerSuivis()
    await ouvrirSuivi(7)
    const w = mount(EcranModificationSuivi, { attachTo: document.body })
    await flushPromises()
    expect(w.find('#suivi-texte').element.value).toBe('<img src=x onerror=alert(1)> <b>gras</b>')
    expect(document.querySelector('script')).toBeNull()
    expect(document.querySelector('img[src="x"]')).toBeNull()
    expect(w.find('#suivi-nom-affiche').element.value).toBe('<script>alert(2)</script>')
    expect(w.text()).toContain('<i>piece</i>.pdf')
    expect(w.findAll('i').filter((i) => i.text() === 'piece')).toHaveLength(0)
    w.unmount()
  })

  it('message supprimé à l’ouverture : erreur de la maquette, retour à la liste, aucun éditeur', async () => {
    installer({ liste: [suivi(7, 'Règlement')] })
    reponseDiscord = () => repDiscord(404, { code: 10008, message: 'Unknown Message' })
    await chargerSuivis()
    await ouvrirSuivi(7)
    const w = mount(EcranModificationSuivi, { attachTo: document.body })
    await flushPromises()
    expect(w.find('.note.er[role="alert"]').text()).toContain('Message introuvable ou supprimé. Le message « Règlement » n’existe plus sur Discord')
    expect(w.text()).toContain('Rien n’est supprimé sur Discord.')
    expect(w.find('#suivi-texte').exists()).toBe(false)
    expect(w.findAll('a.btn').some((a) => a.text() === '‹ Retour aux messages suivis')).toBe(true)
    w.unmount()
  })

  it('repli si Discord ne répond pas à l’ouverture : choix de départ et avertissements', async () => {
    installer({ liste: [suivi(7, 'Règlement')] })
    reponseDiscord = () => {
      throw new TypeError('Failed to fetch')
    }
    await chargerSuivis()
    await ouvrirSuivi(7)
    const w = mount(EcranModificationSuivi, { attachTo: document.body })
    await flushPromises()
    expect(w.text()).toContain('Impossible de recharger le message depuis Discord.')
    expect(bouton(w, '↻ Réessayer le rechargement')).toBeTruthy()
    expect(bouton(w, 'Partir d’un message enregistré de ma bibliothèque')).toBeTruthy()
    await bouton(w, 'Partir d’un éditeur vide').trigger('click')
    await flushPromises()
    expect(w.text()).toContain('l’éditeur est vide')
    expect(w.text()).toContain('Pièces jointes inconnues : elles restent en place sur Discord.')
    // La confirmation prévient que rien n'a été comparé, et le PATCH n'est précédé d'aucune relecture.
    await w.find('#suivi-texte').setValue('Contenu de remplacement')
    await bouton(w, 'Enregistrer la modification').trigger('click')
    await flushPromises()
    expect(w.find('[role="alertdialog"]').text()).toContain('Le contenu actuel n’a pas pu être relu : il sera remplacé sans comparaison.')
    w.unmount()
  })

  it('l’adresse ne contient ni lien, ni identifiant', async () => {
    const { w } = await ouvrir()
    expect(location.hash).not.toMatch(/\d{5}|discord|webhook/i)
    expect(JSON.stringify([...document.querySelectorAll('[href]')].map((e) => e.getAttribute('href')))).not.toContain(TOKEN)
    expect(document.body.innerHTML).not.toContain(TOKEN)
    w.unmount()
  })
})

/* ───────────────────────── Brouillon de l'éditeur normal ───────────────────────── */

describe('le brouillon de l’éditeur normal reste intact', () => {
  it('ouvrir, modifier, enregistrer puis quitter un suivi ne touche ni le brouillon, ni le message, ni la destination', async () => {
    localStorage.setItem(CLE_BROUILLON, JSON.stringify({ v: 3, content: 'Mon brouillon' }))
    localStorage.setItem('dwm.ouvert', JSON.stringify({ v: 1, id: 5, nom: 'Autre' }))
    message.content = 'Brouillon en cours'
    message.embeds = []
    destination.mode = 'enregistre'
    destination.webhookId = 3
    bibliotheque.ouvert = { id: 5, nom: 'Autre', empreinte: 'x' }
    const stockage = JSON.stringify({ ...localStorage })
    const avant = { message: JSON.stringify(message), destination: JSON.stringify(destination), ouvert: JSON.stringify(bibliotheque.ouvert) }

    installer({ liste: [suivi(7, 'Règlement')] })
    await chargerSuivis()
    await ouvrirSuivi(7)
    const w = mount(EcranModificationSuivi, { attachTo: document.body })
    await flushPromises()
    await w.find('#suivi-texte').setValue('Autre texte')
    await bouton(w, 'Enregistrer la modification').trigger('click')
    await flushPromises()
    await w.find('[role="alertdialog"]').findAll('button').find((b) => b.text() === 'Oui, modifier').trigger('click')
    await flushPromises()
    expect(appelsDiscord.some((a) => a.methode === 'PATCH')).toBe(true)
    w.unmount() // quitter l'écran
    await flushPromises()

    expect(JSON.stringify({ ...localStorage })).toBe(stockage)
    expect(JSON.stringify(message)).toBe(avant.message)
    expect(JSON.stringify(destination)).toBe(avant.destination)
    expect(JSON.stringify(bibliotheque.ouvert)).toBe(avant.ouvert)
    expect(edition.actif).toBe(false) // tout est vidé à la sortie, lien compris
    expect(etatSuivi.content).toBe('')
  })
})
