// Pages légales (lot 7, v1.0) : écran, valeurs de install.php rendues en texte, pied de page sur chaque écran,
// fidélité au document docs/legal/textes-legaux.md, contrastes AA.
import { flushPromises, mount } from '@vue/test-utils'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App.vue'
import { utiliserFetchApi } from '../../src/api/client.js'
import EcranLegal from '../../src/components/EcranLegal.vue'
import EcranInscription from '../../src/components/EcranInscription.vue'
import { SECTIONS } from '../../src/legal/textes.js'
import { adresseValide } from '../../src/legal/inline.js'
import { compte, oublierCompte } from '../../src/state/compte.js'
import { legal, reinitialiserLegal } from '../../src/state/legal.js'
import { ECRANS_LEGAUX, HASHS, nomDepuisHash, route } from '../../src/state/route.js'

globalThis.__APP_VERSION__ = 'test'

const rep = (statut, corps) => ({ ok: statut < 300, status: statut, json: async () => corps })
const MOI_ANONYME = { accounts_available: true, authenticated: false }
const MOI_CONNECTE = {
  accounts_available: true,
  authenticated: true,
  user: { username: 'milfister', theme: 'auto', created_at: '2026-11-03T10:00:00Z' },
  csrf_token: 'tok',
  quotas: { webhooks: { used: 0, max: 50 }, messages: { used: 0, max: 200 }, tracked_messages: { used: 0, max: 50 } },
  max_message_bytes: 65536,
  webhooks_available: true,
}

function serveur({ moi = MOI_ANONYME, donneesLegal = { publisher_name: 'Éditeur Test', contact_email: 'contact@exemple.fr' } } = {}) {
  const f = vi.fn(async (url) => {
    const u = String(url)
    if (u.includes('route=etat')) return rep(200, { ok: true, data: { installed: true } })
    if (u.includes('route=moi')) return rep(200, { ok: true, data: moi })
    if (u.includes('route=legal')) return rep(200, { ok: true, data: donneesLegal })
    if (u.includes('route=suivis')) return rep(200, { ok: true, data: { items: [], suivis: [] } })
    return rep(404, { ok: false, error: { code: 'unknown_route', message: 'x' } })
  })
  vi.stubGlobal('fetch', f)
  utiliserFetchApi(f)
  return f
}

beforeEach(() => {
  localStorage.clear()
  location.hash = ''
  route.value = 'editeur'
  window.dwmTheme = { get: () => 'auto', set: vi.fn() }
  window.scrollTo = vi.fn()
  Element.prototype.scrollIntoView = vi.fn()
  oublierCompte()
  compte.statut = 'inconnu'
  compte.supprime = false
  reinitialiserLegal()
})
afterEach(() => {
  utiliserFetchApi(null)
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

async function monterApp(hash, options) {
  serveur(options)
  location.hash = hash
  route.value = nomDepuisHash(hash)
  const w = mount(App, { attachTo: document.body })
  await vi.waitFor(() => expect(compte.statut).not.toBe('inconnu'))
  await new Promise((ok) => setTimeout(ok, 50))
  await flushPromises()
  return w
}

describe('routes des pages légales', () => {
  it('une adresse par section, toutes publiques et relatives', () => {
    expect(ECRANS_LEGAUX).toEqual(['legal', 'legal-mentions', 'legal-confidentialite', 'legal-cgu', 'legal-contact'])
    for (const nom of ECRANS_LEGAUX) {
      expect(HASHS[nom]).toMatch(/^#\/legal/)
      expect(nomDepuisHash(HASHS[nom])).toBe(nom)
    }
  })
})

describe('écran Pages légales', () => {
  it('lit la route legal et met les valeurs de install.php à la place de {{editeur}} et {{contact}}', async () => {
    const f = serveur()
    const w = mount(EcranLegal, { attachTo: document.body })
    await vi.waitFor(() => expect(legal.etat).toBe('pret'))
    await flushPromises()
    expect(f.mock.calls.some(([u]) => String(u) === 'api/index.php?route=legal')).toBe(true)
    const t = w.text()
    expect(t).toContain('Éditeur Test, personne physique')
    expect(t).not.toContain('{{')
    const mails = w.findAll('a[href="mailto:contact@exemple.fr"]')
    expect(mails.length).toBeGreaterThanOrEqual(3)
    expect(w.find('a.btn.pri[href="mailto:contact@exemple.fr"]').text()).toBe('✉ contact@exemple.fr')
    w.unmount()
  })

  it('a le sommaire de la maquette, quatre sections avec ancres, et les deux liens demandés', async () => {
    serveur()
    const w = mount(EcranLegal, { attachTo: document.body })
    await flushPromises()
    const sommaire = w.findAll('nav.toc a')
    expect(sommaire.map((a) => a.text())).toEqual(['Mentions légales', 'Confidentialité', 'CGU', 'Contact'])
    expect(sommaire.map((a) => a.attributes('href'))).toEqual(['#/legal/mentions', '#/legal/confidentialite', '#/legal/cgu', '#/legal/contact'])
    expect(w.findAll('article.doc').map((a) => a.attributes('id'))).toEqual(['mentions', 'confidentialite', 'cgu', 'contact'])
    expect(w.findAll('article h2').map((h) => h.text())).toEqual(['Mentions légales', 'Politique de confidentialité', 'Conditions générales d’utilisation', 'Contact et signalements'])
    expect(w.find('a[href="#/compte/export"]').text()).toBe('Exporter mes données')
    expect(w.find('a[href="licences.txt"]').exists()).toBe(true)
    w.unmount()
  })

  it('les valeurs de la base sont du texte : ni balise, ni lien dangereux', async () => {
    serveur({ donneesLegal: { publisher_name: '<img src=x onerror=alert(1)> & <b>Co</b>', contact_email: 'javascript:alert(1)' } })
    const w = mount(EcranLegal, { attachTo: document.body })
    await vi.waitFor(() => expect(legal.etat).toBe('pret'))
    await flushPromises()
    expect(w.find('img').exists()).toBe(false)
    expect(w.find('.doc b').exists()).toBe(false)
    expect(w.text()).toContain('<img src=x onerror=alert(1)> & <b>Co</b>, personne physique')
    expect(w.html()).toContain('&lt;img src=x onerror=alert(1)&gt;')
    expect(w.find('a[href^="mailto:"]').exists()).toBe(false)
    expect(w.find('a[href^="javascript"]').exists()).toBe(false)
    expect(w.text()).toContain('non renseignée pour l’instant')
    w.unmount()
  })

  it('revue v1.0 : une adresse qui ajouterait des destinataires ou un texte au lien mailto: n’est jamais un lien', async () => {
    const piegees = [
      'contact?bcc=espion@exemple.org',
      'contact@exemple.fr?bcc=espion@exemple.org',
      'x?bcc=a%40b.fr&body=y@exemple.fr',
      'a&cc=b@exemple.fr',
      'contact@exemple.fr%0Abcc:espion@exemple.org',
      'a=b@exemple.fr',
      'contact@exemple.fr#x',
    ]
    for (const contact of piegees) {
      expect(adresseValide(contact), contact).toBe(false)
      reinitialiserLegal()
      serveur({ donneesLegal: { publisher_name: 'Éditeur', contact_email: contact } })
      const w = mount(EcranLegal, { attachTo: document.body })
      await vi.waitFor(() => expect(legal.etat).toBe('pret'))
      await flushPromises()
      expect(w.find('a[href^="mailto:"]').exists(), contact).toBe(false)
      w.unmount()
    }
    for (const ok of ['contact@exemple.fr', 'prenom.nom+legal@mon-exemple.co.uk', 'a_b-c@x.fr']) expect(adresseValide(ok), ok).toBe(true)
  })

  it('avant l’installation (valeurs vides) : textes de repli, aucune erreur', async () => {
    serveur({ donneesLegal: { publisher_name: '', contact_email: '' } })
    const w = mount(EcranLegal, { attachTo: document.body })
    await vi.waitFor(() => expect(legal.etat).toBe('pret'))
    await flushPromises()
    expect(w.text()).toContain('l’éditeur du site, personne physique')
    expect(w.find('a[href^="mailto:"]').exists()).toBe(false)
    w.unmount()
  })

  it('si l’API échoue, l’écran s’affiche quand même', async () => {
    const f = vi.fn(async () => {
      throw new Error('réseau')
    })
    vi.stubGlobal('fetch', f)
    utiliserFetchApi(f)
    const w = mount(EcranLegal, { attachTo: document.body })
    await flushPromises()
    expect(w.findAll('article.doc')).toHaveLength(4)
    expect(legal.etat).toBe('inconnu')
    w.unmount()
  })

  it('une adresse de section fait défiler jusqu’à elle et lui donne le focus', async () => {
    const w = await monterApp('#/legal/cgu')
    expect(w.find('.app').attributes('data-ecran')).toBe('legal')
    expect(w.find('header h1').text()).toBe('Pages légales')
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
    expect(document.activeElement.id).toBe('cgu')
    expect(w.find('nav.toc a[aria-current="location"]').text()).toBe('CGU')
    w.unmount()
  })

  it('le texte est celui de docs/legal/textes-legaux.md (mot pour mot, hors note éditoriale)', async () => {
    const md = readFileSync(resolve(process.cwd(), '..', 'docs/legal/textes-legaux.md'), 'utf8')
    const corps = md.slice(md.indexOf('## Section 1'))
    // On compare sans aucune espace : seuls les caractères du texte comptent, pas la mise en page.
    const normaliser = (s) =>
      s
        .replace(/\{\{editeur\}\}/g, 'Éditeur Test')
        .replace(/\{\{contact\}\}/g, 'contact@exemple.fr')
        .replace(/^## Section \d+ — .*$/gm, '')
        .replace(/^\*\(Coordonnées à vérifier.*$/gm, '') // note pour l'éditeur, pas pour les visiteurs
        .replace(/^---$/gm, '')
        .replace(/^\|[-| ]+\|$/gm, '')
        .replace(/^- /gm, '')
        .replace(/[*`|#\s]/g, '')
    serveur()
    const w = mount(EcranLegal, { attachTo: document.body })
    await vi.waitFor(() => expect(legal.etat).toBe('pret'))
    await flushPromises()
    // L'écran ajoute des titres de section, des liens de navigation et le bouton du contact : on les retire du rendu.
    const rendu = w
      .findAll('article')
      .map((a) => {
        const c = a.element.cloneNode(true)
        c.querySelectorAll('h2, a.lnkrow, p:has(> a.btn), .btn').forEach((n) => n.remove())
        return c.textContent
      })
      .join('')
      .replace(/\s/g, '')
    // Dans la section 4, l'adresse est seule en gras sur sa ligne : le bouton la remplace.
    const attendu = normaliser(corps)
      .replace('abusif:contact@exemple.fr', 'abusif:')
    const ecart = [...attendu].findIndex((c, i) => c !== rendu[i])
    expect(ecart === -1 ? '' : attendu.slice(Math.max(0, ecart - 40), ecart + 40) + ' ≠ ' + rendu.slice(Math.max(0, ecart - 40), ecart + 40)).toBe('')
    expect(rendu.length).toBe(attendu.length)
    expect(SECTIONS).toHaveLength(4)
    w.unmount()
  })
})

describe('pied de page', () => {
  const LIENS = [
    ['Mentions légales', '#/legal/mentions'],
    ['Confidentialité', '#/legal/confidentialite'],
    ['CGU', '#/legal/cgu'],
    ['Contact', '#/legal/contact'],
  ]

  function verifierPied(w, nom) {
    const pied = w.find('footer.foot')
    expect(pied.exists(), nom).toBe(true)
    const liens = pied.findAll('nav a')
    expect(liens.map((a) => [a.text(), a.attributes('href')]), nom).toEqual(LIENS)
    for (const a of liens) expect(a.attributes('href'), nom).toMatch(/^#\//) // relatif : racine de domaine ou sous-dossier
    expect(pied.text(), nom).toContain('Service non affilié à Discord · Réservé aux 15 ans et plus')
    expect(pied.text(), nom).toContain('Version test')
  }

  it('présent sur chaque écran, déconnecté', async () => {
    for (const nom of Object.keys(HASHS)) {
      const w = await monterApp(HASHS[nom])
      verifierPied(w, nom)
      w.unmount()
      oublierCompte()
      compte.statut = 'inconnu'
    }
  }, 60000)

  it('présent sur chaque écran, connecté', async () => {
    for (const nom of Object.keys(HASHS)) {
      if (nom === 'suivi-modification') continue // sans message suivi ouvert, retour à la liste : couvert par bibliotheque-suivis
      const w = await monterApp(HASHS[nom], { moi: MOI_CONNECTE })
      verifierPied(w, nom)
      w.unmount()
      oublierCompte()
      compte.statut = 'inconnu'
    }
  }, 60000)

  it('aucun lien du site ne commence par « / » ou « http » (chemins relatifs, MILFORGE_BASE_PATH)', () => {
    const src = ['App.vue', 'components/EcranLegal.vue', 'components/EcranInscription.vue'].map((f) => readFileSync(join(process.cwd(), 'src', f), 'utf8'))
    for (const s of src) expect(s).not.toMatch(/href="(?:\/|https?:)/)
  })
})

describe('inscription', () => {
  it('les liens vers les CGU et la confidentialité remplacent l’emplacement du lot 5', () => {
    serveur()
    const w = mount(EcranInscription)
    const hrefs = w.findAll('.liens-legaux a').map((a) => a.attributes('href'))
    expect(hrefs).toEqual(['#/legal/cgu', '#/legal/confidentialite'])
    for (const a of w.findAll('.liens-legaux a')) expect(a.attributes('target')).toBe('_blank')
    expect(w.text()).not.toContain('prochaine version')
    w.unmount()
  })
})

describe('accessibilité des couleurs', () => {
  const css = readFileSync(join(process.cwd(), 'src/styles/variables.css'), 'utf8')
  const lum = (h) => {
    const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
    return (x + 0.05) / (y + 0.05)
  }
  const jeu = (debut) => Object.fromEntries([...css.slice(debut, debut + 1800).matchAll(/--(\w+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]))
  const themes = { clair: jeu(css.indexOf(':root')), sombre: jeu(css.indexOf('--bg: #16131d')) }

  it.each(Object.keys(themes))('texte du pied de page, du sommaire et des textes légaux : AA (4,5) en thème %s', (nom) => {
    const t = themes[nom]
    for (const [fg, bg] of [['mut', 'bg'], ['mut', 'sf'], ['mut', 'sf2'], ['ink', 'sf'], ['ink', 'sf2'], ['ink', 'bg'], ['acci', 'sf']]) {
      expect(ratio(t[fg], t[bg]), `${nom} ${fg}/${bg}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('les liens du pied de page et le sommaire font 44 px au moins', () => {
    const feuille = readFileSync(join(process.cwd(), 'src/styles/composants.css'), 'utf8') + readFileSync(join(process.cwd(), 'src/styles/legal.css'), 'utf8')
    expect(feuille).toMatch(/\.foot a \{[^}]*min-height: 44px; min-width: 44px/)
    expect(feuille).toMatch(/\.toc a \{[^}]*min-height: 44px/)
  })
})

describe('liens vers l’adresse en cours (pas de hashchange)', () => {
  const clic = (el, init = {}) => {
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init })
    el.dispatchEvent(ev)
    return ev
  }
  const remettre = async () => {
    await flushPromises()
    window.scrollTo.mockClear()
    Element.prototype.scrollIntoView.mockClear()
  }

  it('« ↑ Haut de la page » sur #/legal remonte et donne le focus au titre, à chaque clic', async () => {
    const w = await monterApp('#/legal')
    for (let i = 0; i < 2; i++) {
      await remettre()
      document.body.focus()
      const ev = clic(w.find('a.lnkrow[href="#/legal"]').element)
      await flushPromises()
      expect(ev.defaultPrevented).toBe(true)
      expect(window.scrollTo).toHaveBeenCalledWith(0, 0)
      expect(document.activeElement).toBe(document.querySelector('header h1'))
    }
    w.unmount()
  })

  it('le sommaire et le pied de page ramènent à la section CGU sur #/legal/cgu', async () => {
    const w = await monterApp('#/legal/cgu')
    for (const sel of ['nav.toc a[href="#/legal/cgu"]', 'nav.foot-liens a[href="#/legal/cgu"]']) {
      await remettre()
      document.body.focus()
      const ev = clic(w.find(sel).element)
      await flushPromises()
      expect(ev.defaultPrevented).toBe(true)
      expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
      expect(document.activeElement).toBe(document.getElementById('cgu'))
    }
    w.unmount()
  })

  it('une touche de modification laisse le navigateur ouvrir un nouvel onglet', async () => {
    const w = await monterApp('#/legal/cgu')
    await remettre()
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
      const ev = clic(w.find('nav.toc a[href="#/legal/cgu"]').element, init)
      expect(ev.defaultPrevented).toBe(false)
    }
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()
    w.unmount()
  })
})
