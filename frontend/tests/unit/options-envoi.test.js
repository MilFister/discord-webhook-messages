import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import App from '../../src/App.vue'
import { remplacer, route } from '../../src/state/route.js'
import { webhook } from '../../src/state/webhook.js'
import EditeurMessage from '../../src/components/EditeurMessage.vue'
import EnvoiMessage from '../../src/components/EnvoiMessage.vue'
import { construireCorps, envoyerMessage, messageEnvoi } from '../../src/discord/transport.js'
import { masquerApercusLiens } from '../../src/discord/liens.js'
import { raisonIndisponible } from '../../src/discord/webhook.js'
import { LIMITES } from '../../src/discord/limits.js'
import { appliquer, donneesBrouillon, message, reinitialiser } from '../../src/state/message.js'
import { CLE_BROUILLON, ecrireBrouillon, lireBrouillon } from '../../src/state/brouillon.js'

globalThis.__APP_VERSION__ = 'test'

const ID = '123456789012345678'
const JETON = 'SecretTokenAbc123_-xyz'
const LIEN = `https://discord.com/api/webhooks/${ID}/${JETON}`
const FIL = '1048213377040150001'

const reponse = (status, corps) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: () => null },
  json: async () => {
    if (corps === undefined) throw new Error('pas de JSON')
    return corps
  },
})
const faux = (status = 200, corps) => vi.fn(async () => reponse(status, corps))
const corpsEnvoye = (f) => JSON.parse(f.mock.calls[0][1].body)

describe('silencieux : flags', () => {
  it('absent par défaut', () => {
    expect('flags' in construireCorps({ content: 'a' })).toBe(false)
  })
  it('seul : bit 4096', () => {
    expect(construireCorps({ content: 'a', silencieux: true }).flags).toBe(4096)
    expect(LIMITES.drapeauSilencieux).toBe(4096)
  })
  it('combiné aux liens masqués : 4096, jamais le bit 4', () => {
    const c = construireCorps({ content: 'https://a.fr', silencieux: true, masquerLiens: true })
    expect(c.flags).toBe(4096)
    expect(c.flags & 4).toBe(0)
    const d = construireCorps({ content: 'https://a.fr', masquerLiens: true })
    expect('flags' in d).toBe(false)
  })
})

describe('masquerApercusLiens', () => {
  it('lien brut', () => {
    expect(masquerApercusLiens('Voir https://a.fr/x?y=1 ici')).toBe('Voir <https://a.fr/x?y=1> ici')
    expect(masquerApercusLiens('Voir https://a.fr.')).toBe('Voir <https://a.fr>.')
  })
  it('lien masqué', () => {
    expect(masquerApercusLiens('[le site](https://a.fr/x)')).toBe('[le site](<https://a.fr/x>)')
    expect(masquerApercusLiens('[https://a.fr](https://a.fr)')).toBe('[https://a.fr](<https://a.fr>)')
  })
  it('parenthèses dans l’adresse', () => {
    expect(masquerApercusLiens('voir https://fr.wikipedia.org/wiki/Paris_(France) ici')).toBe('voir <https://fr.wikipedia.org/wiki/Paris_(France)> ici')
    expect(masquerApercusLiens('voir https://fr.wikipedia.org/wiki/Paris_(France).')).toBe('voir <https://fr.wikipedia.org/wiki/Paris_(France)>.')
    expect(masquerApercusLiens('(voir https://x.fr)')).toBe('(voir <https://x.fr>)')
    expect(masquerApercusLiens('(voir https://x.fr/a_(b))')).toBe('(voir <https://x.fr/a_(b)>)')
    expect(masquerApercusLiens('[plan](https://fr.wikipedia.org/wiki/X_(Y))')).toBe('[plan](<https://fr.wikipedia.org/wiki/X_(Y)>)')
  })
  it('marqueurs de mise en forme', () => {
    expect(masquerApercusLiens('https://x.fr/*a*')).toBe('<https://x.fr/*a*>')
    expect(masquerApercusLiens('**https://x.fr**')).toBe('**<https://x.fr>**')
    expect(masquerApercusLiens('||https://x.fr||')).toBe('||<https://x.fr>||')
    expect(masquerApercusLiens('_https://x.fr_')).toBe('_<https://x.fr>_')
  })
  it('déjà entre chevrons : inchangé', () => {
    const t = 'Voir <https://a.fr> et [x](<https://b.fr>)'
    expect(masquerApercusLiens(t)).toBe(t)
    expect(masquerApercusLiens(masquerApercusLiens('https://a.fr'))).toBe('<https://a.fr>')
  })
  it('code en ligne et blocs de code non touchés', () => {
    const t = 'a `https://a.fr` b ``x https://c.fr`` c\n```js\nfetch("https://b.fr")\n```\nhttps://d.fr'
    expect(masquerApercusLiens(t)).toBe(t.replace('https://d.fr', '<https://d.fr>'))
    expect(masquerApercusLiens('```\nhttps://a.fr')).toBe('```\nhttps://a.fr')
  })
  it('sans lien : identique', () => {
    expect(masquerApercusLiens('Bonjour *tout* le monde')).toBe('Bonjour *tout* le monde')
    expect(masquerApercusLiens('')).toBe('')
  })
  it('à l’envoi seulement : l’état et les embeds restent intacts', () => {
    const embeds = [{ id: 'e', title: 'T', url: 'https://e.fr', description: 'https://f.fr', color: '#C2561A', author: {}, fields: [] }]
    const etat = { content: 'https://a.fr', masquerLiens: true, embeds }
    const c = construireCorps(etat)
    expect(c.content).toBe('<https://a.fr>')
    expect(etat.content).toBe('https://a.fr')
    expect(c.embeds[0].url).toBe('https://e.fr')
    expect(c.embeds[0].description).toBe('https://f.fr')
    expect(c.flags).toBeUndefined()
  })
})

describe('fil : thread_id', () => {
  it('JSON : wait=true et thread_id dans l’URL', async () => {
    const f = faux(200, {})
    const r = await envoyerMessage(LIEN, { content: 'a', fil: true, filId: ` ${FIL} ` }, { fetch: f })
    expect(r).toEqual({ ok: true, fil: true })
    expect(f.mock.calls[0][0]).toBe(`${LIEN}?wait=true&thread_id=${FIL}`)
    expect(corpsEnvoye(f).thread_name).toBeUndefined()
  })
  it('sans fil : pas de thread_id', async () => {
    const f = faux(200, {})
    await envoyerMessage(LIEN, { content: 'a', fil: false, filId: FIL }, { fetch: f })
    expect(f.mock.calls[0][0]).toBe(LIEN + '?wait=true')
  })
  it('avec fichiers : thread_id dans l’URL, options dans payload_json', async () => {
    const f = faux(200, {})
    const file = new File(['x'], 'a.txt')
    await envoyerMessage(LIEN, { content: 'https://a.fr', silencieux: true, masquerLiens: true, fil: true, filId: FIL, fichiers: [{ id: 1, nom: 'a.txt', taille: 1, file }] }, { fetch: f })
    expect(f.mock.calls[0][0]).toBe(`${LIEN}?wait=true&thread_id=${FIL}`)
    const donnees = f.mock.calls[0][1].body
    expect(donnees).toBeInstanceOf(FormData)
    const json = JSON.parse(donnees.get('payload_json'))
    expect(json.flags).toBe(4096)
    expect(json.content).toBe('<https://a.fr>')
  })
})

describe('forum : thread_name', () => {
  it('dans le corps JSON, titre rogné', async () => {
    const f = faux(200, {})
    const r = await envoyerMessage(LIEN, { content: 'a', forum: true, forumTitre: '  Annonce  ' }, { fetch: f })
    expect(r).toEqual({ ok: true, forum: true })
    expect(corpsEnvoye(f).thread_name).toBe('Annonce')
    expect(f.mock.calls[0][0]).toBe(LIEN + '?wait=true')
  })
  it('dans payload_json avec fichiers', async () => {
    const f = faux(200, {})
    const file = new File(['x'], 'a.txt')
    await envoyerMessage(LIEN, { content: 'a', forum: true, forumTitre: 'Annonce', fichiers: [{ id: 1, nom: 'a.txt', taille: 1, file }] }, { fetch: f })
    expect(JSON.parse(f.mock.calls[0][1].body.get('payload_json')).thread_name).toBe('Annonce')
  })
  it('absent si forum décoché', () => {
    expect('thread_name' in construireCorps({ content: 'a', forum: false, forumTitre: 'T' })).toBe(false)
  })
  it('fil et forum ensemble : le fil l’emporte, pas de thread_name', async () => {
    const f = faux(200, {})
    await envoyerMessage(LIEN, { content: 'a', fil: true, filId: FIL, forum: true, forumTitre: 'T' }, { fetch: f })
    expect(corpsEnvoye(f).thread_name).toBeUndefined()
  })
})

describe('blocage avant envoi', () => {
  const base = { webhookUrl: LIEN, statut: 'ok', content: 'Salut' }
  it('prêt sans option', () => expect(raisonIndisponible(base)).toBeNull())
  it('fil : identifiant vide ou invalide', () => {
    expect(raisonIndisponible({ ...base, fil: true, filId: '' })).toMatch(/identifiant du fil/)
    expect(raisonIndisponible({ ...base, fil: true, filId: '1234' })).toMatch(/de 17 à 20/)
    expect(raisonIndisponible({ ...base, fil: true, filId: 'abc' + FIL })).toMatch(/chiffres/)
    expect(raisonIndisponible({ ...base, fil: true, filId: '1'.repeat(21) })).toMatch(/17 à 20/)
    expect(raisonIndisponible({ ...base, fil: true, filId: FIL })).toBeNull()
    expect(raisonIndisponible({ ...base, fil: false, filId: '12' })).toBeNull()
  })
  it('forum : titre vide ou trop long', () => {
    expect(raisonIndisponible({ ...base, forum: true, forumTitre: '  ' })).toMatch(/titre du post/)
    expect(raisonIndisponible({ ...base, forum: true, forumTitre: 'a'.repeat(101) })).toMatch(/dépasse de 1 caractère/)
    expect(raisonIndisponible({ ...base, forum: true, forumTitre: 'a'.repeat(LIMITES.filTitre) })).toBeNull()
    expect(LIMITES.filTitre).toBe(100)
  })
  it('fil et forum cochés ensemble', () => {
    expect(raisonIndisponible({ ...base, fil: true, filId: FIL, forum: true, forumTitre: 'T' })).toMatch(/pas les deux/)
  })
})

describe('erreurs Discord traduites', () => {
  const cas = async (status, corps, msg) => {
    const f = faux(status, corps)
    const r = await envoyerMessage(LIEN, msg, { fetch: f })
    return { r, m: messageEnvoi(r) }
  }
  const fil = { content: 'a', fil: true, filId: FIL }
  it('10003 : fil introuvable', async () => {
    const { r, m } = await cas(404, { code: 10003, message: 'Unknown Channel' }, fil)
    expect(r.erreur).toBe('fil')
    expect(m.texte).toMatch(/ne trouve pas ce fil/)
    expect(m.texte).not.toMatch(/supprimé/)
  })
  it('404 avec fil : fil, pas webhook supprimé', async () => {
    expect((await cas(404, undefined, fil)).r.erreur).toBe('fil')
  })
  it('404 sans fil : webhook supprimé', async () => {
    expect((await cas(404, { code: 10015 }, { content: 'a' })).r.erreur).toBe('supprime')
  })
  it('404 Unknown Webhook (10015) avec fil : webhook supprimé', async () => {
    expect((await cas(404, { code: 10015 }, fil)).r.erreur).toBe('supprime')
  })
  it('220001 : forum sans titre ni fil', async () => {
    const { r, m } = await cas(400, { code: 220001, message: 'Webhooks posting to forum channels must have a thread_name or thread_id' }, { content: 'a' })
    expect(r.erreur).toBe('forumSansTitre')
    expect(m.texte).toMatch(/Ce salon est un forum/)
  })
  it('220003 : titre sans forum', async () => {
    const { r, m } = await cas(400, { code: 220003, message: 'Webhooks can only create threads in forum channels' }, { content: 'a', forum: true, forumTitre: 'T' })
    expect(r.erreur).toBe('pasForum')
    expect(m.texte).toMatch(/n’est pas un forum/)
  })
  it('50083 : fil archivé', async () => {
    const { r, m } = await cas(400, { code: 50083, message: 'Thread is archived' }, fil)
    expect(r.erreur).toBe('filArchive')
    expect(m.texte).toMatch(/archivé/)
  })
  it('aucun jeton dans les textes', async () => {
    for (const [s, c] of [[404, { code: 10003, message: JETON }], [400, { code: 220001, message: JETON }], [400, { code: 50083, message: JETON }]]) {
      const { m } = await cas(s, c, fil)
      expect(JSON.stringify(m)).not.toContain(JETON)
    }
  })
  it('bandeau de réussite', () => {
    expect(messageEnvoi({ ok: true }).titre).toBe('Message envoyé')
    expect(messageEnvoi({ ok: true, fil: true }).titre).toBe('Message envoyé dans le fil')
    expect(messageEnvoi({ ok: true, forum: true }).titre).toBe('Post de forum créé')
  })
})

describe('état et brouillon', () => {
  beforeEach(() => {
    localStorage.clear()
    reinitialiser()
  })
  it('valeurs par défaut', () => {
    expect(message).toMatchObject({ silencieux: false, masquerLiens: false, fil: false, filId: '', forum: false, forumTitre: '' })
  })
  it('les options sont gardées dans le brouillon v3 et relues', () => {
    Object.assign(message, { content: 'a', silencieux: true, masquerLiens: true, fil: true, filId: FIL, forumTitre: 'T' })
    expect(ecrireBrouillon()).toBe(true)
    const d = lireBrouillon()
    expect(d).toMatchObject({ v: 3, silencieux: true, masquerLiens: true, fil: true, filId: FIL, forum: false, forumTitre: 'T' })
    expect(JSON.stringify(donneesBrouillon())).not.toContain('webhookUrl')
  })
  it.each([1, 2, 3])('ancien brouillon v%i sans options : relu sans perte, défauts', (v) => {
    localStorage.setItem(CLE_BROUILLON, JSON.stringify({ v, content: 'Texte', username: 'Bot', avatar_url: '', ...(v > 1 ? { embeds: [] } : {}) }))
    const d = lireBrouillon()
    expect(d).toMatchObject({ v: 3, content: 'Texte', username: 'Bot', proteger: true, silencieux: false, masquerLiens: false, fil: false, filId: '', forum: false, forumTitre: '' })
  })
  it('fil et forum à la fois dans un brouillon : seul le fil reste', () => {
    localStorage.setItem(CLE_BROUILLON, JSON.stringify({ v: 3, content: 'a', fil: true, filId: FIL, forum: true, forumTitre: 'T' }))
    const d = lireBrouillon()
    expect(d.fil).toBe(true)
    expect(d.forum).toBe(false)
    appliquer({ ...d })
    expect(message.forum).toBe(false)
  })
  it('« Nouveau message » remet tout par défaut', () => {
    Object.assign(message, { silencieux: true, masquerLiens: true, fil: true, filId: FIL, forum: true, forumTitre: 'T', proteger: false })
    reinitialiser()
    expect(message).toMatchObject({ silencieux: false, masquerLiens: false, fil: false, filId: '', forum: false, forumTitre: '', proteger: true })
  })
})

describe('composant partagé', () => {
  beforeEach(() => {
    localStorage.clear()
    reinitialiser()
  })
  it('l’éditeur a la section 7, au sommaire, avec la phrase de protection', async () => {
    const w = mount(EditeurMessage, { attachTo: document.body })
    await flushPromises()
    expect(w.find('#s7 h2').text()).toBe('7. Options d’envoi')
    expect(w.find('.rail').text()).toContain('7. Options d’envoi')
    expect(w.find('#s7').text()).toContain('elle est activée')
    message.proteger = false
    await flushPromises()
    expect(w.find('#s7').text()).toContain('elle est désactivée')
    w.unmount()
  })
  it('le même état est partagé entre l’éditeur et l’écran d’envoi', async () => {
    const e = mount(EditeurMessage, { attachTo: document.body })
    const v = mount(EnvoiMessage, { attachTo: document.body })
    await flushPromises()
    expect(v.text()).toContain('Protéger les notifications')
    expect(e.find('#s7').text()).not.toContain('Protéger les notifications')

    await e.find('#s7 input[type=checkbox]').setValue(true) // silencieux
    expect(message.silencieux).toBe(true)
    expect(v.findAll('.options-envoi input[type=checkbox]')[1].element.checked).toBe(true)

    await v.find('#envoi-fil-id').exists() // pas encore ouvert
    expect(v.find('#envoi-fil-id').exists()).toBe(false)
    await e.findAll('#s7 input[type=checkbox]')[2].setValue(true) // fil
    expect(v.find('#envoi-fil-id').exists()).toBe(true)
    await v.find('#envoi-fil-id').setValue(FIL)
    expect(e.find('#editeur-fil-id').element.value).toBe(FIL)

    await v.findAll('.options-envoi input[type=checkbox]')[0].setValue(false) // protéger
    expect(message.proteger).toBe(false)
    expect(e.find('#s7').text()).toContain('elle est désactivée')
    e.unmount()
    v.unmount()
  })
  it('écran d’envoi : décocher la protection annonce l’avertissement @everyone une seule fois', async () => {
    message.content = 'Bonjour @everyone'
    const v = mount(EnvoiMessage, { attachTo: document.body })
    await flushPromises()
    const zoneNote = v.find('#envoi-note-protection')
    const zoneOpt = v.find('#envoi-alerte-tous')
    expect(zoneNote.attributes('aria-live')).toBeUndefined()
    expect(zoneOpt.attributes('aria-live')).toBe('polite')
    expect(zoneOpt.attributes('aria-atomic')).toBe('true')
    expect(zoneNote.text()).toContain('Protection des notifications activée')
    expect(zoneOpt.text()).toBe('')
    await v.findAll('.options-envoi input[type=checkbox]')[0].setValue(false)
    expect(v.find('#envoi-note-protection').element).toBe(zoneNote.element)
    expect(zoneNote.text()).toContain('Protection des notifications désactivée')
    expect(zoneNote.text()).not.toContain('@everyone')
    expect(zoneOpt.text()).toContain('tout le salon sera prévenu')
    message.content = 'Bonjour'
    await flushPromises()
    expect(zoneOpt.text()).toBe('')
    v.unmount()
  })
  it('écran d’envoi : avec @everyone et la protection décochée, un seul élément contient « @everyone ou @here »', async () => {
    message.content = 'Bonjour @everyone'
    const v = mount(EnvoiMessage, { attachTo: document.body })
    await flushPromises()
    await v.findAll('.options-envoi input[type=checkbox]')[0].setValue(false)
    const contient = (n) => n.text().includes('@everyone ou @here')
    const feuilles = v.findAll('*').filter((n) => contient(n) && ![...n.element.children].some((c) => c.textContent.includes('@everyone ou @here')))
    expect(feuilles).toHaveLength(1)
    expect(v.find('#envoi-alerte-tous').element.contains(feuilles[0].element)).toBe(true)
    v.unmount()
  })
  it('fil et forum s’excluent, champs avec aria-invalid et erreur reliée', async () => {
    const w = mount(EditeurMessage, { attachTo: document.body })
    await flushPromises()
    const [, , fil, forum] = w.findAll('#s7 input[type=checkbox]')
    await fil.setValue(true)
    const champ = w.find('#editeur-fil-id')
    expect(champ.attributes('aria-invalid')).toBe('true')
    expect(champ.attributes('aria-describedby')).toContain('editeur-err-fil')
    expect(w.find('#editeur-err-fil').exists()).toBe(true)
    await champ.setValue(FIL)
    expect(champ.attributes('aria-invalid')).toBe('false')

    await forum.setValue(true)
    expect(message.fil).toBe(false)
    expect(message.forum).toBe(true)
    expect(fil.element.checked).toBe(false)
    expect(w.find('#editeur-fil-id').exists()).toBe(false)
    expect(w.find('#s7 [data-exclusion]').text()).toContain('« Publier dans un fil » a été décoché')
    const titre = w.find('#editeur-forum-titre')
    expect(titre.attributes('aria-invalid')).toBe('true')
    await titre.setValue('Annonce')
    expect(w.find('#editeur-cnt-titre').text()).toBe('7 / 100')
    await fil.setValue(true)
    expect(message.forum).toBe(false)
    w.unmount()
  })
})

describe('écran d’envoi : cocher fil ou forum ne renvoie pas à l’éditeur', () => {
  let app
  beforeEach(async () => {
    vi.stubGlobal('fetch', vi.fn(async () => reponse(200, { ok: true, data: { installed: true } })))
    localStorage.clear()
    reinitialiser()
    message.webhookUrl = LIEN
    message.content = 'Salut'
    webhook.statut = 'ok'
    remplacer('envoi')
    app = mount(App, { attachTo: document.body })
    await flushPromises()
    webhook.statut = 'ok'
    await flushPromises()
  })
  afterEach(() => {
    app.unmount()
    remplacer('editeur')
    vi.unstubAllGlobals()
  })
  const bouton = () => app.find('.bar-envoi button.pri')
  const cases = () => app.findAll('.page-envoi .options-envoi input[type=checkbox]')

  it('fil : on reste sur l’envoi, champ ouvert, bouton décrit par la raison, réactivé avec un identifiant valide', async () => {
    expect(route.value).toBe('envoi')
    expect(bouton().attributes('aria-disabled')).toBe('false')
    await cases()[3].setValue(true)
    await flushPromises()
    expect(route.value).toBe('envoi')
    expect(app.find('.page-envoi').exists()).toBe(true)
    expect(app.find('#envoi-fil-id').exists()).toBe(true)
    expect(bouton().attributes('aria-disabled')).toBe('true')
    const id = bouton().attributes('aria-describedby')
    expect(app.find(`#${id} .why`).text()).not.toBe('')
    expect(app.find('.page-envoi .note.ok').exists()).toBe(false)
    await app.find('#envoi-fil-id').setValue(FIL)
    expect(route.value).toBe('envoi')
    expect(bouton().attributes('aria-disabled')).toBe('false')
    expect(app.find('.page-envoi .note.ok').exists()).toBe(true)
    await app.find('#envoi-fil-id').setValue('12')
    expect(route.value).toBe('envoi')
    expect(bouton().attributes('aria-disabled')).toBe('true')
  })

  it('forum : titre vide bloque, titre saisi réactive, sans quitter l’écran', async () => {
    await cases()[4].setValue(true)
    await flushPromises()
    expect(route.value).toBe('envoi')
    expect(app.find('#envoi-forum-titre').exists()).toBe(true)
    expect(bouton().attributes('aria-disabled')).toBe('true')
    expect(app.find(`#${bouton().attributes('aria-describedby')} .why`).text()).toMatch(/titre du post/)
    await app.find('#envoi-forum-titre').setValue('Annonce')
    expect(bouton().attributes('aria-disabled')).toBe('false')
    await app.find('#envoi-forum-titre').setValue('')
    expect(route.value).toBe('envoi')
    expect(bouton().attributes('aria-disabled')).toBe('true')
  })
})

describe('liens masqués : les chevrons comptent dans la limite', () => {
  const base = { webhookUrl: LIEN, statut: 'ok' }
  const texte = 'a'.repeat(1980) + ' https://exemple.fr'
  it('1 999 caractères saisis, 2 001 envoyés : bloqué seulement si les liens sont masqués', () => {
    expect([...texte].length).toBe(1999)
    expect(raisonIndisponible({ ...base, content: texte })).toBeNull()
    const r = raisonIndisponible({ ...base, content: texte, masquerLiens: true })
    expect(r).toContain('dépasse de 1 caractère')
    expect(r).toContain('Masquer l’aperçu des liens')
  })
  it('pile à la limite une fois les chevrons ajoutés : autorisé', () => {
    const t = 'a'.repeat(1979) + ' https://exemple.fr'
    expect([...masquerApercusLiens(t)].length).toBe(LIMITES.contenu)
    expect(raisonIndisponible({ ...base, content: t, masquerLiens: true })).toBeNull()
  })
})
