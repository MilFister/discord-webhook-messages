import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { embedVide } from '../../src/discord/embeds.js'
import { utiliserFetchApi } from '../../src/api/client.js'
import ChoixWebhook from '../../src/components/ChoixWebhook.vue'
import EcranBibliotheque from '../../src/components/EcranBibliotheque.vue'
import EditeurMessage from '../../src/components/EditeurMessage.vue'
import EnregistrerMessage from '../../src/components/EnregistrerMessage.vue'
import {
  ajouterWebhook,
  bibliotheque,
  chargerMessages,
  chargerWebhooks,
  contenuEnregistrable,
  demarrerBibliotheque,
  enregistrer,
  enregistrerSous,
  enregistrerWebhookCollé,
  faudraConfirmer,
  modifie,
  ouvrirMessage,
  restaurerOuvert,
  supprimerMessage,
  supprimerWebhook,
  utiliserFetchBibliotheque,
} from '../../src/state/bibliotheque.js'
import { DELAI_RELECTURE_MS, compte, deconnecter, oublierCompte } from '../../src/state/compte.js'
import { choisirEnregistre, choisirManuel, destination, lienEnvoi } from '../../src/state/destination.js'
import { envoyer, reinitialiserEnvoi, utiliserFetchEnvoi } from '../../src/state/envoi.js'
import { ajouterFichiers, fichiers, viderFichiers } from '../../src/state/fichiers.js'
import { dateModification, formaterKo, nomPropose } from '../../src/state/formatBibliotheque.js'
import { message, reinitialiser } from '../../src/state/message.js'
import { route } from '../../src/state/route.js'
import { raison, utiliserFetch, verifierMaintenant, webhook } from '../../src/state/webhook.js'

globalThis.__APP_VERSION__ = 'test'

const ID = '123456789012345678'
const JETON = 'SecretTokenAbc123_-a1b2'
const LIEN = `https://discord.com/api/webhooks/${ID}/${JETON}`
const JETON2 = 'AutreJetonSecret987654_c7d0'
const LIEN2 = `https://discord.com/api/webhooks/987654321098765432/${JETON2}`

const rep = (statut, corps) => ({ ok: statut < 300, status: statut, headers: { get: () => null }, json: async () => corps })
const ok = (data) => rep(200, { ok: true, data })
const ko = (statut, code, texte, extra = {}) => rep(statut, { ok: false, error: { code, message: texte, ...extra } })

const MSG = (id, nom, extra = {}) => ({
  id,
  name: nom,
  embed_count: 0,
  size_bytes: 400,
  created_at: '2026-11-03T10:00:00Z',
  updated_at: '2026-11-03T10:00:00Z',
  ...extra,
})
const WH = (id, nom, hint) => ({ id, name: nom, hint, created_at: '2026-11-03T10:00:00Z', updated_at: '2026-11-03T10:00:00Z' })

let appels // { route, methode, corps, params }
let serveur // route → réponse ou fonction(appel)

function installerApi(routes = {}) {
  appels = []
  serveur = routes
  const f = vi.fn(async (url, opts) => {
    const u = new URL(url, 'http://localhost/')
    const route = u.searchParams.get('route')
    const appel = { route, methode: opts.method, corps: opts.body ? JSON.parse(opts.body) : null, params: Object.fromEntries(u.searchParams) }
    appels.push(appel)
    const r = serveur[route]
    if (!r) return ko(404, 'unknown_route', 'Route inconnue.')
    return typeof r === 'function' ? r(appel) : r
  })
  utiliserFetchApi(f)
  return f
}
const appelsVers = (route) => appels.filter((a) => a.route === route)

function connecter() {
  compte.statut = 'connecte'
  compte.utilisateur = { username: 'milfister', theme: 'auto', created_at: '2026-11-03T10:00:00Z' }
  compte.quotas = { webhooks: { used: 2, max: 50 }, messages: { used: 3, max: 200 } }
  compte.maxOctets = 65536
  compte.webhooksDisponibles = true
}

beforeEach(() => {
  localStorage.clear()
  location.hash = ''
  window.dwmTheme = { get: () => 'auto', set: vi.fn() }
  utiliserFetchApi(null)
  utiliserFetchBibliotheque(null)
  oublierCompte()
  reinitialiser()
  viderFichiers()
  reinitialiserEnvoi()
  utiliserFetch(null)
  utiliserFetchEnvoi(null)
  compte.statut = 'anonyme'
  route.value = 'editeur'
})
afterEach(() => {
  utiliserFetchApi(null)
  utiliserFetchBibliotheque(null)
})

describe('contenu enregistré', () => {
  it('c’est le brouillon v3, sans lien de webhook ni fichier', () => {
    message.content = 'Bonjour'
    message.webhookUrl = LIEN
    ajouterFichiers([new File(['x'], 'photo.png', { type: 'image/png' })])
    const c = contenuEnregistrable()
    expect(c.v).toBe(3)
    expect(Object.keys(c).sort()).toEqual(
      ['v', 'content', 'username', 'avatar_url', 'embeds', 'proteger', 'silencieux', 'masquerLiens', 'fil', 'filId', 'forum', 'forumTitre'].sort(),
    )
    expect(JSON.stringify(c)).not.toContain(JETON)
    expect(JSON.stringify(c)).not.toContain('photo.png')
  })

  it('la requête partie vers le serveur ne contient ni le lien ni le jeton ni les fichiers', async () => {
    connecter()
    installerApi({ 'message-creation': ok({ message: MSG(7, 'Mon message'), quota: { used: 4, max: 200 } }) })
    message.content = 'Bonjour'
    message.webhookUrl = LIEN
    ajouterFichiers([new File(['x'], 'photo.png', { type: 'image/png' })])
    const r = await enregistrerSous('Mon message')
    expect(r.ok).toBe(true)
    const brut = JSON.stringify(appels[0].corps)
    expect(brut).not.toContain(JETON)
    expect(brut).not.toContain('webhookUrl')
    expect(brut).not.toContain('photo.png')
    expect(brut).not.toContain('fichiers')
    expect(appels[0].corps).toEqual({ name: 'Mon message', content: contenuEnregistrable() })
    expect(bibliotheque.ouvert.id).toBe(7)
    expect(bibliotheque.quotaMessages).toEqual({ used: 4, max: 200 })
    expect(JSON.parse(localStorage.getItem('dwm.ouvert'))).toEqual({ v: 1, id: 7, nom: 'Mon message' })
    expect(localStorage.getItem('dwm.ouvert')).not.toContain('Bonjour')
  })

  it('modifier le message ouvert : message-modification avec le même contenu nettoyé', async () => {
    connecter()
    installerApi({
      message: ok({ message: MSG(7, 'Soirée', { content: { v: 3, content: 'avant' } }) }),
      'message-modification': ok({ message: MSG(7, 'Soirée') }),
    })
    await ouvrirMessage(7)
    expect(modifie.value).toBe(false)
    message.content = 'après'
    expect(modifie.value).toBe(true)
    const r = await enregistrer()
    expect(r.ok).toBe(true)
    expect(appelsVers('message-modification')[0].corps.id).toBe(7)
    expect(appelsVers('message-modification')[0].corps.content.content).toBe('après')
    expect(modifie.value).toBe(false)
  })

  it('au-delà de 64 Ko : message en français, sans appel inutile au serveur', async () => {
    connecter()
    installerApi({ 'message-creation': ok({}) })
    message.content = 'é'.repeat(40000) // 80 Ko en UTF-8
    const r = await enregistrerSous('Gros')
    expect(r.ok).toBe(false)
    expect(r.code).toBe('message_too_large')
    expect(r.message).toMatch(/^Ce message pèse 79 Ko : un message enregistré pèse 64 Ko au maximum\./)
    expect(appels).toHaveLength(0)
  })

  it('quota de 200 messages : le message du serveur est affiché tel quel', async () => {
    connecter()
    const texte = 'Vous avez atteint 200 messages enregistrés. Supprimez-en un pour en enregistrer un autre.'
    installerApi({ 'message-creation': ko(409, 'quota_exceeded', texte) })
    message.content = 'Bonjour'
    const r = await enregistrerSous('Un de plus')
    expect(r).toMatchObject({ ok: false, code: 'quota_exceeded', message: texte })
    expect(bibliotheque.ouvert).toBeNull()
  })

  it('un message supprimé ailleurs (404 à l’enregistrement) : on propose « comme nouveau »', async () => {
    connecter()
    installerApi({ message: ok({ message: MSG(7, 'Soirée', { content: { v: 3 } }) }), 'message-modification': ko(404, 'not_found', 'Ce message n’existe pas ou plus.') })
    await ouvrirMessage(7)
    const r = await enregistrer()
    expect(r.ok).toBe(false)
    expect(r.message).toContain('comme nouveau')
    expect(bibliotheque.ouvert).toBeNull()
    expect(localStorage.getItem('dwm.ouvert')).toBeNull()
  })
})

describe('ouverture d’un message enregistré', () => {
  const contenu = { v: 3, content: 'Contenu enregistré', embeds: [], proteger: false, silencieux: true }

  it('éditeur vide : pas de confirmation ; sinon confirmation', () => {
    connecter()
    expect(faudraConfirmer(1)).toBe(false)
    message.content = 'Un texte à ne pas perdre'
    expect(faudraConfirmer(1)).toBe(true)
  })

  it('ouvrir charge le contenu, vide les fichiers et le lien collé, signale le message ouvert', async () => {
    connecter()
    installerApi({ message: ok({ message: MSG(3, 'Règlement', { content: contenu }) }) })
    message.webhookUrl = LIEN
    message.content = 'ancien'
    ajouterFichiers([new File(['x'], 'a.txt', { type: 'text/plain' })])
    const r = await ouvrirMessage(3)
    expect(r.ok).toBe(true)
    expect(appels[0].params.id).toBe('3')
    expect(message.content).toBe('Contenu enregistré')
    expect(message.silencieux).toBe(true)
    expect(message.proteger).toBe(false)
    expect(message.webhookUrl).toBe('')
    expect(fichiers.liste).toHaveLength(0)
    expect(bibliotheque.ouvert).toMatchObject({ id: 3, nom: 'Règlement' })
  })

  it('un webhook enregistré déjà choisi est gardé à l’ouverture', async () => {
    connecter()
    installerApi({ 'webhook-lien': ok({ url: LIEN }), message: ok({ message: MSG(3, 'Règlement', { content: contenu }) }) })
    await choisirEnregistre(WH(1, 'Annonces', 'a1b2'))
    await ouvrirMessage(3)
    expect(destination.mode).toBe('enregistre')
    expect(lienEnvoi.value).toBe(LIEN)
  })

  it('« Nouveau message » délie le message ouvert et revient au lien collé', async () => {
    connecter()
    installerApi({ 'webhook-lien': ok({ url: LIEN }), message: ok({ message: MSG(3, 'Règlement', { content: contenu }) }) })
    await choisirEnregistre(WH(1, 'Annonces', 'a1b2'))
    await ouvrirMessage(3)
    reinitialiser()
    expect(bibliotheque.ouvert).toBeNull()
    expect(destination.mode).toBe('manuel')
    expect(lienEnvoi.value).toBe('')
    expect(localStorage.getItem('dwm.ouvert')).toBeNull()
  })

  it('l’écran : le bouton « Ouvrir et modifier » demande confirmation si l’éditeur n’est pas vide', async () => {
    connecter()
    installerApi({
      messages: ok({ messages: [MSG(3, 'Règlement', { embed_count: 1, size_bytes: 3277 })], quota: { used: 1, max: 200 }, max_size_bytes: 65536 }),
      webhooks: ok({ webhooks: [], quota: { used: 0, max: 50 } }),
      message: ok({ message: MSG(3, 'Règlement', { content: contenu }) }),
    })
    message.content = 'Texte en cours'
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    await w.find('[data-ouvrir="3"]').trigger('click')
    expect(w.find('[role="alertdialog"]').exists() || document.querySelector('[role="alertdialog"]')).toBeTruthy()
    expect(appelsVers('message')).toHaveLength(0)
    expect(document.body.textContent).toContain('Remplacer le message en cours ?')
    // Annuler : rien ne change.
    ;[...document.querySelectorAll('.dlg button')].find((b) => b.textContent === 'Annuler').click()
    await flushPromises()
    expect(message.content).toBe('Texte en cours')
    // Confirmer : le message est chargé et on va à l'éditeur.
    await w.find('[data-ouvrir="3"]').trigger('click')
    ;[...document.querySelectorAll('.dlg button')].find((b) => b.textContent.startsWith('Oui')).click()
    await flushPromises()
    expect(message.content).toBe('Contenu enregistré')
    expect(location.hash).toBe('#/editeur')
    w.unmount()
  })

  it('éditeur vide : l’ouverture est directe', async () => {
    connecter()
    installerApi({
      messages: ok({ messages: [MSG(3, 'Règlement')], quota: { used: 1, max: 200 }, max_size_bytes: 65536 }),
      webhooks: ok({ webhooks: [], quota: { used: 0, max: 50 } }),
      message: ok({ message: MSG(3, 'Règlement', { content: contenu }) }),
    })
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    await w.find('[data-ouvrir="3"]').trigger('click')
    await flushPromises()
    expect(document.querySelector('[role="alertdialog"].cf[aria-modal]')).toBeNull()
    expect(message.content).toBe('Contenu enregistré')
    w.unmount()
  })

  it('après un rechargement : dwm.ouvert retrouve le message, sans contenu sur l’appareil', async () => {
    connecter()
    localStorage.setItem('dwm.ouvert', JSON.stringify({ v: 1, id: 3, nom: 'ancien nom' }))
    installerApi({ message: ok({ message: MSG(3, 'Règlement', { content: { v: 3, content: 'x' } }) }) })
    message.content = 'x'
    await restaurerOuvert()
    expect(bibliotheque.ouvert).toMatchObject({ id: 3, nom: 'Règlement' })
    expect(modifie.value).toBe(false)
  })
})

describe('messages : dupliquer, renommer, supprimer', () => {
  it('suppression du message ouvert : l’éditeur garde son contenu, le lien est effacé', async () => {
    connecter()
    installerApi({
      message: ok({ message: MSG(3, 'Règlement', { content: { v: 3, content: 'texte' } }) }),
      'message-suppression': ok({ deleted: true, quota: { used: 2, max: 200 } }),
    })
    await ouvrirMessage(3)
    bibliotheque.messages = [MSG(3, 'Règlement'), MSG(4, 'Autre')]
    await supprimerMessage(3)
    expect(bibliotheque.messages.map((m) => m.id)).toEqual([4])
    expect(bibliotheque.ouvert).toBeNull()
    expect(message.content).toBe('texte')
    expect(bibliotheque.quotaMessages.used).toBe(2)
  })

  it('l’écran : dupliquer, renommer (le message monte en tête) et supprimer avec confirmation', async () => {
    connecter()
    installerApi({
      messages: ok({ messages: [MSG(3, 'Règlement'), MSG(4, 'Annonce')], quota: { used: 2, max: 200 }, max_size_bytes: 65536 }),
      webhooks: ok({ webhooks: [], quota: { used: 0, max: 50 } }),
      'message-duplication': ok({ message: MSG(9, 'Règlement (copie)'), quota: { used: 3, max: 200 } }),
      'message-renommage': (a) => ok({ message: MSG(a.corps.id, a.corps.name) }),
      'message-suppression': ok({ deleted: true, quota: { used: 2, max: 200 } }),
    })
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    const boutons = (t) => w.findAll('button').filter((b) => b.text().startsWith(t))
    await boutons('⧉ Dupliquer')[0].trigger('click')
    await flushPromises()
    expect(w.findAll('.liste-biblio h3').map((h) => h.text())).toEqual(['Règlement (copie)', 'Règlement', 'Annonce'])
    expect(w.text()).toContain('3 / 200')
    // Renommer « Annonce » (3e de la liste).
    await boutons('Renommer')[2].trigger('click')
    await w.find('input[id^="nom-m-"]').setValue('Annonce de mise à jour')
    await w.find('form.pnl').trigger('submit')
    await flushPromises()
    expect(appelsVers('message-renommage')[0].corps).toEqual({ id: 4, name: 'Annonce de mise à jour' })
    expect(w.findAll('.liste-biblio h3')[0].text()).toBe('Annonce de mise à jour')
    // Supprimer : une confirmation, qui rappelle que Discord n'est pas touché.
    await boutons('🗑 Supprimer')[0].trigger('click')
    expect(w.find('.pnl [role="alertdialog"]').text()).toContain('Les messages déjà publiés sur Discord ne sont pas touchés.')
    expect(appelsVers('message-suppression')).toHaveLength(0)
    await w.find('.pnl .btn.dng').trigger('click')
    await flushPromises()
    expect(appelsVers('message-suppression')).toHaveLength(1)
    expect(w.findAll('.liste-biblio h3')).toHaveLength(2)
    w.unmount()
  })

  it('l’écran affiche les quotas, la taille et l’avertissement sur les fichiers joints', async () => {
    connecter()
    installerApi({
      messages: ok({ messages: [MSG(3, 'Règlement', { embed_count: 2, size_bytes: 1843 }), MSG(4, 'Texte')], quota: { used: 200, max: 200 }, max_size_bytes: 65536 }),
      webhooks: ok({ webhooks: [WH(1, 'Annonces', 'a1b2')], quota: { used: 1, max: 50 } }),
    })
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    const t = w.text()
    expect(t).toContain('200 / 200')
    expect(t).toContain('1 / 50')
    expect(t).toContain('2 embeds · 1,8 Ko')
    expect(t).toContain('texte seul')
    expect(t).toContain('Un message enregistré pèse 64 Ko au maximum')
    expect(t).toContain('Vous avez atteint la limite de messages')
    expect(t).toContain('Les fichiers joints ne sont pas enregistrés')
    w.unmount()
  })
})

describe('webhooks enregistrés : affichage tronqué', () => {
  it('la bibliothèque n’affiche que « …a1b2 » : le lien complet n’est ni dans le DOM, ni dans le stockage, ni dans l’adresse', async () => {
    connecter()
    installerApi({
      messages: ok({ messages: [], quota: { used: 0, max: 200 }, max_size_bytes: 65536 }),
      webhooks: ok({ webhooks: [WH(1, 'Annonces', 'a1b2'), WH(2, 'Événements', '9f3c')], quota: { used: 2, max: 50 } }),
    })
    route.value = 'bibliotheque-webhooks'
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    expect(w.findAll('.lnk').map((e) => e.text())).toEqual(['…a1b2', '…9f3c'])
    const html = document.body.innerHTML
    expect(html).not.toContain(JETON)
    expect(html).not.toContain('/api/webhooks/')
    expect(JSON.stringify({ ...localStorage })).not.toContain('webhooks/')
    expect(location.href).not.toContain('webhooks/')
    expect(w.text()).toContain('2 / 50')
    w.unmount()
  })

  it('ajout : vérification auprès de Discord puis webhook-ajout ; le lien n’est pas gardé', async () => {
    connecter()
    installerApi({
      messages: ok({ messages: [], quota: { used: 0, max: 200 }, max_size_bytes: 65536 }),
      webhooks: ok({ webhooks: [], quota: { used: 0, max: 50 } }),
      'webhook-ajout': ok({ webhook: WH(5, 'Général', 'a1b2'), quota: { used: 1, max: 50 } }),
    })
    const discord = vi.fn(async () => rep(200, { id: ID, name: 'Forge Bot', avatar: null }))
    utiliserFetchBibliotheque(discord)
    route.value = 'bibliotheque-webhooks'
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    await w.findAll('button').find((b) => b.text().includes('Ajouter un webhook')).trigger('click')
    await w.find('#webhook-nom').setValue('Général')
    await w.find('#webhook-lien').setValue(LIEN)
    await w.find('form.pnl').trigger('submit')
    await flushPromises()
    expect(discord).toHaveBeenCalledTimes(1)
    expect(appelsVers('webhook-ajout')[0].corps).toEqual({ name: 'Général', url: LIEN })
    expect(w.findAll('.lnk').map((e) => e.text())).toEqual(['…a1b2'])
    expect(w.find('#webhook-lien').exists()).toBe(false) // le panneau et son champ sont fermés
    expect(document.body.innerHTML).not.toContain(JETON)
    w.unmount()
  })

  it('ajout : un lien invalide ou un webhook disparu n’appelle pas le serveur', async () => {
    connecter()
    installerApi({ 'webhook-ajout': ok({}) })
    expect((await ajouterWebhook('X', 'https://exemple.fr/pas-un-webhook')).message).toContain('/api/webhooks/')
    utiliserFetchBibliotheque(async () => rep(404, {}))
    const r = await ajouterWebhook('X', LIEN)
    expect(r.ok).toBe(false)
    expect(r.message).toContain('n’existe plus')
    expect(appels).toHaveLength(0)
  })

  it('quota de 50 webhooks : message du serveur', async () => {
    connecter()
    const texte = 'Vous avez atteint 50 webhooks enregistrés. Supprimez-en un pour en ajouter un autre.'
    installerApi({ 'webhook-ajout': ko(409, 'quota_exceeded', texte) })
    utiliserFetchBibliotheque(async () => rep(200, { id: ID, name: 'Forge Bot' }))
    expect((await ajouterWebhook('X', LIEN)).message).toBe(texte)
  })

  it('supprimer le webhook choisi : retour au lien collé et lien effacé de la mémoire', async () => {
    connecter()
    installerApi({ 'webhook-lien': ok({ url: LIEN }), 'webhook-suppression': ok({ deleted: true, quota: { used: 1, max: 50 } }) })
    bibliotheque.webhooks = [WH(1, 'Annonces', 'a1b2'), WH(2, 'Événements', '9f3c')]
    await choisirEnregistre(bibliotheque.webhooks[0])
    expect(lienEnvoi.value).toBe(LIEN)
    await supprimerWebhook(1)
    expect(destination.mode).toBe('manuel')
    expect(lienEnvoi.value).toBe('')
    expect(bibliotheque.webhooks.map((w) => w.id)).toEqual([2])
  })
})

describe('choix d’un webhook enregistré à l’envoi', () => {
  it('le lien est demandé à webhook-lien, gardé en mémoire seulement et jamais persisté', async () => {
    connecter()
    installerApi({ 'webhook-lien': ok({ url: LIEN }) })
    bibliotheque.webhooks = [WH(1, 'Annonces', 'a1b2')]
    const w = mount(ChoixWebhook, { attachTo: document.body })
    expect(w.findAll('input[type="radio"]')).toHaveLength(2)
    expect(w.text()).toContain('Annonces')
    expect(w.text()).toContain('Webhook enregistré · …a1b2')
    expect(w.text()).toContain('Coller un lien à la main')
    await w.findAll('input[type="radio"]')[0].setValue(true)
    await flushPromises()
    expect(appelsVers('webhook-lien')[0].corps).toEqual({ id: 1 })
    expect(lienEnvoi.value).toBe(LIEN)
    expect(message.webhookUrl).toBe('') // jamais dans le champ ni dans le brouillon
    expect(document.body.innerHTML).not.toContain(JETON)
    for (const el of document.querySelectorAll('input')) expect(el.value).not.toContain(JETON)
    expect(JSON.stringify({ ...localStorage })).not.toContain(JETON)
    expect(location.href).not.toContain(JETON)
    // Retour au lien collé : le lien est oublié.
    await w.findAll('input[type="radio"]')[1].setValue(true)
    expect(lienEnvoi.value).toBe('')
    expect(w.find('#lien').exists()).toBe(true)
    expect(w.find('#lien').element.value).toBe('')
    w.unmount()
  })

  it('échec de webhook-lien : le choix est annulé et l’erreur est dite en français', async () => {
    connecter()
    installerApi({ 'webhook-lien': ko(503, 'encryption_key_missing', 'Les webhooks enregistrés sont indisponibles : la clé de chiffrement manque.') })
    const r = await choisirEnregistre(WH(1, 'Annonces', 'a1b2'))
    expect(r.ok).toBe(false)
    expect(destination.mode).toBe('manuel')
    expect(destination.erreur).toContain('indisponibles')
    expect(lienEnvoi.value).toBe('')
  })

  it('l’envoi part directement vers Discord avec le lien enregistré (vérification puis POST)', async () => {
    connecter()
    installerApi({ 'webhook-lien': ok({ url: LIEN }) })
    const discord = vi.fn(async (url, opts) =>
      opts.method === 'GET' ? rep(200, { id: ID, name: 'Forge Bot', avatar: null }) : rep(200, { id: '1', channel_id: '2' }),
    )
    utiliserFetch(discord)
    utiliserFetchEnvoi(discord)
    message.content = 'Bonjour'
    await choisirEnregistre(WH(1, 'Annonces', 'a1b2'))
    await verifierMaintenant()
    expect(webhook.statut).toBe('ok')
    expect(raison.value).toBeNull()
    const res = await envoyer()
    expect(res.ok).toBe(true)
    const urls = discord.mock.calls.map((c) => c[0])
    expect(urls[0]).toBe(LIEN)
    expect(urls[1].startsWith(LIEN)).toBe(true)
    expect(JSON.stringify({ ...localStorage })).not.toContain(JETON)
    expect(message.webhookUrl).toBe('')
  })

  it('tant que le lien n’est pas arrivé, le bouton dit d’attendre (et non « collez le lien »)', async () => {
    connecter()
    let livrer
    installerApi({ 'webhook-lien': () => new Promise((r) => (livrer = () => r(ok({ url: LIEN })))) })
    message.content = 'Bonjour'
    const p = choisirEnregistre(WH(1, 'Annonces', 'a1b2'))
    expect(raison.value).toContain('Récupération du lien')
    livrer()
    await p
    expect(raison.value || '').not.toContain('Récupération')
  })

  it('un second choix rapide l’emporte : le lien du premier est ignoré', async () => {
    connecter()
    const livraisons = []
    installerApi({ 'webhook-lien': (a) => new Promise((r) => livraisons.push(() => r(ok({ url: a.corps.id === 1 ? LIEN : LIEN2 })))) })
    const p1 = choisirEnregistre(WH(1, 'Annonces', 'a1b2'))
    const p2 = choisirEnregistre(WH(2, 'Événements', 'c7d0'))
    livraisons[1]()
    livraisons[0]()
    await Promise.all([p1, p2])
    expect(destination.webhookId).toBe(2)
    expect(lienEnvoi.value).toBe(LIEN2)
  })

  it('sans compte, ou sans webhook enregistré : seul le champ du lien est proposé, comme avant', async () => {
    const w = mount(ChoixWebhook)
    expect(w.findAll('input[type="radio"]')).toHaveLength(0)
    expect(w.find('#lien').exists()).toBe(true)
    expect(w.text()).not.toContain('Enregistrer ce webhook')
    connecter()
    bibliotheque.webhooks = []
    await flushPromises()
    expect(w.findAll('input[type="radio"]')).toHaveLength(0)
    expect(w.text()).toContain('Enregistrer ce webhook dans mes webhooks') // connecté : la case est proposée
    w.unmount()
  })
})

describe('« Enregistrer ce webhook dans mes webhooks »', () => {
  beforeEach(() => {
    connecter()
    message.webhookUrl = LIEN
    webhook.nom = 'Forge Bot'
    destination.enregistrer = true
  })

  it('enregistre le lien collé avec le nom Discord, après un envoi réussi', async () => {
    installerApi({ 'webhook-ajout': ok({ webhook: WH(5, 'Forge Bot', 'a1b2'), quota: { used: 3, max: 50 } }) })
    const note = await enregistrerWebhookCollé()
    expect(appelsVers('webhook-ajout')[0].corps).toEqual({ name: 'Forge Bot', url: LIEN })
    expect(note.texte).toBe('Webhook enregistré sous « Forge Bot ». Vous pourrez le renommer dans votre bibliothèque.')
    expect(destination.enregistrer).toBe(false)
    expect(bibliotheque.webhooks.map((w) => w.hint)).toEqual(['a1b2'])
  })

  it('doublon : « Ce webhook était déjà dans vos webhooks » ; quota : une phrase, sans toucher à l’envoi', async () => {
    installerApi({ 'webhook-ajout': ko(409, 'webhook_exists', 'Ce webhook est déjà enregistré sous le nom « Annonces ».') })
    expect((await enregistrerWebhookCollé()).texte).toBe('Ce webhook était déjà dans vos webhooks.')
    destination.enregistrer = true
    installerApi({ 'webhook-ajout': ko(409, 'quota_exceeded', 'Vous avez atteint 50 webhooks enregistrés. Supprimez-en un pour en ajouter un autre.') })
    const n = await enregistrerWebhookCollé()
    expect(n.niveau).toBe('wa')
    expect(n.texte).toContain('50 webhooks')
  })

  it('case décochée ou anonyme : aucun appel', async () => {
    installerApi({ 'webhook-ajout': ok({}) })
    destination.enregistrer = false
    expect(await enregistrerWebhookCollé()).toBeNull()
    destination.enregistrer = true
    compte.statut = 'anonyme'
    expect(await enregistrerWebhookCollé()).toBeNull()
    expect(appels).toHaveLength(0)
  })
})

describe('non-régression : envoi par lien collé', () => {
  it('sans compte : vérification puis envoi direct avec message.webhookUrl, aucun appel à notre API', async () => {
    const api = installerApi({})
    const discord = vi.fn(async (url, opts) =>
      opts.method === 'GET' ? rep(200, { id: ID, name: 'Forge Bot', avatar: null }) : rep(200, { id: '1' }),
    )
    utiliserFetch(discord)
    utiliserFetchEnvoi(discord)
    message.webhookUrl = LIEN
    message.content = 'Bonjour'
    expect(lienEnvoi.value).toBe(LIEN)
    await verifierMaintenant()
    expect(raison.value).toBeNull()
    const res = await envoyer()
    expect(res.ok).toBe(true)
    expect(discord.mock.calls[0][0]).toBe(LIEN)
    expect(api).not.toHaveBeenCalled()
  })

  it('l’éditeur sans compte : pas de bloc d’enregistrement, juste un lien vers la connexion', async () => {
    const w = mount(EnregistrerMessage)
    expect(w.text()).toContain('Se connecter pour enregistrer ce message')
    expect(w.find('a').attributes('href')).toBe('#/connexion')
    w.unmount()
  })
})

describe('éditeur : enregistrer', () => {
  it('propose un nom, enregistre, affiche l’avertissement sur les fichiers puis le message ouvert', async () => {
    connecter()
    installerApi({ 'message-creation': ok({ message: MSG(7, 'Titre de l’embed'), quota: { used: 4, max: 200 } }) })
    message.embeds = [{ ...embedVide(), title: 'Titre de l’embed', description: 'x' }]
    ajouterFichiers([new File(['x'], 'photo.png', { type: 'image/png' })])
    const w = mount(EnregistrerMessage, { attachTo: document.body })
    expect(w.text()).toContain('Les fichiers joints ne sont pas enregistrés')
    await w.findAll('button').find((b) => b.text().includes('Enregistrer dans ma bibliothèque')).trigger('click')
    expect(w.find('#enreg-nom').element.value).toBe('Titre de l’embed')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(appelsVers('message-creation')).toHaveLength(1)
    expect(w.text()).toContain('Message enregistré « Titre de l’embed »')
    expect(w.text()).toContain('Enregistrer comme nouveau')
    expect(w.text()).not.toContain('Modifications non enregistrées')
    message.content = 'changé'
    await flushPromises()
    expect(w.text()).toContain('Modifications non enregistrées')
    w.unmount()
  })

  it('l’erreur de taille ou de quota s’affiche dans le panneau', async () => {
    connecter()
    installerApi({ 'message-creation': ko(409, 'quota_exceeded', 'Vous avez atteint 200 messages enregistrés. Supprimez-en un pour en enregistrer un autre.') })
    message.content = 'Bonjour'
    const w = mount(EnregistrerMessage, { attachTo: document.body })
    await w.findAll('button').find((b) => b.text().includes('Enregistrer dans ma bibliothèque')).trigger('click')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('Vous avez atteint 200 messages enregistrés')
    w.unmount()
  })

  it('l’éditeur monté contient le bloc, sans lien de webhook enregistré dans le DOM', async () => {
    connecter()
    installerApi({ 'webhook-lien': ok({ url: LIEN }), webhooks: ok({ webhooks: [WH(1, 'Annonces', 'a1b2')], quota: { used: 1, max: 50 } }) })
    await chargerWebhooks()
    const w = mount(EditeurMessage, { attachTo: document.body })
    await flushPromises()
    await w.findAll('input[name="destination"]')[0].setValue(true)
    await flushPromises()
    expect(w.text()).toContain('Enregistrer dans ma bibliothèque')
    expect(document.body.innerHTML).not.toContain(JETON)
    expect(lienEnvoi.value).toBe(LIEN)
    w.unmount()
  })
})

describe('déconnexion et suppression du compte', () => {
  it('la bibliothèque et les liens en mémoire sont vidés ; un message ouvert vide l’éditeur', async () => {
    connecter()
    installerApi({
      'webhook-lien': ok({ url: LIEN }),
      message: ok({ message: MSG(3, 'Règlement', { content: { v: 3, content: 'texte du compte' } }) }),
      'compte-deconnexion': ok({ authenticated: false }),
    })
    await chargerMessages().catch(() => {})
    bibliotheque.messages = [MSG(3, 'Règlement')]
    bibliotheque.webhooks = [WH(1, 'Annonces', 'a1b2')]
    await choisirEnregistre(bibliotheque.webhooks[0])
    await ouvrirMessage(3)
    await deconnecter()
    expect(bibliotheque.messages).toEqual([])
    expect(bibliotheque.webhooks).toEqual([])
    expect(bibliotheque.ouvert).toBeNull()
    expect(destination.mode).toBe('manuel')
    expect(lienEnvoi.value).toBe('')
    expect(message.content).toBe('')
    expect(localStorage.getItem('dwm.ouvert')).toBeNull()
    expect(localStorage.getItem('dwm.brouillon')).toBeNull()
  })

  it('sans message ouvert, le brouillon de l’appareil est gardé', async () => {
    connecter()
    installerApi({ 'compte-deconnexion': ok({ authenticated: false }) })
    message.content = 'brouillon local'
    await deconnecter()
    expect(message.content).toBe('brouillon local')
  })

  it('une session finie (401) vide aussi la bibliothèque', async () => {
    connecter()
    installerApi({ webhooks: ko(401, 'not_authenticated', 'Votre session a pris fin. Reconnectez-vous.') })
    bibliotheque.webhooks = [WH(1, 'Annonces', 'a1b2')]
    await chargerWebhooks()
    expect(compte.statut).toBe('anonyme')
    expect(bibliotheque.webhooks).toEqual([])
  })
})

describe('session finie avec un message ouvert', () => {
  async function ouvrirConnecte() {
    connecter()
    installerApi({
      'webhook-lien': ok({ url: LIEN }),
      message: ok({ message: MSG(3, 'Règlement', { content: { v: 3, content: 'texte du compte' } }) }),
      webhooks: ko(401, 'not_authenticated', 'Votre session a pris fin. Reconnectez-vous.'),
    })
    bibliotheque.webhooks = [WH(1, 'Annonces', 'a1b2')]
    await choisirEnregistre(bibliotheque.webhooks[0])
    await ouvrirMessage(3)
  }

  it('401 avec des modifications : l’éditeur et le brouillon sont gardés, le message est détaché', async () => {
    await ouvrirConnecte()
    message.content = 'texte modifié sur cet appareil'
    expect(modifie.value).toBe(true)
    localStorage.setItem('dwm.brouillon', 'brouillon-test')
    await chargerWebhooks()
    expect(compte.statut).toBe('anonyme')
    expect(message.content).toBe('texte modifié sur cet appareil')
    expect(localStorage.getItem('dwm.brouillon')).not.toBeNull()
    expect(bibliotheque.ouvert).toBeNull()
    expect(localStorage.getItem('dwm.ouvert')).toBeNull()
    expect(bibliotheque.noteSession).toBe(true)
    expect(bibliotheque.messages).toEqual([])
    expect(bibliotheque.webhooks).toEqual([])
    expect(destination.mode).toBe('manuel')
    expect(lienEnvoi.value).toBe('')
    const w = mount(EnregistrerMessage)
    expect(w.find('[role="alert"]').text()).toContain('Vos modifications sont gardées sur cet appareil')
    w.unmount()
  })

  it('session finie avec modifications, puis reconnexion : la note disparaît, les modifications restent', async () => {
    const { nextTick } = await import('vue')
    await ouvrirConnecte()
    message.content = 'texte modifié sur cet appareil'
    await chargerWebhooks()
    expect(bibliotheque.noteSession).toBe(true)
    const arreter = demarrerBibliotheque()
    const w = mount(EnregistrerMessage)
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.find('[role="alert"]').text()).not.toContain('message d’origine')
    installerApi({ webhooks: ok({ webhooks: [], quota: { used: 0, max: 50 } }) })
    connecter()
    await nextTick()
    await flushPromises()
    expect(bibliotheque.noteSession).toBe(false)
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(message.content).toBe('texte modifié sur cet appareil')
    w.unmount()
    arreter()
  })

  it('401 sans modification : l’éditeur est vidé comme avant', async () => {
    await ouvrirConnecte()
    await chargerWebhooks()
    expect(compte.statut).toBe('anonyme')
    expect(message.content).toBe('')
    expect(bibliotheque.ouvert).toBeNull()
    expect(bibliotheque.noteSession).toBe(false)
    expect(lienEnvoi.value).toBe('')
  })

  it('« moi » anonyme alors que l’on était connecté : modifications gardées', async () => {
    await ouvrirConnecte()
    message.content = 'modifié'
    installerApi({ moi: ok({ authenticated: false }) })
    const { chargerSession } = await import('../../src/state/compte.js')
    await chargerSession()
    expect(message.content).toBe('modifié')
    expect(bibliotheque.noteSession).toBe(true)
  })

  describe('démarrage (chargerSession) avec un message ouvert et un brouillon modifié', () => {
    const cas = {
      'comptes indisponibles': () => ok({ accounts_available: false, reason: 'database_unavailable' }),
      'échec réseau': () => () => Promise.reject(new TypeError('réseau')),
      'échec serveur': () => ko(500, 'server_error', 'Erreur.'),
      anonyme: () => ok({ accounts_available: true, authenticated: false }),
    }
    for (const [nom, rep] of Object.entries(cas)) {
      it(`« moi » : ${nom} → brouillon gardé, message détaché, note affichée`, async () => {
        localStorage.setItem('dwm.ouvert', JSON.stringify({ v: 1, id: 3, nom: 'Règlement' }))
        localStorage.setItem('dwm.brouillon', JSON.stringify({ v: 3, content: 'texte modifié' }))
        message.content = 'texte modifié'
        compte.statut = 'inconnu'
        installerApi({ moi: rep() })
        const { chargerSession } = await import('../../src/state/compte.js')
        await chargerSession()
        expect(message.content).toBe('texte modifié')
        expect(localStorage.getItem('dwm.brouillon')).not.toBeNull()
        expect(bibliotheque.ouvert).toBeNull()
        if (nom === 'anonyme') expect(localStorage.getItem('dwm.ouvert')).toBeNull()
        else expect(JSON.parse(localStorage.getItem('dwm.ouvert'))).toEqual({ v: 1, id: 3, nom: 'Règlement' })
        expect(bibliotheque.noteSession).toBe(true)
        expect(bibliotheque.noteIndisponible).toBe(nom !== 'anonyme')
        const w = mount(EnregistrerMessage)
        expect(w.find('[role="alert"]').text()).toContain('Vos modifications sont gardées sur cet appareil')
        w.unmount()
      })
    }
  })

  it('« moi » indisponible pendant la session, message modifié : éditeur et brouillon gardés, note d’indisponibilité', async () => {
    await ouvrirConnecte()
    message.content = 'modifié'
    localStorage.setItem('dwm.brouillon', JSON.stringify({ v: 3, content: 'modifié' }))
    installerApi({ moi: ok({ accounts_available: false, reason: 'database_unavailable' }) })
    const { chargerSession } = await import('../../src/state/compte.js')
    await chargerSession()
    expect(message.content).toBe('modifié')
    expect(localStorage.getItem('dwm.brouillon')).not.toBeNull()
    expect(bibliotheque.ouvert).toBeNull()
    expect(JSON.parse(localStorage.getItem('dwm.ouvert'))).toEqual({ v: 1, id: 3, nom: 'Règlement' })
    expect(bibliotheque.noteIndisponible).toBe(true)
    const w = mount(EnregistrerMessage)
    expect(w.find('[role="alert"]').text()).toContain('rechargez la page plus tard')
    w.unmount()
  })

  it('démarrage avec « moi » indisponible puis rechargement connecté : message de nouveau ouvert, modifié si le brouillon diffère', async () => {
    localStorage.setItem('dwm.ouvert', JSON.stringify({ v: 1, id: 3, nom: 'Règlement' }))
    localStorage.setItem('dwm.brouillon', JSON.stringify({ v: 3, content: 'texte modifié' }))
    message.content = 'texte modifié'
    compte.statut = 'inconnu'
    installerApi({ moi: ok({ accounts_available: false, reason: 'database_unavailable' }) })
    const { chargerSession } = await import('../../src/state/compte.js')
    await chargerSession()
    expect(bibliotheque.ouvert).toBeNull()
    expect(localStorage.getItem('dwm.ouvert')).not.toBeNull()
    // Rechargement : la base est revenue, la session est valide.
    connecter()
    installerApi({ message: ok({ message: MSG(3, 'Règlement', { content: { v: 3, content: 'texte du compte' } }) }) })
    await restaurerOuvert()
    expect(bibliotheque.ouvert).toMatchObject({ id: 3, nom: 'Règlement' })
    expect(bibliotheque.noteSession).toBe(false)
    expect(modifie.value).toBe(true)
    const w = mount(EnregistrerMessage)
    await flushPromises()
    expect(w.text()).toContain('Modifications non enregistrées')
    w.unmount()
  })

  it('même scénario, brouillon identique au message enregistré : relié, sans pastille', async () => {
    await ouvrirConnecte()
    message.content = 'modifié'
    localStorage.setItem('dwm.brouillon', JSON.stringify({ v: 3, content: 'modifié' }))
    installerApi({ moi: ok({ accounts_available: false, reason: 'database_unavailable' }) })
    const { chargerSession } = await import('../../src/state/compte.js')
    await chargerSession()
    expect(localStorage.getItem('dwm.ouvert')).not.toBeNull()
    message.content = 'texte du compte'
    connecter()
    installerApi({ message: ok({ message: MSG(3, 'Règlement', { content: { v: 3, content: 'texte du compte' } }) }) })
    await restaurerOuvert()
    expect(bibliotheque.ouvert).toMatchObject({ id: 3 })
    expect(modifie.value).toBe(false)
  })

  it('403 csrf_failed puis « moi » indisponible : rien n’est vidé', async () => {
    await ouvrirConnecte()
    message.content = 'modifié'
    localStorage.setItem('dwm.brouillon', JSON.stringify({ v: 3, content: 'modifié' }))
    installerApi({
      'message-modification': ko(403, 'csrf_failed', 'Expiré.'),
      moi: ok({ accounts_available: false, reason: 'database_unavailable' }),
    })
    const r = await enregistrer()
    expect(r.ok).toBe(false)
    expect(message.content).toBe('modifié')
    expect(localStorage.getItem('dwm.brouillon')).not.toBeNull()
    expect(bibliotheque.noteSession).toBe(true)
  })

  it('« moi » indisponible sans modification, message ouvert : l’éditeur est vidé comme avant', async () => {
    await ouvrirConnecte()
    installerApi({ moi: ok({ accounts_available: false, reason: 'database_unavailable' }) })
    const { chargerSession } = await import('../../src/state/compte.js')
    await chargerSession()
    expect(message.content).toBe('')
    expect(bibliotheque.noteSession).toBe(false)
  })

  it('déconnexion volontaire : l’éditeur est vidé même modifié', async () => {
    await ouvrirConnecte()
    message.content = 'modifié'
    installerApi({ 'compte-deconnexion': ok({ authenticated: false }) })
    await deconnecter()
    expect(message.content).toBe('')
    expect(bibliotheque.ouvert).toBeNull()
    expect(bibliotheque.noteSession).toBe(false)
    expect(localStorage.getItem('dwm.brouillon')).toBeNull()
  })
})

describe('textes', () => {
  it('tailles, dates et nom proposé', () => {
    expect(formaterKo(1843)).toBe('1,8 Ko')
    expect(formaterKo(400)).toBe('0,4 Ko')
    const maintenant = new Date('2026-12-12T12:00:00').getTime()
    expect(dateModification('2026-12-12T10:00:00', maintenant)).toBe('Modifié il y a 2 h')
    expect(dateModification('2026-12-11T10:00:00', maintenant)).toBe('Modifié hier')
    expect(dateModification('2026-11-28T10:00:00', maintenant)).toMatch(/^Modifié le 28 nov/)
    expect(nomPropose({ embeds: [{ title: 'Soirée' }], content: 'x' })).toBe('Soirée')
    expect(nomPropose({ embeds: [], content: 'a'.repeat(100) })).toHaveLength(40)
    expect(nomPropose({ embeds: [], content: '' }, new Date('2026-12-12T09:00:00'))).toBe('Message du 12/12/2026')
  })
})

describe('webhooks enregistrés indisponibles (clé absente ou changée, architecture §17.6.4)', () => {
  it('bibliothèque : bandeau, et « Ajouter un webhook » désactivé avec explication', async () => {
    connecter()
    compte.webhooksDisponibles = false
    installerApi({})
    location.hash = '#/bibliotheque/webhooks'
    route.value = 'bibliotheque-webhooks'
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    const bandeau = w.find('#webhooks-indispo')
    expect(bandeau.attributes('role')).toBe('note')
    expect(bandeau.text()).toContain('indisponibles')
    const bouton = w.findAll('button').find((b) => b.text().includes('Ajouter un webhook'))
    expect(bouton.attributes('disabled')).toBeUndefined() // aria-disabled : atteignable au clavier, l'explication reste lue
    expect(bouton.attributes('aria-disabled')).toBe('true')
    expect(bouton.attributes('aria-describedby')).toBe('webhooks-indispo webhook-ajout-aide')
    w.unmount()
  })

  it('bibliothèque : rien de tout cela quand les webhooks sont disponibles', async () => {
    connecter()
    installerApi({})
    location.hash = '#/bibliotheque/webhooks'
    route.value = 'bibliotheque-webhooks'
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    expect(w.find('#webhooks-indispo').exists()).toBe(false)
    const bouton = w.findAll('button').find((b) => b.text().includes('Ajouter un webhook'))
    expect(bouton.attributes('disabled')).toBeUndefined()
    expect(bouton.attributes('aria-disabled')).toBeUndefined()
    w.unmount()
  })

  it('« Où envoyer ? » : radios des webhooks enregistrés grisés, lien collé à la main proposé', async () => {
    connecter()
    compte.webhooksDisponibles = false
    bibliotheque.webhooks = [WH(1, 'Annonces', 'a1b2')]
    const w = mount(ChoixWebhook, { attachTo: document.body })
    const radios = w.findAll('input[type="radio"]')
    expect(radios).toHaveLength(2)
    const bandeau = w.find('[role="note"]')
    expect(bandeau.exists()).toBe(true)
    expect(radios[0].attributes('disabled')).toBeDefined()
    expect(radios[0].attributes('aria-describedby')).toBe(bandeau.attributes('id'))
    expect(radios[1].attributes('disabled')).toBeUndefined()
    expect(w.find('#lien').exists()).toBe(true)
    w.unmount()
  })

  it('« Où envoyer ? » : radios actifs et pas de bandeau quand tout va bien', () => {
    connecter()
    bibliotheque.webhooks = [WH(1, 'Annonces', 'a1b2')]
    const w = mount(ChoixWebhook, { attachTo: document.body })
    expect(w.find('[role="note"]').exists()).toBe(false)
    expect(w.find('input[type="radio"]').attributes('disabled')).toBeUndefined()
    w.unmount()
  })
})

describe('changement de compte dans un autre onglet (403 puis « moi »)', () => {
  const moiAutre = (username) => ({
    accounts_available: true,
    authenticated: true,
    user: { username, theme: 'auto', created_at: '2026-11-03T10:00:00Z' },
    csrf_token: 'jeton-b',
    quotas: { webhooks: { used: 0, max: 50 }, messages: { used: 0, max: 200 } },
    max_message_bytes: 65536,
    webhooks_available: true,
  })

  async function ouvrirConnecte() {
    connecter()
    bibliotheque.messages = [MSG(3, 'Règlement')]
    bibliotheque.webhooks = [WH(1, 'Annonces', 'a1b2')]
    installerApi({
      'webhook-lien': ok({ url: LIEN }),
      message: ok({ message: MSG(3, 'Règlement', { content: { v: 3, content: 'texte du compte' } }) }),
    })
    await choisirEnregistre(bibliotheque.webhooks[0])
    await ouvrirMessage(3)
    expect(lienEnvoi.value).toBe(LIEN)
  }

  it('autre compte : la requête n’est pas rejouée, l’état de A est vidé', async () => {
    await ouvrirConnecte()
    message.content = 'nouveau texte'
    installerApi({
      'message-creation': ko(403, 'csrf_failed', 'La page a expiré.'),
      moi: ok(moiAutre('autre-compte')),
    })
    const r = await enregistrerSous('Copie')
    expect(r.ok).toBe(false)
    expect(r.message).toContain('Un autre compte s’est connecté')
    expect(appelsVers('message-creation')).toHaveLength(1) // jamais rejouée : aucune écriture dans le compte de B
    expect(appelsVers('moi')).toHaveLength(1)
    expect(compte.utilisateur.username).toBe('autre-compte')
    expect(compte.statut).toBe('connecte')
    expect(bibliotheque.messages).toEqual([])
    expect(bibliotheque.webhooks).toEqual([])
    expect(bibliotheque.ouvert).toBeNull()
    expect(localStorage.getItem('dwm.ouvert')).toBeNull()
    expect(destination.mode).toBe('manuel')
    expect(lienEnvoi.value).toBe('')
  })

  describe('retour sur l’onglet (visibilitychange)', () => {
    let t0 = Date.parse('2030-01-01T00:00:00Z')
    const retourSurOnglet = async () => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
      document.dispatchEvent(new Event('visibilitychange'))
      await flushPromises()
    }
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      t0 += 10 * DELAI_RELECTURE_MS // chaque test part hors du délai minimal
      vi.setSystemTime(t0)
    })
    afterEach(() => vi.useRealTimers())

    it('un autre compte : listes, message ouvert et destination sont oubliés', async () => {
      await ouvrirConnecte()
      installerApi({ moi: ok(moiAutre('autre-compte')) })
      await retourSurOnglet()
      expect(appelsVers('moi')).toHaveLength(1)
      expect(compte.utilisateur.username).toBe('autre-compte')
      expect(compte.statut).toBe('connecte')
      expect(bibliotheque.messages).toEqual([])
      expect(bibliotheque.webhooks).toEqual([])
      expect(bibliotheque.ouvert).toBeNull()
      expect(destination.mode).toBe('manuel')
      expect(lienEnvoi.value).toBe('')
    })

    it('délai minimal : pas de seconde relecture avant 30 s, puis une nouvelle', async () => {
      await ouvrirConnecte()
      installerApi({ moi: ok(moiAutre('milfister')) })
      await retourSurOnglet()
      await retourSurOnglet()
      expect(appelsVers('moi')).toHaveLength(1)
      vi.setSystemTime(t0 + DELAI_RELECTURE_MS + 1)
      await retourSurOnglet()
      expect(appelsVers('moi')).toHaveLength(2)
      expect(bibliotheque.messages).toHaveLength(1) // même compte : rien n'est vidé
    })

    it('« moi » indisponible : rien n’est vidé, le statut reste connecté, la note n’apparaît pas', async () => {
      await ouvrirConnecte()
      message.content = 'modifié sur cet appareil'
      localStorage.setItem('dwm.brouillon', JSON.stringify({ v: 3, content: 'modifié sur cet appareil' }))
      installerApi({ moi: ok({ accounts_available: false, reason: 'database_unavailable' }) })
      await retourSurOnglet()
      expect(appelsVers('moi')).toHaveLength(1)
      expect(compte.statut).toBe('connecte')
      expect(message.content).toBe('modifié sur cet appareil')
      expect(localStorage.getItem('dwm.brouillon')).not.toBeNull()
      expect(bibliotheque.ouvert).not.toBeNull()
      expect(localStorage.getItem('dwm.ouvert')).not.toBeNull()
      expect(bibliotheque.noteSession).toBe(false)
      expect(bibliotheque.messages).toHaveLength(1)
    })

    it('session finie : passage en anonyme avec l’avis', async () => {
      await ouvrirConnecte()
      installerApi({ moi: ok({ accounts_available: true, authenticated: false }) })
      await retourSurOnglet()
      expect(compte.statut).toBe('anonyme')
      expect(bibliotheque.ouvert).toBeNull()
    })

    it('anonyme : aucune relecture', async () => {
      installerApi({ moi: ok(moiAutre('autre-compte')) })
      await retourSurOnglet()
      expect(appelsVers('moi')).toHaveLength(0)
    })
  })

  it('autre compte avec des modifications non enregistrées : l’éditeur les garde', async () => {
    await ouvrirConnecte()
    message.content = 'modifié sur cet appareil'
    installerApi({ 'message-modification': ko(403, 'csrf_failed', 'Expiré.'), moi: ok(moiAutre('autre-compte')) })
    const r = await enregistrer()
    expect(r.ok).toBe(false)
    expect(appelsVers('message-modification')).toHaveLength(1)
    expect(message.content).toBe('modifié sur cet appareil')
    expect(bibliotheque.ouvert).toBeNull()
    expect(bibliotheque.noteSession).toBe(true)
  })

  it('même compte : la requête est rejouée une fois', async () => {
    await ouvrirConnecte()
    installerApi({
      'message-creation': vi
        .fn()
        .mockResolvedValueOnce(ko(403, 'csrf_failed', 'Expiré.'))
        .mockResolvedValueOnce(ok({ message: MSG(9, 'Copie'), quota: { used: 4, max: 200 } })),
      moi: ok(moiAutre('milfister')),
    })
    const r = await enregistrerSous('Copie')
    expect(r.ok).toBe(true)
    expect(appelsVers('message-creation')).toHaveLength(2)
    expect(bibliotheque.webhooks).toHaveLength(1)
  })

  it('« moi » anonyme : avis de session finie, erreur not_authenticated, pas de rejeu', async () => {
    await ouvrirConnecte()
    installerApi({ 'message-creation': ko(403, 'csrf_failed', 'La page a expiré.'), moi: ok({ authenticated: false }) })
    const r = await enregistrerSous('Copie')
    expect(r.ok).toBe(false)
    expect(appelsVers('message-creation')).toHaveLength(1)
    expect(compte.statut).toBe('anonyme')
    expect(compte.avis).toBe('Votre session a pris fin. Reconnectez-vous.')
    expect(lienEnvoi.value).toBe('')
    expect(bibliotheque.webhooks).toEqual([])
  })
})

describe('courses et états restants (enregistrement, déconnexion, session expirée)', () => {
  const differee = () => {
    let fin
    const p = new Promise((r) => (fin = r))
    return { p, fin }
  }

  it('« Nouveau message » pendant message-creation : l’éditeur vidé n’est pas lié au message créé', async () => {
    connecter()
    const d = differee()
    installerApi({ 'message-creation': () => d.p })
    message.content = 'Texte à enregistrer'
    const en = enregistrerSous('Copie')
    reinitialiser() // « Nouveau message » pendant la requête
    d.fin(ok({ message: MSG(9, 'Copie'), quota: { used: 4, max: 200 } }))
    const r = await en
    expect(r.ok).toBe(true)
    expect(bibliotheque.ouvert).toBeNull()
    expect(localStorage.getItem('dwm.ouvert')).toBeNull()
    expect(bibliotheque.messages.map((m) => m.id)).toEqual([9]) // le message existe bien dans la bibliothèque
  })

  it('déconnexion pendant message-creation ou pendant l’ouverture : rien n’est écrit', async () => {
    connecter()
    const d = differee()
    installerApi({ 'message-creation': () => d.p })
    const en = enregistrerSous('Copie')
    oublierCompte()
    compte.statut = 'anonyme' // comme deconnecter() / adopter()
    d.fin(ok({ message: MSG(9, 'Copie'), quota: { used: 4, max: 200 } }))
    await en
    expect(bibliotheque.ouvert).toBeNull()
    expect(bibliotheque.messages).toEqual([])

    connecter()
    const d2 = differee()
    installerApi({ message: () => d2.p })
    const ou = ouvrirMessage(3)
    oublierCompte()
    d2.fin(ok({ message: MSG(3, 'Règlement', { content: { v: 3, content: 'contenu du compte' } }) }))
    await ou
    expect(bibliotheque.ouvert).toBeNull()
    expect(message.content).toBe('')
  })

  it('deux ouvertures qui se croisent : seule la dernière s’applique', async () => {
    connecter()
    const d = differee()
    installerApi({
      message: (a) =>
        a.params.id === '3' ? d.p : ok({ message: MSG(4, 'Second', { content: { v: 3, content: 'second' } }) }),
    })
    const premiere = ouvrirMessage(3)
    await ouvrirMessage(4)
    d.fin(ok({ message: MSG(3, 'Premier', { content: { v: 3, content: 'premier' } }) }))
    await premiere
    expect(bibliotheque.ouvert.id).toBe(4)
    expect(message.content).toBe('second')
  })

  it('EnregistrerMessage : réussite, erreur, panneau et nom remis à zéro à la déconnexion et à la réinitialisation', async () => {
    connecter()
    installerApi({
      'message-creation': ok({ message: MSG(9, 'Copie'), quota: { used: 4, max: 200 } }),
      'message-modification': ko(400, 'invalid', 'Refusé.'),
    })
    const w = mount(EnregistrerMessage, { attachTo: document.body })
    message.content = 'Texte'
    // réussite visible, puis effacée par « Nouveau message »
    await w.find('button.btn').trigger('click')
    await w.find('#enreg-nom').setValue('Copie')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain('Message enregistré sous « Copie ».')
    reinitialiser()
    await flushPromises()
    expect(w.text()).not.toContain('Message enregistré sous')
    // panneau ouvert avec un nom, puis déconnexion
    await w.find('button.btn').trigger('click')
    expect(w.find('#enreg-nom').exists()).toBe(true)
    oublierCompte()
    connecter()
    await flushPromises()
    expect(w.find('#enreg-nom').exists()).toBe(false)
    // erreur effacée par la déconnexion
    message.content = 'Autre'
    await w.find('button.btn').trigger('click')
    await w.find('#enreg-nom').setValue('   ')
    await w.find('form').trigger('submit')
    expect(w.text()).toContain('Donnez un nom')
    oublierCompte()
    connecter()
    await flushPromises()
    expect(w.text()).not.toContain('Donnez un nom')
    w.unmount()
  })

  it('démarrage avec session expirée : le brouillon est gardé (dans le doute), le message est détaché, la note est affichée', () => {
    localStorage.setItem('dwm.ouvert', JSON.stringify({ v: 1, id: 3, nom: 'Règlement' }))
    localStorage.setItem('dwm.brouillon', JSON.stringify({ v: 3, content: 'contenu du compte' }))
    message.content = 'contenu du compte'
    expect(bibliotheque.ouvert).toBeNull() // pas encore restauré au démarrage
    oublierCompte({ sessionFinie: true }) // « moi » répond anonyme
    expect(localStorage.getItem('dwm.ouvert')).toBeNull()
    expect(localStorage.getItem('dwm.brouillon')).not.toBeNull()
    expect(message.content).toBe('contenu du compte')
    expect(bibliotheque.noteSession).toBe(true)
  })

  it('démarrage sans brouillon : rien à garder, le marqueur est effacé sans note', () => {
    localStorage.setItem('dwm.ouvert', JSON.stringify({ v: 1, id: 3, nom: 'Règlement' }))
    oublierCompte({ sessionFinie: true })
    expect(localStorage.getItem('dwm.ouvert')).toBeNull()
    expect(bibliotheque.noteSession).toBe(false)
  })

  it('déconnexion non confirmée : l’appareil oublie le compte et l’avis français est affiché', async () => {
    connecter()
    installerApi({ 'compte-deconnexion': ko(500, 'server_error', 'Erreur.') })
    const r = await deconnecter()
    expect(r.ok).toBe(false)
    expect(compte.statut).toBe('anonyme')
    expect(compte.utilisateur).toBeNull()
    expect(compte.avis).toBe("Le site n'a pas confirmé la déconnexion : votre session est peut-être encore ouverte. Rechargez la page, puis déconnectez-vous de nouveau.")
    connecter()
    installerApi({ 'compte-deconnexion': ok({ authenticated: false }) })
    await deconnecter()
    expect(compte.avis).toBe('')
  })

  it('« ＋ Nouveau message » de la bibliothèque passe par la confirmation de l’éditeur', async () => {
    connecter()
    installerApi({ messages: ok({ messages: [], quota: { used: 0, max: 200 }, max_size_bytes: 65536 }), webhooks: ok({ webhooks: [], quota: { used: 0, max: 50 } }) })
    const ed = mount(EditeurMessage, { attachTo: document.body })
    const w = mount(EcranBibliotheque, { attachTo: document.body })
    await flushPromises()
    message.content = 'Texte à ne pas perdre'
    await w.find('.hello-nouveau').trigger('click')
    await flushPromises()
    expect(location.hash).toBe('#/editeur')
    expect(document.body.textContent).toContain('Repartir d’un message vide ?')
    expect(message.content).toBe('Texte à ne pas perdre') // rien n'est effacé sans confirmation
    ;[...document.querySelectorAll('button')].find((b) => b.textContent.includes('Annuler')).click()
    await flushPromises()
    expect(message.content).toBe('Texte à ne pas perdre')
    // éditeur vide : pas de confirmation, repart de zéro
    reinitialiser()
    await w.find('.hello-nouveau').trigger('click')
    await flushPromises()
    expect(document.body.textContent).not.toContain('Repartir d’un message vide ?')
    w.unmount()
    ed.unmount()
  })
})
