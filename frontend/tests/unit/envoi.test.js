import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import App from '../../src/App.vue'
import { message, reinitialiser } from '../../src/state/message.js'
import { demarrerVerification, utiliserFetch, webhook } from '../../src/state/webhook.js'
import { utiliserFetchEnvoi, reinitialiserEnvoi } from '../../src/state/envoi.js'
import { ajouterFichiers, viderFichiers } from '../../src/state/fichiers.js'
import { remplacer, route } from '../../src/state/route.js'

globalThis.__APP_VERSION__ = 'test'

const ID = '123456789012345678'
const JETON = 'SecretTokenAbc123_-xyz'
const LIEN = `https://discord.com/api/webhooks/${ID}/${JETON}`

const reponse = (status, corps, entetes = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: (k) => entetes[k.toLowerCase()] ?? null },
  json: async () => corps,
})

let appels
let enchainement // réponses à servir : { GET: [...], POST: [...] } consommées dans l'ordre
let w
let arret
let consoles

function installerReseau() {
  appels = []
  const f = vi.fn(async (url, opts) => {
    appels.push({ url, opts })
    const file = enchainement[opts.method]
    const r = file.length > 1 ? file.shift() : file[0]
    if (r instanceof Error) throw r
    return r
  })
  utiliserFetch(f)
  utiliserFetchEnvoi(f)
  return f
}

async function monter() {
  w = mount(App, { attachTo: document.body })
  arret = demarrerVerification()
  await flushPromises()
}

async function saisirLien(valeur) {
  await w.find('#lien').setValue(valeur)
}
async function verifier() {
  await vi.advanceTimersByTimeAsync(600)
  await flushPromises()
}

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  reinitialiser()
  reinitialiserEnvoi()
  remplacer('editeur')
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('hors-ligne') })) // /api état : sans effet
  enchainement = {
    GET: [reponse(200, { id: ID, name: 'Forge Bot', avatar: 'abc123' })],
    POST: [reponse(200, { id: '99' })],
  }
  installerReseau()
  consoles = ['log', 'info', 'warn', 'error', 'debug'].map((n) => vi.spyOn(console, n).mockImplementation(() => {}))
})
afterEach(() => {
  arret && arret()
  w && w.unmount()
  w = null
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const sansInsecable = (t) => t.replace(/[\u202f\u00a0]/g, ' ')

describe('lien du webhook', () => {
  it('mauvais format : erreur tout de suite, bouton indisponible avec son explication reliée', async () => {
    await monter()
    await saisirLien('discord.com/channels/123456/789012')
    const er = w.find('#lien-etat .note.er')
    expect(er.text()).toContain('Ce lien n’est pas celui d’un webhook.')
    expect(er.text()).toContain('Un lien de webhook contient « /api/webhooks/ ».')
    expect(w.find('#lien').attributes('aria-invalid')).toBe('true')
    expect(appels).toHaveLength(0)
    const b = w.find('.sendbox button.pri')
    expect(b.attributes('aria-disabled')).toBe('true')
    expect(b.attributes('disabled')).toBeUndefined()
    const why = w.find('#' + b.attributes('aria-describedby'))
    expect(why.attributes('role')).toBe('status')
    expect(why.attributes('aria-live')).toBe('polite')
    expect(why.find('.why').exists()).toBe(true)
    expect(why.text()).toMatch(/bon format/)
  })

  it('lien valide : vérification après ~500 ms, nom et avatar affichés, lien tronqué', async () => {
    await monter()
    await saisirLien(LIEN)
    expect(w.find('#lien-etat').text()).toBe('ℹVérification…')
    expect(w.find('#lien-etat').attributes('aria-live')).toBe('polite')
    await vi.advanceTimersByTimeAsync(300)
    expect(appels).toHaveLength(0) // le délai n'est pas écoulé
    await verifier()
    expect(appels).toHaveLength(1)
    expect(appels[0].url).toBe(LIEN)
    expect(appels[0].opts).toMatchObject({ method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer' })
    expect(w.find('#lien-etat').text()).toContain('Lien vérifié. Ce webhook existe : nom « Forge Bot » et avatar récupérés.')
    const s1 = w.find('#s1')
    expect(s1.find('.id b').text()).toBe('Forge Bot')
    expect(s1.find('.id img').attributes('src')).toBe(`https://cdn.discordapp.com/avatars/${ID}/abc123.png?size=128`)
    expect(s1.text()).toContain('…' + JETON.slice(-4))
    expect(w.find('.dc .who b').text()).toBe('Forge Bot')
    expect(w.find('.dc .av img').attributes('src')).toContain('/avatars/')
    expect(w.html()).not.toContain(JETON.slice(0, 12)) // le lien complet n'est affiché nulle part (hors champ)
  })

  it('vérification annulée si le lien change (une seule requête pour le dernier lien)', async () => {
    await monter()
    await saisirLien(LIEN)
    await vi.advanceTimersByTimeAsync(300)
    await saisirLien(LIEN.replace('xyz', 'abc'))
    await verifier()
    expect(appels).toHaveLength(1)
    expect(appels[0].url.endsWith('abc')).toBe(true)
  })

  it.each([
    [404, undefined, '✖Lien refusé. Ce webhook n’existe plus : il a peut-être été supprimé dans Discord. Vérifiez le lien.'],
    [401, undefined, '✖Lien refusé. Ce webhook n’existe plus : il a peut-être été supprimé dans Discord. Vérifiez le lien.'],
    [429, { retry_after: 4.2 }, '⚠Discord demande d’attendre. Patientez 5 secondes avant de vérifier le lien, puis utilisez « Vérifier le lien ».'],
  ])('réponse %i', async (status, corps, texte) => {
    enchainement.GET = [reponse(status, corps)]
    await monter()
    await saisirLien(LIEN)
    await verifier()
    expect(w.find('#lien-etat').text()).toBe(texte)
    expect(w.find('.sendbox button.pri').attributes('aria-disabled')).toBe('true')
  })

  it('erreur réseau : message clair, bouton « Vérifier le lien » pour recommencer, envoi tout de même possible', async () => {
    enchainement.GET = [new TypeError('Failed to fetch'), reponse(200, { id: ID, name: 'Forge Bot', avatar: null })]
    await monter()
    message.content = 'Salut'
    await saisirLien(LIEN)
    await verifier()
    expect(w.find('#lien-etat').text()).toBe('✖Discord ne répond pas. Vérifiez votre connexion, puis réessayez.')
    expect(w.find('.sendbox button.pri').attributes('aria-disabled')).toBe('false')
    const recommencer = w.findAll('#s1 button').find((b) => b.text() === 'Vérifier le lien')
    await recommencer.trigger('click')
    await flushPromises()
    expect(webhook.statut).toBe('ok')
    expect(w.find('#lien-etat').text()).toContain('Lien vérifié')
  })
})

describe('nom et avatar du message', () => {
  it('le nom et l’avatar personnalisés remplacent ceux du webhook ; « Reprendre » les efface', async () => {
    await monter()
    await saisirLien(LIEN)
    await verifier()
    await w.find('#nom').setValue('Mon bot')
    await w.find('#avatar').setValue('https://exemple.fr/a.png')
    expect(w.find('.dc .who b').text()).toBe('Mon bot')
    expect(w.find('.dc .av img').attributes('src')).toBe('https://exemple.fr/a.png')
    expect(w.find('#s2 .id b').text()).toBe('Mon bot')
    await w.find('#s2 button.full').trigger('click')
    expect(message.username).toBe('')
    expect(message.avatar_url).toBe('')
    expect(w.find('.dc .who b').text()).toBe('Forge Bot')
    expect(w.find('.dc .av img').attributes('src')).toContain('/avatars/')
  })

  it('sans webhook vérifié : « Webhook » avec l’initiale ; image cassée : pastille', async () => {
    await monter()
    expect(w.find('.dc .who b').text()).toBe('Webhook')
    expect(w.find('.dc .av').text()).toBe('W')
    await w.find('#nom').setValue('zorro')
    await w.find('#avatar').setValue('https://exemple.fr/cassee.png')
    const img = w.find('#s2 .av img')
    expect(img.exists()).toBe(true)
    await img.trigger('error')
    expect(w.find('#s2 .av').text()).toBe('Z')
  })

  it('nom interdit ou trop long, avatar en http : refusés avec explication, envoi indisponible', async () => {
    await monter()
    await saisirLien(LIEN)
    await verifier()
    message.content = 'x'
    await w.find('#nom').setValue('Discord Bot')
    expect(w.find('#err-nom').text()).toContain('« discord » ou « clyde »')
    expect(w.find('#nom').attributes('aria-invalid')).toBe('true')
    expect(w.find('.sendbox .why').text()).toContain('« discord » ou « clyde »')
    await w.find('#nom').setValue('a'.repeat(81))
    expect(w.find('#err-nom').text()).toContain('trop long')
    await w.find('#nom').setValue('')
    await w.find('#avatar').setValue('http://exemple.fr/a.png')
    expect(w.find('#err-avatar').text()).toContain('https://')
    expect(w.find('.sendbox .why').text()).toContain('https://')
    await w.find('#avatar').setValue('')
    expect(w.find('.sendbox button.pri').attributes('aria-disabled')).toBe('false')
  })
})

describe('compteurs', () => {
  it('Texte et Nom dans .bar et .sendbox ; rouge, gras et ✖ au-delà des limites', async () => {
    await monter()
    for (const zone of ['.bar', '.sendbox']) {
      const libelles = w.findAll(`${zone} .lim .r > span:first-child`).map((e) => e.text())
      // La barre mobile cache les compteurs de fichiers tant qu'aucun fichier n'est joint.
      expect(libelles).toEqual(
        zone === '.bar'
          ? ['Texte', 'Nom', 'Embeds', 'Total embeds']
          : ['Texte', 'Nom', 'Embeds', 'Total embeds', 'Fichiers', 'Taille des fichiers'],
      )
    }
    expect(sansInsecable(w.find('.bar .lim .cnt').text())).toBe('0 / 2 000')
    await w.find('#texte').setValue('a'.repeat(2001))
    await w.find('#nom').setValue('b'.repeat(81))
    for (const zone of ['.bar', '.sendbox']) {
      const lims = w.findAll(`${zone} .lim`)
      expect(lims[0].classes()).toContain('over')
      expect(sansInsecable(lims[0].find('.cnt').text())).toBe('✖ 2 001 / 2 000')
      expect(lims[1].classes()).toContain('over')
      expect(lims[1].find('.cnt').text()).toBe('✖ 81 / 80')
    }
  })
})

describe('bouton « Vérifier et envoyer » et écran d’envoi', () => {
  it('texte vide : explication nommée ; prêt : le bouton mène à #/envoi', async () => {
    await monter()
    await saisirLien(LIEN)
    await verifier()
    expect(w.find('.bar .why').text()).toBe('Écrivez un texte, ajoutez un embed ou joignez un fichier : Discord refuse un message vide.')
    await w.find('.bar button.pri').trigger('click')
    expect(route.value).toBe('editeur') // indisponible : rien ne se passe
    await w.find('#texte').setValue('Bonjour')
    expect(w.find('.bar .why').exists()).toBe(false)
    expect(w.find('.bar button.pri').attributes('aria-describedby')).toBeUndefined()
    await w.find('.bar button.pri').trigger('click')
    expect(route.value).toBe('envoi')
    await flushPromises()
    expect(w.find('header.top.sub h1').text()).toBe('Envoyer le message')
    expect(w.find('header.top.sub .back').attributes('href')).toBe('#/editeur')
    expect(w.text()).toContain('Tout est dans les limites de Discord. Le format du lien est valide.')
    expect(w.text()).toContain('Protection des notifications activée : @everyone, @here et les mentions ne préviendront personne.')
    expect(w.text()).toContain('‹ Modifier le message')
    expect(w.text()).toContain('…' + JETON.slice(-4))
  })

  it('#/envoi sans message prêt : retour à l’éditeur', async () => {
    await monter()
    window.location.hash = '#/envoi'
    window.dispatchEvent(new Event('hashchange'))
    await flushPromises()
    expect(route.value).toBe('editeur')
    expect(w.find('header.top.sub').exists()).toBe(false)
  })

  async function versEnvoi(texte = 'Bonjour @everyone') {
    await monter()
    await saisirLien(LIEN)
    await verifier()
    await w.find('#texte').setValue(texte)
    await w.find('.bar button.pri').trigger('click')
    await flushPromises()
  }
  const boutonEnvoyer = () => w.findAll('.bar-envoi button.pri')[0]

  it('réussite : POST ?wait=true, allowed_mentions vide, brouillon conservé, un seul envoi', async () => {
    await versEnvoi()
    enchainement.POST = [reponse(200, { id: '9' })]
    const b = boutonEnvoyer()
    await b.trigger('click')
    await b.trigger('click') // double clic : ignoré
    await flushPromises()
    const posts = appels.filter((a) => a.opts.method === 'POST')
    expect(posts).toHaveLength(1)
    expect(posts[0].url).toBe(LIEN + '?wait=true')
    expect(JSON.parse(posts[0].opts.body)).toEqual({ content: 'Bonjour @everyone', allowed_mentions: { parse: [] } })
    const ok = w.find('.page-envoi [role=status].note.ok')
    expect(ok.text()).toBe('✔Message envoyé')
    expect(w.findAll('.page-envoi .acts .btn').map((x) => x.text())).toEqual(['＋ Nouveau message', 'Retour à l’éditeur'])
    expect(message.content).toBe('Bonjour @everyone')
    expect(w.find('.bar-envoi').exists()).toBe(false) // plus de second envoi possible
  })

  it('pendant l’envoi : « Envoi… » et aria-disabled', async () => {
    await versEnvoi()
    let fin
    const attente = new Promise((r) => (fin = r))
    utiliserFetchEnvoi(vi.fn(async () => (await attente, reponse(200, {}))))
    const b = boutonEnvoyer()
    await b.trigger('click')
    expect(b.text()).toBe('Envoi…')
    expect(b.attributes('aria-disabled')).toBe('true')
    fin()
    await flushPromises()
    expect(w.find('.page-envoi .note.ok').exists()).toBe(true)
  })

  it.each([
    [400, { message: 'Invalid Form Body', errors: { content: { _errors: [{ message: 'Message vide.' }] } } }, 'er', '✖Envoi impossible. Discord a refusé le message. Vérifiez le texte, le nom, l’avatar et les embeds, puis réessayez. Détail donné par Discord : Message vide.'],
    [404, { message: 'Unknown Webhook' }, 'er', '✖Envoi impossible. Ce webhook n’existe plus : il a peut-être été supprimé dans Discord. Vérifiez le lien.'],
    [401, {}, 'er', '✖Envoi impossible. Ce webhook n’existe plus : il a peut-être été supprimé dans Discord. Vérifiez le lien.'],
    [413, undefined, 'wa', '⚠Message trop lourd. Discord refuse un envoi de cette taille. Réduisez le message, puis réessayez.'],
    [429, { retry_after: 5 }, 'wa', '⚠Trop d’envois d’affilée. Réessayez dans 5 secondes : votre message est conservé.'],
  ])('erreur %i : role=alert, brouillon et message conservés', async (status, corps, niveau, texte) => {
    await versEnvoi()
    enchainement.POST = [reponse(status, corps)]
    await boutonEnvoyer().trigger('click')
    await flushPromises()
    const n = w.find('.page-envoi .note[role=alert]')
    expect(n.classes()).toContain(niveau)
    expect(n.text()).toBe(texte)
    expect(message.content).toBe('Bonjour @everyone')
    expect(boutonEnvoyer().attributes('aria-disabled')).toBe('false') // on peut réessayer
  })

  it('réseau : message et bouton « ↻ Réessayer » qui renvoie', async () => {
    await versEnvoi()
    enchainement.POST = [new TypeError('Failed to fetch'), reponse(200, {})]
    await boutonEnvoyer().trigger('click')
    await flushPromises()
    expect(w.find('.page-envoi .note[role=alert]').text()).toContain('Discord ne répond pas.')
    const reessayer = w.findAll('.page-envoi button').find((b) => b.text() === '↻ Réessayer')
    await reessayer.trigger('click')
    await flushPromises()
    expect(w.find('.page-envoi [role=status]').text()).toBe('✔Message envoyé')
  })

  it('« Nouveau message » reprend la confirmation existante', async () => {
    await versEnvoi()
    await boutonEnvoyer().trigger('click')
    await flushPromises()
    await w.findAll('.page-envoi .acts button')[0].trigger('click')
    expect(w.find('[role=alertdialog]').exists()).toBe(true)
    await w.find('.btn.dng').trigger('click')
    await flushPromises()
    expect(message.content).toBe('')
    expect(message.webhookUrl).toBe('')
    expect(route.value).toBe('editeur')
  })

  it('« Nouveau message » après un envoi avec 2 fichiers joints annonce leur retrait', async () => {
    viderFichiers()
    ajouterFichiers([new File(['a'], 'a.jpg', { type: 'image/jpeg' }), new File(['b'], 'b.png', { type: 'image/png' })])
    await versEnvoi()
    await boutonEnvoyer().trigger('click')
    await flushPromises()
    await w.findAll('.page-envoi .acts button')[0].trigger('click')
    expect(w.find('[role=alertdialog]').text()).toContain('Les 2 fichiers joints seront retirés')
    viderFichiers()
  })
})

describe('focus clavier', () => {
  async function versEnvoi() {
    await monter()
    await saisirLien(LIEN)
    await verifier()
    await w.find('#texte').setValue('Bonjour')
    await w.find('.bar button.pri').trigger('click')
    await flushPromises()
  }

  it('après un envoi réussi, le focus est sur le bandeau « Message envoyé » (pas <body>)', async () => {
    await versEnvoi()
    enchainement.POST = [reponse(200, { id: '9' })]
    const b = w.find('.bar-envoi button.pri')
    b.element.focus()
    await b.trigger('click')
    await flushPromises()
    expect(document.activeElement).not.toBe(document.body)
    expect(document.activeElement.classList.contains('note')).toBe(true)
    expect(document.activeElement.getAttribute('role')).toBe('status')
    expect(document.activeElement.textContent).toContain('Message envoyé')
  })

  it('après une erreur, le focus reste sur le bouton d’envoi', async () => {
    await versEnvoi()
    enchainement.POST = [reponse(404, {})]
    const b = w.find('.bar-envoi button.pri')
    b.element.focus()
    await b.trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(b.element)
  })

  it('retour à l’éditeur (lien « Modifier le message ») : focus sur le titre', async () => {
    await versEnvoi()
    window.location.hash = '#/editeur'
    window.dispatchEvent(new Event('hashchange'))
    await flushPromises()
    expect(document.activeElement).not.toBe(document.body)
    expect(document.activeElement.textContent).toBe('Éditeur de message')
  })

  it('« Nouveau message » → « Oui, effacer » : focus sur le titre de l’éditeur', async () => {
    await versEnvoi()
    enchainement.POST = [reponse(200, {})]
    await w.find('.bar-envoi button.pri').trigger('click')
    await flushPromises()
    await w.findAll('.page-envoi .acts button')[0].trigger('click')
    await w.find('.btn.dng').trigger('click')
    await flushPromises()
    expect(document.activeElement).not.toBe(document.body)
    expect(document.activeElement.textContent).toBe('Éditeur de message')
  })
})

describe('confidentialité du lien', () => {
  it('jamais dans localStorage, la console, l’adresse de la page, ni les messages affichés', async () => {
    await monter()
    await saisirLien(LIEN)
    await verifier()
    await w.find('#texte').setValue('Bonjour')
    await w.find('#nom').setValue('Forge')
    await vi.advanceTimersByTimeAsync(1000) // laisse le brouillon s'enregistrer
    expect(localStorage.length).toBeGreaterThan(0)
    for (let i = 0; i < localStorage.length; i++) {
      const v = localStorage.getItem(localStorage.key(i))
      expect(v).not.toContain(JETON)
      expect(v).not.toContain('webhooks')
    }
    await w.find('.bar button.pri').trigger('click')
    await flushPromises()
    for (const erreur of [reponse(404, {}), reponse(400, { message: `non ${LIEN}` }), new TypeError(`échec ${LIEN}`)]) {
      enchainement.POST = [erreur]
      await w.find('.bar-envoi button.pri').trigger('click')
      await flushPromises()
      expect(w.find('.page-envoi').text()).not.toContain(JETON)
    }
    expect(window.location.href).not.toContain(JETON)
    expect(window.location.hash).toBe('#/envoi')
    for (const c of consoles) expect(c).not.toHaveBeenCalled()
    expect(document.body.innerHTML.includes(JETON)).toBe(false)
  })
})
