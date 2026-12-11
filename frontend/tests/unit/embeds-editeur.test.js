import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const src = (...chemin) => join(process.cwd(), 'src', ...chemin) // vitest tourne dans frontend/
import EditeurMessage from '../../src/components/EditeurMessage.vue'
import ApercuDiscord from '../../src/components/ApercuDiscord.vue'
import App from '../../src/App.vue'
import { embedVide } from '../../src/discord/embeds.js'
import { envoyerMessage } from '../../src/discord/transport.js'
import { message, reinitialiser } from '../../src/state/message.js'
import { CLE_BROUILLON } from '../../src/state/brouillon.js'
import { demarrerVerification, utiliserFetch } from '../../src/state/webhook.js'
import { reinitialiserEnvoi, utiliserFetchEnvoi } from '../../src/state/envoi.js'
import { remplacer, route } from '../../src/state/route.js'

globalThis.__APP_VERSION__ = 'test'

const ID = '123456789012345678'
const JETON = 'SecretTokenAbc123_-xyz'
const LIEN = `https://discord.com/api/webhooks/${ID}/${JETON}`

let w
beforeEach(() => {
  localStorage.clear()
  reinitialiser()
  reinitialiserEnvoi()
  remplacer('editeur')
})
afterEach(() => {
  w?.unmount()
  w = null
})

const monter = () => (w = mount(EditeurMessage, { attachTo: document.body }))
const boutonAjout = () => w.find('#ajouter-embed')
const cartes = () => w.findAll('details.card')
const texteBouton = (b) => b.text().replace(/\s+/g, ' ').trim()
const bouton = (carte, texte) => carte.findAll('button').find((b) => texteBouton(b).includes(texte))
async function ajouter(n = 1) {
  for (let i = 0; i < n; i++) await boutonAjout().trigger('click')
}
const apercu = () => w.find('.dc')

describe('section Embeds de l’éditeur', () => {
  it('ajouter un embed ouvre une carte avec titre, description, couleur, auteur, champs, images, pied et date', async () => {
    monter()
    expect(w.find('#s4 h2').text()).toContain('4. Embeds')
    expect(w.text()).toContain('Aucun embed pour l’instant.')
    await ajouter()
    expect(cartes()).toHaveLength(1)
    const c = cartes()[0]
    expect(c.attributes('open')).toBeDefined()
    const resume = c.find('summary').text()
    expect(resume).toContain('Embed 1')
    for (const libelle of ['Titre', 'Lien du titre', 'Description', 'Couleur de la barre', 'Auteur', 'Champs (0 / 25)', 'Image et miniature', 'Pied de page et date']) {
      expect(c.text(), libelle).toContain(libelle)
    }
    expect(c.findAll('.pal input[type=radio]')).toHaveLength(7)
    expect(c.find('input[type=color]').exists()).toBe(true)
    expect(c.find('input[type=datetime-local]').exists()).toBe(true)
    expect(c.find('.tb').exists()).toBe(true) // même barre d'outils que le texte
    expect(boutonAjout().text()).toContain('Ajouter un embed (1 / 10)')
  })

  it('jusqu’à 10 embeds : le onzième est refusé et expliqué', async () => {
    monter()
    await ajouter(10)
    expect(cartes()).toHaveLength(10)
    expect(boutonAjout().attributes('aria-disabled')).toBe('true')
    expect(w.find('#limite-embeds').text()).toContain('10 embeds au plus')
    await boutonAjout().trigger('click')
    expect(message.embeds).toHaveLength(10)
    expect(bouton(cartes()[0], 'Dupliquer').attributes('aria-disabled')).toBe('true')
  })

  it('les cartes sont repliables : replier retire le détail, déplier le remet', async () => {
    monter()
    await ajouter()
    const c = cartes()[0]
    c.element.open = false
    await c.trigger('toggle')
    expect(message.embeds[0].ouvert).toBe(false)
    expect(c.find('.body').exists()).toBe(false)
    c.element.open = true
    await c.trigger('toggle')
    expect(c.find('.body').exists()).toBe(true)
  })

  it('dupliquer, déplacer et supprimer (avec confirmation nommée et Annuler)', async () => {
    monter()
    await ajouter(2)
    await w.find(`[id="${message.embeds[0].cle}-titre"]`).setValue('Premier')
    await w.find(`[id="${message.embeds[1].cle}-titre"]`).setValue('Second')

    await bouton(cartes()[0], 'Dupliquer').trigger('click')
    expect(message.embeds.map((e) => e.titre)).toEqual(['Premier', 'Premier', 'Second'])
    expect(w.find('[role=status][aria-live]').text()).toContain('dupliqué')

    await bouton(cartes()[2], 'Monter').trigger('click')
    expect(message.embeds.map((e) => e.titre)).toEqual(['Premier', 'Second', 'Premier'])
    await bouton(cartes()[0], 'Descendre').trigger('click')
    expect(message.embeds.map((e) => e.titre)).toEqual(['Second', 'Premier', 'Premier'])
    // premier ↑ et dernier ↓ : visibles mais grisés et sans effet
    expect(bouton(cartes()[0], 'Monter').attributes('aria-disabled')).toBe('true')
    await bouton(cartes()[0], 'Monter').trigger('click')
    expect(message.embeds.map((e) => e.titre)).toEqual(['Second', 'Premier', 'Premier'])

    await bouton(cartes()[0], 'Supprimer l’embed').trigger('click')
    const dlg = w.find('[role=alertdialog]')
    expect(dlg.text()).toContain('Supprimer l’embed 1 « Second » ?')
    await dlg.findAll('button')[0].trigger('click') // Annuler
    expect(message.embeds).toHaveLength(3)
    expect(w.find('[role=alertdialog]').exists()).toBe(false)
    await bouton(cartes()[0], 'Supprimer l’embed').trigger('click')
    await w.find('[role=alertdialog] .btn.dng').trigger('click')
    expect(message.embeds.map((e) => e.titre)).toEqual(['Premier', 'Premier'])
  })

  it('champs : ajouter, en ligne, déplacer, dupliquer, supprimer, limite de 25', async () => {
    monter()
    await ajouter()
    const e = message.embeds[0]
    const c = () => cartes()[0]
    const ouvrirChamps = async () => {
      const sub = c().findAll('details.sub').find((d) => d.text().startsWith('Champs'))
      sub.element.open = true
    }
    await ouvrirChamps()
    await w.find(`[id="${e.cle}-ajouter-champ"]`).trigger('click')
    await w.find(`[id="${e.cle}-ajouter-champ"]`).trigger('click')
    expect(e.champs).toHaveLength(2)
    const [a, b] = e.champs
    await w.find(`[id="${e.cle}-c${a.cle}-nom"]`).setValue('Date')
    await w.find(`[id="${e.cle}-c${a.cle}-valeur"]`).setValue('Vendredi')
    await w.find(`[id="${e.cle}-c${b.cle}-nom"]`).setValue('Lieu')
    await w.find(`[id="${e.cle}-c${b.cle}-valeur"]`).setValue('Salon')
    await c().findAll('.fld input[type=checkbox]')[0].setValue(true)
    expect(e.champs[0].enLigne).toBe(true)
    await w.find(`[id="${e.cle}-c${b.cle}-monter"]`).trigger('click')
    expect(e.champs.map((x) => x.nom)).toEqual(['Lieu', 'Date'])
    await w.find(`[id="${e.cle}-c${a.cle}-supprimer"]`).trigger('click')
    expect(w.find('[role=alertdialog]').text()).toContain('le champ 2 « Date »')
    await w.find('[role=alertdialog] .btn.dng').trigger('click')
    expect(e.champs.map((x) => x.nom)).toEqual(['Lieu'])
    for (let i = 0; i < 30; i++) await w.find(`[id="${e.cle}-ajouter-champ"]`).trigger('click')
    expect(e.champs).toHaveLength(25)
    expect(w.find(`[id="${e.cle}-ajouter-champ"]`).attributes('aria-disabled')).toBe('true')
    expect(c().text()).toContain('Limite atteinte : 25 champs')
  })

  it('couleur : pastille, sélecteur natif, retrait', async () => {
    monter()
    await ajouter()
    const c = cartes()[0]
    await c.findAll('.pal input')[4].setValue(true)
    expect(message.embeds[0].couleur).toBe('#2563b8')
    expect(c.text()).toContain('Couleur choisie : Bleu (#2563b8)')
    const natif = c.find('input[type=color]')
    natif.element.value = '#112233'
    await natif.trigger('input')
    expect(message.embeds[0].couleur).toBe('#112233')
    expect(c.text()).toContain('personnalisée')
    await bouton(c, 'Retirer la couleur').trigger('click')
    expect(message.embeds[0].couleur).toBe('')
  })

  it('compteurs en direct ; dépassement : bouton grisé et expliqué en français ; corrigé : réactivé', async () => {
    monter()
    message.webhookUrl = LIEN
    await ajouter()
    const id = message.embeds[0].cle
    await w.find(`[id="${id}-titre"]`).setValue('a'.repeat(257))
    const cnt = w.find(`[id="${id}-titre-cnt"]`)
    expect(cnt.text().replace(/[  ]/g, ' ')).toBe('✖ 257 / 256')
    expect(cnt.classes()).toContain('over')
    expect(w.find(`[id="${id}-titre"]`).attributes('aria-invalid')).toBe('true')
    expect(w.find('.col-ed .note.er').text()).toContain('Le titre dépasse de 1 caractère')
    expect(w.find('summary .chip').text()).toBe('à corriger')
    const lim = w.findAll('.bar .lim').map((x) => x.text().replace(/[  ]/g, ' '))
    expect(lim.some((t) => t.startsWith('Embeds, caractères') && t.includes('✖'))).toBe(false)
    expect(lim.some((t) => t.startsWith('Embeds') && t.includes('1 / 10'))).toBe(true)
    await w.find(`[id="${id}-titre"]`).setValue('ok')
    expect(w.find(`[id="${id}-titre"]`).attributes('aria-invalid')).toBe('false')
  })

  it('6 000 caractères au total : compteur rouge et message', async () => {
    monter()
    await ajouter(2)
    message.embeds[0].description = 'a'.repeat(4000)
    message.embeds[1].description = 'b'.repeat(2001)
    await flushPromises()
    const lim = w.find('.bar .lim.over')
    expect(lim.text().replace(/[  ]/g, ' ')).toContain('✖ 6 001 / 6 000')
  })
})

describe('aperçu façon Discord', () => {
  const rendre = (embeds, texte = '') => (w = mount(ApercuDiscord, { props: { texte, embeds } }))
  const complet = () => ({
    ...embedVide(), titre: 'Soirée', url: 'https://exemple.fr/s', description: 'Au **programme**', couleur: '#c2561a',
    auteur: { nom: 'Club', url: 'https://exemple.fr', icone: 'https://exemple.fr/a.png' },
    champs: [
      { cle: 'a', nom: 'Date', valeur: 'Vendredi', enLigne: true }, { cle: 'b', nom: 'Lieu', valeur: 'Salon', enLigne: true },
      { cle: 'c', nom: 'Heure', valeur: '20 h', enLigne: true }, { cle: 'd', nom: 'Prix', valeur: 'Gratuit', enLigne: true },
      { cle: 'e', nom: 'Inscription', valeur: 'Ici', enLigne: false },
    ],
    image: 'https://exemple.fr/i.png', miniature: 'https://exemple.fr/m.png',
    pied: { texte: 'Pied', icone: 'https://exemple.fr/p.png' }, date: '2026-12-18T20:00',
  })

  it('bande de couleur, auteur, titre lien, description mise en forme, champs, image, miniature, pied et date', () => {
    rendre([complet()])
    const em = w.find('.dc .em')
    expect(em.attributes('style')).toContain('--ec: #c2561a')
    expect(em.find('.ea a').attributes('href')).toBe('https://exemple.fr')
    expect(em.find('.ea a').attributes('rel')).toBe('noopener noreferrer')
    expect(em.find('.ea img').attributes('src')).toBe('https://exemple.fr/a.png')
    expect(em.find('.et a').text()).toBe('Soirée')
    expect(em.find('.et a').attributes('href')).toBe('https://exemple.fr/s')
    expect(em.find('.ed b').text()).toBe('programme')
    expect(em.find('img.th').attributes('src')).toBe('https://exemple.fr/m.png')
    expect(em.find('img.im').attributes('src')).toBe('https://exemple.fr/i.png')
    expect(em.find('.ft').text()).toMatch(/^Pied • 18\/12\/2026/)
    expect(em.find('.ft img').attributes('src')).toBe('https://exemple.fr/p.png')
  })

  it('champs en ligne : jusqu’à 3 par rangée', () => {
    rendre([complet()])
    const rangs = w.findAll('.em .fr').map((r) => [r.attributes('style'), r.findAll('.fc').length])
    expect(rangs).toEqual([['--n: 3;', 3], ['--n: 1;', 1], ['--n: 1;', 1]])
  })

  it('titre sans lien : pas de <a> ; embed vide : rien ; texte seul : pas d’embed', () => {
    rendre([{ ...embedVide(), titre: 'Seul' }, embedVide()])
    expect(w.findAll('.em')).toHaveLength(1)
    expect(w.find('.et').classes()).toContain('nl')
    expect(w.find('.et a').exists()).toBe(false)
    w.unmount()
    rendre([], 'Bonjour')
    expect(w.find('.em').exists()).toBe(false)
  })

  it('images en https seulement ; une adresse http, data: ou javascript: n’est jamais chargée', () => {
    const e = { ...embedVide(), titre: 't', image: 'http://a.fr/i.png', miniature: 'javascript:alert(1)', auteur: { nom: 'x', url: 'javascript:alert(1)', icone: 'data:image/png;base64,AA' }, pied: { texte: 'p', icone: 'http://a.fr/p.png' } }
    rendre([e])
    expect(w.findAll('.em img')).toHaveLength(0)
    expect(w.find('.ea a').exists()).toBe(false)
    expect(w.find('.ea').text()).toBe('x')
  })

  it('aucun HTML injecté : titre, champs, description et pied restent du texte', () => {
    const mal = '<img src=x onerror=alert(1)><script>alert(1)</script>'
    const e = { ...embedVide(), titre: mal, description: mal, auteur: { nom: mal, url: '', icone: '' }, pied: { texte: mal, icone: '' }, champs: [{ cle: 'z', nom: mal, valeur: mal, enLigne: false }] }
    rendre([e])
    expect(w.findAll('.em script, .em img, .em iframe')).toHaveLength(0)
    expect(w.find('.em').html()).not.toContain('<script')
    expect(w.find('.et').text()).toBe(mal)
    expect(w.find('.ft').text()).toBe(mal)
  })

  it('un clic dans l’éditeur met l’aperçu à jour en direct', async () => {
    monter()
    await ajouter()
    expect(apercu().find('.em').exists()).toBe(false) // embed vide : pas encore d'aperçu
    await w.find(`[id="${message.embeds[0].cle}-titre"]`).setValue('Bonjour')
    expect(apercu().find('.em .et').text()).toBe('Bonjour')
    await w.find(`[id="${message.embeds[0].cle}-description"]`).setValue('Texte **fort**')
    expect(apercu().find('.em .ed b').text()).toBe('fort')
  })
})

describe('code : aucun HTML injecté', () => {
  it('ni v-html ni innerHTML dans frontend/src', () => {
    const lire = (d) =>
      readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? lire(`${d}/${f.name}`) : [`${d}/${f.name}`]))
    for (const f of lire(src())) {
      const code = readFileSync(f, 'utf8')
      expect(/v-html|innerHTML|outerHTML|insertAdjacentHTML/.test(code), f).toBe(false)
    }
  })
})

describe('accessibilité et cibles tactiles', () => {
  it('nom accessible : si un bouton a un aria-label, il commence par son texte visible (WCAG 2.5.3)', async () => {
    monter()
    await ajouter(2)
    const norm = (t) => t.replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase()
    for (const b of w.findAll('#s4 button, .ajout-embed button, details.card button')) {
      const visible = norm(b.text())
      const label = b.attributes('aria-label')
      if (label && visible.length >= 2) expect(norm(label).startsWith(visible), `${label} / ${b.text()}`).toBe(true)
      expect(b.text().trim() !== '' || label, 'bouton sans nom').toBeTruthy()
    }
    // actions groupées et nommées par embed
    expect(w.findAll('details.card [role=group][aria-label^="Actions sur l’embed"]')).toHaveLength(2)
  })

  it('chaque saisie d’embed a une étiquette liée (for/id) et les ids sont uniques', async () => {
    monter()
    await ajouter(3)
    const champs = w.findAll('details.card input:not([type=radio]):not([type=checkbox]):not([type=color]), details.card textarea')
    expect(champs.length).toBeGreaterThan(30)
    const ids = new Set()
    for (const c of champs) {
      const id = c.attributes('id')
      expect(id, 'saisie sans id').toBeTruthy()
      expect(ids.has(id), `id en double ${id}`).toBe(false)
      ids.add(id)
      expect(w.find(`label[for="${id}"]`).exists(), `étiquette de ${id}`).toBe(true)
    }
  })

  it('cibles tactiles ≥ 44 px dans la feuille de style (boutons, résumés, pastilles)', () => {
    const css = readFileSync(src('styles', 'embeds.css'), 'utf8')
    const base = readFileSync(src('styles', 'composants.css'), 'utf8')
    expect(base).toMatch(/\.btn \{[^}]*min-height: 44px/s)
    expect(css).toMatch(/^summary \{[^}]*min-height: 48px/ms)
    expect(css).toMatch(/\.c \{[^}]*width: 44px; height: 44px/s)
    expect(css).toMatch(/\.oth \{[^}]*min-height: 48px/s)
  })
})

describe('brouillon et envoi', () => {
  it('le brouillon enregistre les embeds et jamais le lien du webhook ; il est retrouvé à la réouverture', async () => {
    monter()
    message.webhookUrl = LIEN
    await ajouter()
    await w.find(`[id="${message.embeds[0].cle}-titre"]`).setValue('Mon titre')
    window.dispatchEvent(new Event('pagehide'))
    const brut = localStorage.getItem(CLE_BROUILLON)
    expect(JSON.parse(brut).embeds[0].titre).toBe('Mon titre')
    expect(brut).not.toContain(JETON)
    expect(brut).not.toContain('webhooks')
    w.unmount()
    reinitialiser()
    monter()
    await flushPromises()
    expect(message.embeds).toHaveLength(1)
    expect(message.embeds[0].titre).toBe('Mon titre')
    expect(cartes()[0].attributes('open')).toBeUndefined() // carte repliée à la restauration
    expect(w.find(`[id="${message.embeds[0].cle}-titre"]`).exists()).toBe(false)
    expect(cartes()[0].find('summary').text()).toContain('Mon titre')
  })

  it('envoi : le corps contient embeds et allowed_mentions {parse: []}', async () => {
    const f = vi.fn(async () => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => ({}) }))
    const e = { ...embedVide(), titre: 'T', description: 'D', couleur: '#2563b8', champs: [{ cle: 'x', nom: 'n', valeur: 'v', enLigne: true }], pied: { texte: 'p', icone: '' } }
    const res = await envoyerMessage(LIEN, { content: '@everyone', username: '', avatar_url: '', embeds: [e, embedVide()] }, { fetch: f })
    expect(res).toEqual({ ok: true })
    const corps = JSON.parse(f.mock.calls[0][1].body)
    expect(corps).toEqual({
      content: '@everyone',
      embeds: [{ title: 'T', description: 'D', color: 0x2563b8, fields: [{ name: 'n', value: 'v', inline: true }], footer: { text: 'p' } }],
      allowed_mentions: { parse: [] },
    })
  })
})

describe('parcours complet dans l’application', () => {
  it('un message avec seulement un embed s’envoie ; sans rien, le bouton est grisé et expliqué', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('hors-ligne') }))
    const reponse = (status, corps) => ({ ok: status < 300, status, headers: { get: () => null }, json: async () => corps })
    const appels = []
    const f = vi.fn(async (url, opts) => {
      appels.push({ url, opts })
      return opts.method === 'GET' ? reponse(200, { id: ID, name: 'Bot', avatar: null }) : reponse(200, { id: '1' })
    })
    utiliserFetch(f)
    utiliserFetchEnvoi(f)
    w = mount(App, { attachTo: document.body })
    const arret = demarrerVerification()
    await flushPromises()
    await w.find('#lien').setValue(LIEN)
    await vi.advanceTimersByTimeAsync(600)
    await flushPromises()
    expect(w.find('.bar .why').text()).toBe('Écrivez un texte ou ajoutez un embed : Discord refuse un message vide.')
    await w.find('#ajouter-embed').trigger('click')
    expect(w.find('.bar .why').text()).toMatch(/^Le message est vide/)
    await w.find(`[id="${message.embeds[0].cle}-titre"]`).setValue('Annonce')
    expect(w.find('.bar .why').exists()).toBe(false)
    await w.find('.bar button.pri').trigger('click')
    await flushPromises()
    expect(route.value).toBe('envoi')
    await w.find('.bar-envoi button.pri').trigger('click')
    await flushPromises()
    const post = appels.find((a) => a.opts.method === 'POST')
    expect(JSON.parse(post.opts.body)).toEqual({ content: '', embeds: [{ title: 'Annonce' }], allowed_mentions: { parse: [] } })
    expect(w.find('.page-envoi .note.ok').exists()).toBe(true)
    arret()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
})
