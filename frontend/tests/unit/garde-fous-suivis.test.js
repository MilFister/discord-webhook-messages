// Garde-fous de sécurité des messages suivis (lot 6, docs/securite.md § 11).
// Ce fichier échoue si du code des messages suivis :
//   - fait un DELETE, ou un POST vers une adresse de webhook Discord (seul l'envoi normal, discord/transport.js, a le droit de poster) ;
//   - met une clé interdite dans le corps du PATCH (attachments, files, username, avatar_url, flags, thread_name, components) ;
//   - laisse le lien du webhook apparaître dans l'adresse (hash), le stockage du navigateur, la console ou les erreurs affichées.
// Le volet serveur (src/) est contrôlé par tests/php/GardeFousSuivisTest.php.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { utiliserFetchApi, utiliserJeton } from '../../src/api/client.js'
import { etatVersCorpsPatch, messageVersEtatSuivi } from '../../src/discord/conversionSuivi.js'
import { corpsModification, modifierMessageSuivi } from '../../src/discord/suivi.js'
import EcranModificationSuivi from '../../src/components/EcranModificationSuivi.vue'
import OngletSuivis from '../../src/components/OngletSuivis.vue'
import { bibliotheque } from '../../src/state/bibliotheque.js'
import { compte, oublierCompte } from '../../src/state/compte.js'
import { declaration, reinitialiserDeclaration } from '../../src/state/declarationSuivi.js'
import { edition, etatSuivi, fermerSuivi, ouvrirSuivi } from '../../src/state/modificationSuivi.js'
import { chargerSuivis, suivis } from '../../src/state/suivis.js'

globalThis.__APP_VERSION__ = 'test'

const SRC = resolve(process.cwd(), 'src')
const CLES_INTERDITES = ['attachments', 'files', 'username', 'avatar_url', 'flags', 'thread_name', 'components', 'tts', 'poll', 'payload_json']

/* ───────────────────────── Lecture du code source ───────────────────────── */

function fichiers(dossier = SRC) {
  return readdirSync(dossier).flatMap((n) => {
    const p = join(dossier, n)
    return statSync(p).isDirectory() ? fichiers(p) : /\.(js|vue)$/.test(n) ? [p] : []
  })
}
const TOUS = fichiers()
const rel = (p) => relative(SRC, p).split('\\').join('/')
const lire = (p) => readFileSync(p, 'utf8')
/** Code sans les commentaires (les en-têtes expliquent ce qui est interdit : ils ne doivent pas compter). */
const code = (p) => lire(p).replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1')

/** Imports locaux (relatifs) d'un fichier, résolus en chemins absolus. */
function importsLocaux(p) {
  const out = []
  for (const m of lire(p).matchAll(/(?:import|export)\s[^'"]*?from\s+['"](\.{1,2}\/[^'"]+)['"]|import\s*\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) {
    const cible = resolve(dirname(p), m[1] || m[2])
    out.push(cible)
  }
  return out
}

/** Points d'entrée des messages suivis : tout fichier dont le nom parle de suivi, plus l'aide au lien de message. */
const ENTREES = TOUS.filter((p) => /suivi/i.test(rel(p)) || /lienMessage|AideLienMessage/.test(rel(p)))

/** Fermeture transitive des imports locaux depuis les points d'entrée. */
function atteignables() {
  const vus = new Set()
  const pile = [...ENTREES]
  while (pile.length) {
    const p = pile.pop()
    if (vus.has(p)) continue
    vus.add(p)
    for (const c of importsLocaux(p)) if (TOUS.includes(c)) pile.push(c)
  }
  return [...vus]
}

/** Méthodes HTTP passées à fetch dans un fichier (`method: 'X'`). Les appels à notre API passent par `methode:` (api/client.js). */
const methodes = (p) => [...new Set([...code(p).matchAll(/\bmethod\s*:\s*['"`]([A-Za-z]+)['"`]/g)].map((m) => m[1].toUpperCase()))].sort()
/** Méthodes demandées à notre API (`methode: 'X'`). */
const methodesApi = (p) => [...new Set([...code(p).matchAll(/\bmethode\s*:\s*['"`]([A-Za-z]+)['"`]/g)].map((m) => m[1].toUpperCase()))].sort()

/** Corps d'une fonction nommée (accolades équilibrées), pour des contrôles ciblés. */
function corpsFonction(src, nom) {
  const i = src.indexOf(`function ${nom}(`)
  expect(i, `fonction ${nom} introuvable`).toBeGreaterThan(-1)
  let j = src.indexOf('{', src.indexOf(')', i))
  let n = 0
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') n++
    else if (src[k] === '}' && --n === 0) return src.slice(j, k + 1)
  }
  throw new Error(`fonction ${nom} non terminée`)
}

/** Toutes les clés d'un objet, à toute profondeur. */
function clesProfondes(o, acc = new Set()) {
  if (Array.isArray(o)) o.forEach((x) => clesProfondes(x, acc))
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { acc.add(k); clesProfondes(v, acc) }
  return acc
}

describe('garde-fou : le code des messages suivis ne poste ni ne supprime rien sur Discord', () => {
  it('les points d’entrée des suivis sont bien trouvés (le contrôle n’est pas vide)', () => {
    const noms = ENTREES.map(rel)
    for (const attendu of ['discord/suivi.js', 'discord/conversionSuivi.js', 'state/suivis.js', 'state/modificationSuivi.js', 'state/declarationSuivi.js',
      'components/EcranModificationSuivi.vue', 'components/DeclarationSuivi.vue', 'components/OngletSuivis.vue']) {
      expect(noms).toContain(attendu)
    }
  })

  it('aucun fichier du site ne fait de DELETE (ni suivis, ni envoi, ni API)', () => {
    for (const p of TOUS) {
      expect(methodes(p), rel(p)).not.toContain('DELETE')
      expect(methodesApi(p).every((m) => m === 'GET' || m === 'POST'), rel(p)).toBe(true)
      expect(code(p), rel(p)).not.toMatch(/['"`]DELETE['"`]/)
    }
  })

  it('PATCH n’existe que dans discord/suivi.js ; POST vers Discord n’existe que dans l’envoi normal (discord/transport.js)', () => {
    const carte = {}
    for (const p of TOUS) {
      const m = methodes(p)
      if (m.length) carte[rel(p)] = m
    }
    // api/client.js reçoit la méthode en paramètre (notre API : GET ou POST, jamais Discord).
    expect(carte).toEqual({
      'discord/suivi.js': ['GET', 'PATCH'],
      'discord/transport.js': ['GET', 'POST'],
    })
    for (const p of TOUS) if (rel(p) !== 'discord/suivi.js') expect(code(p), rel(p)).not.toMatch(/['"`]PATCH['"`]/)
  })

  it('le code atteint depuis les suivis n’importe ni l’envoi (state/envoi.js), ni les fonctions d’envoi de transport.js', () => {
    const graphe = atteignables().map(rel)
    expect(graphe.length).toBeGreaterThan(ENTREES.length)
    expect(graphe).toContain('discord/suivi.js')
    expect(graphe).not.toContain('state/envoi.js')
    // transport.js est atteint par la bibliothèque (vérification d'un webhook, en GET) : seule cette lecture peut en être importée.
    for (const f of graphe) {
      for (const m of code(join(SRC, f)).matchAll(/import\s*\{([^}]*)\}\s*from\s*['"][^'"]*\/transport\.js['"]/g)) {
        const noms = m[1].split(',').map((x) => x.trim().split(/\s+as\s+/)[0]).filter(Boolean)
        expect(noms.filter((n) => n !== 'verifierWebhook'), f).toEqual([])
      }
      expect(code(join(SRC, f)), f).not.toMatch(/import\s+\*\s+as\s+\w+\s+from\s+['"][^'"]*\/transport\.js['"]/)
    }
    for (const f of graphe.filter((x) => x !== 'discord/transport.js')) {
      const src = code(join(SRC, f))
      expect(src, f).not.toMatch(/\b(envoyerMessage|adresseEnvoi|construireCorps|requete)\s*\(/)
      expect(src, f).not.toMatch(/\bwait=true|[?&]wait\b/)
      expect(src, f).not.toMatch(/\bnew\s+FormData\b|payload_json/)
    }
  })

  it('dans le code atteint depuis les suivis, seul discord/suivi.js appelle Discord, et api/client.js notre API', () => {
    for (const f of atteignables().map(rel)) {
      if (f === 'discord/suivi.js' || f === 'api/client.js') continue
      expect(code(join(SRC, f)), f).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|sendBeacon|new\s+WebSocket|EventSource/)
    }
    const client = code(join(SRC, 'api/client.js'))
    expect(client).not.toMatch(/discord(app)?\.com/i)
    // discord/suivi.js : chaque appel passe par adresseMessage (webhooks/{id}/{token}/messages/{id}) ou la lecture du webhook (GET).
    const suivi = code(join(SRC, 'discord/suivi.js'))
    expect(suivi).toMatch(/\/messages\/\$\{messageId\}/)
    expect([...suivi.matchAll(/method:\s*'([A-Z]+)'/g)].map((m) => m[1])).toEqual(['GET', 'GET', 'PATCH'])
    expect(corpsFonction(suivi, 'lireWebhookSuivi')).toMatch(/method: 'GET'/)
    expect(corpsFonction(suivi, 'lireWebhookSuivi')).not.toMatch(/PATCH/)
  })

  it('les fonctions qui fabriquent le corps du PATCH ne nomment aucune clé interdite', () => {
    const blocs = [
      corpsFonction(code(join(SRC, 'discord/suivi.js')), 'corpsModification'),
      corpsFonction(code(join(SRC, 'discord/suivi.js')), 'modifierMessageSuivi'),
      corpsFonction(code(join(SRC, 'discord/conversionSuivi.js')), 'etatVersCorpsPatch'),
    ]
    for (const b of blocs) {
      for (const cle of CLES_INTERDITES) expect(b, cle).not.toMatch(new RegExp(`\\b${cle}\\b`))
    }
  })
})

describe('garde-fou : le corps du PATCH ne contient que content, embeds et allowed_mentions', () => {
  // État hostile : toutes les clés interdites, à la racine et dans les embeds.
  const hostile = () => {
    const extra = Object.fromEntries(CLES_INTERDITES.map((k) => [k, k === 'flags' ? 4096 : [{ id: '1' }]]))
    return {
      ...extra,
      content: 'Texte',
      embeds: [{ id: 'e1', title: 'Titre', description: 'Desc', ...extra, fields: [{ name: 'a', value: 'b', inline: false, ...extra }] }],
    }
  }

  // État de l'éditeur tiré d'un message relu qui porte lui-même pièces jointes, drapeaux, composants…, puis pollué.
  const etatHostile = () => {
    const h = hostile()
    const lu = messageVersEtatSuivi({
      id: '1203947561820334821', webhook_id: '1203947561820330099', ...h,
      embeds: [{ type: 'rich', title: 'T', description: 'D', footer: { text: 'p', icon_url: 'https://cdn.discordapp.com/x.png' }, ...h }],
      attachments: [{ id: '1111111111111111111', filename: 'a.pdf', size: 1 }],
      author: { id: '1203947561820330099', username: 'Bot', avatar: null },
    })
    expect(lu.ok).toBe(true)
    const extra = Object.fromEntries(CLES_INTERDITES.map((k) => [k, [{ id: '1' }]]))
    Object.assign(lu.etat, extra)
    lu.etat.embeds.forEach((e) => Object.assign(e, extra))
    return [lu.etat, lu.conserves]
  }

  it('corpsModification et etatVersCorpsPatch écartent toute clé interdite, à toute profondeur', () => {
    for (const corps of [corpsModification(hostile()), etatVersCorpsPatch(...etatHostile()), corpsModification(etatVersCorpsPatch(...etatHostile()))]) {
      expect(Object.keys(corps).sort()).toEqual(['allowed_mentions', 'content', 'embeds'])
      expect(corps.allowed_mentions).toEqual({ parse: [] })
      const cles = clesProfondes(corps)
      for (const cle of CLES_INTERDITES) expect(cles.has(cle), cle).toBe(false)
    }
  })

  it('modifierMessageSuivi n’envoie qu’un PATCH JSON, sans clé interdite, quel que soit le corps reçu', async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, status: 200, headers: { get: () => null }, json: async () => ({}) })
    const lien = 'https://discord.com/api/webhooks/1203947561820330099/jeton-factice_0123456789'
    await modifierMessageSuivi(lien, { messageId: '1203947561820334821', threadId: '1203947561820332216' }, hostile(), { fetch: f })
    expect(f).toHaveBeenCalledTimes(1)
    const [url, opt] = f.mock.calls[0]
    expect(opt.method).toBe('PATCH')
    expect(url).toMatch(/^https:\/\/discord\.com\/api\/v10\/webhooks\/\d+\/[^/]+\/messages\/\d+\?thread_id=\d+$/)
    expect(url).not.toMatch(/wait=/)
    expect(typeof opt.body).toBe('string') // jamais de FormData : aucun fichier ne peut partir
    const envoye = JSON.parse(opt.body)
    expect(Object.keys(envoye).sort()).toEqual(['allowed_mentions', 'content', 'embeds'])
    const cles = clesProfondes(envoye)
    for (const cle of CLES_INTERDITES) expect(cles.has(cle), cle).toBe(false)
  })
})

/* ───────────────────────── Le lien du webhook ne fuit pas ───────────────────────── */

const WID = '1203947561820330099'
const TOKEN = 'FacticeJETON_suivi-fuite-0123456789abcdef'
const LIEN = `https://discord.com/api/webhooks/${WID}/${TOKEN}`
const MID = '1203947561820334821'

const repJson = (statut, corps) => ({ ok: statut >= 200 && statut < 300, status: statut, headers: { get: () => null }, json: async () => corps })
const ok = (data, statut = 200) => repJson(statut, { ok: true, data })
const messageDiscord = (extra = {}) => ({
  id: MID, webhook_id: WID, flags: 0, timestamp: '2026-12-03T19:05:00+00:00', edited_timestamp: null,
  content: 'Règlement', embeds: [], attachments: [], author: { id: WID, username: 'Forge Bot', avatar: null }, ...extra,
})
const suivi = (id, name) => ({
  id, name, webhook: { id: 3, name: 'Annonces', hint: 'cdef' }, message_id: MID, thread_id: null,
  last_checked_at: null, created_at: '2026-12-10T17:20:00Z', updated_at: '2026-12-10T17:20:00Z',
})

let appelsApi
let appelsDiscord
let reponseDiscord
let routesApi
let consoles

function installer(liste = []) {
  appelsApi = []
  appelsDiscord = []
  reponseDiscord = () => repJson(200, messageDiscord())
  routesApi = {
    suivis: () => ok({ suivis: liste, quota: { used: liste.length, max: 100 } }),
    webhooks: () => ok({ webhooks: [], quota: { used: 0, max: 50 } }),
    'suivi-lien': () => ok({ url: LIEN, message_id: MID, thread_id: null }),
    'suivi-verification': (a) => ok({ suivi: suivi(a.corps.id, 'Règlement') }),
  }
  utiliserFetchApi(vi.fn(async (url, opts) => {
    const nom = new URL(url, 'http://localhost/').searchParams.get('route')
    const appel = { route: nom, url: String(url), methode: opts.method, corps: opts.body ? JSON.parse(opts.body) : null }
    appelsApi.push(appel)
    const r = routesApi[nom]
    return r ? r(appel) : repJson(404, { ok: false, error: { code: 'unknown_route', message: 'Route inconnue.' } })
  }))
  globalThis.fetch = vi.fn(async (url, opts = {}) => {
    appelsDiscord.push({ url: String(url), methode: opts.method })
    return reponseDiscord(String(url), opts)
  })
}

/** Tout ce que le navigateur garde ou montre, hors du champ où la personne a elle-même collé le lien. */
function traces() {
  const stockage = (s) => JSON.stringify(Object.fromEntries(Array.from({ length: s.length }, (_, i) => [s.key(i), s.getItem(s.key(i))])))
  return {
    hash: location.hash,
    adresse: location.href,
    historique: JSON.stringify(history.state ?? null),
    localStorage: stockage(localStorage),
    sessionStorage: stockage(sessionStorage),
    cookies: document.cookie,
    page: document.body.innerHTML,
    texte: document.body.textContent,
    alertes: [...document.querySelectorAll('[role="alert"], [role="status"], .note, .er, [aria-live]')].map((e) => e.textContent).join('\n'),
    attributs: [...document.querySelectorAll('*')].flatMap((e) => [...e.attributes].map((a) => a.value)).join('\n'),
    console: JSON.stringify(consoles.flatMap((s) => s.mock.calls.flat().map(String))),
  }
}
function sansFuite(etape) {
  for (const [ou, valeur] of Object.entries(traces())) {
    expect(valeur, `${etape} : le jeton apparaît dans ${ou}`).not.toContain(TOKEN)
  }
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  location.hash = ''
  window.dwmTheme = { get: () => 'auto', set: vi.fn() }
  consoles = ['log', 'info', 'warn', 'error', 'debug'].map((m) => vi.spyOn(console, m).mockImplementation(() => {}))
  utiliserJeton('csrf-1')
  oublierCompte()
  fermerSuivi()
  reinitialiserDeclaration()
  compte.statut = 'connecte'
  compte.utilisateur = { username: 'milfister', theme: 'auto', created_at: '2026-11-03T10:00:00Z' }
  compte.quotas = { webhooks: { used: 0, max: 50 }, messages: { used: 0, max: 200 } }
  compte.maxOctets = 65536
  compte.webhooksDisponibles = true
})
afterEach(() => {
  utiliserFetchApi(null)
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('garde-fou : le lien du webhook d’un suivi n’apparaît jamais en clair dans le navigateur', () => {
  it('déclaration avec un lien collé : ni hash, ni stockage, ni console, ni erreur affichée, même si Discord renvoie le jeton', async () => {
    installer([])
    bibliotheque.webhooks = []
    bibliotheque.webhooksCharges = true
    await chargerSuivis()
    const w = mount(OngletSuivis, { attachTo: document.body })
    await flushPromises()
    const champ = w.find('#suivi-lien-webhook')
    expect(champ.exists()).toBe(true)
    await w.find('#suivi-nom').setValue('Règles')
    await w.find('#suivi-message').setValue(MID)
    await champ.setValue(LIEN)
    sansFuite('lien collé')

    // Discord refuse en citant le jeton (400), puis répond 500 avec le jeton, puis ne répond pas.
    const webhookOk = repJson(200, { id: WID, name: 'Annonces', channel_id: '1190000000000000001', guild_id: '1184000000000000001', avatar: null })
    const erreurs = [
      repJson(400, { code: 50035, message: `Invalid token ${TOKEN}`, errors: { content: { _errors: [{ code: 'X', message: `bad ${LIEN}` }] } } }),
      repJson(500, { message: TOKEN }),
      repJson(429, { message: TOKEN, retry_after: 1 }),
      null,
    ]
    for (const e of erreurs) {
      reponseDiscord = (url) => {
        if (!url.includes('/messages/')) return webhookOk
        if (e === null) throw new TypeError(`Failed to fetch ${url}`)
        return e
      }
      await w.find('form').trigger('submit')
      await flushPromises()
      sansFuite(`erreur Discord ${e ? e.status : 'réseau'}`)
    }
    // Le serveur refuse l'ajout (message d'erreur affiché) : toujours rien.
    reponseDiscord = (url) => (url.includes('/messages/') ? repJson(200, messageDiscord()) : webhookOk)
    routesApi['suivi-ajout'] = () => repJson(409, { ok: false, error: { code: 'tracked_exists', message: 'Ce message est déjà suivi sous le nom « R ».' } })
    await w.find('form').trigger('submit')
    await flushPromises()
    const oui = w.findAll('button').find((b) => b.text().startsWith('Oui, le suivre'))
    expect(oui).toBeTruthy()
    await oui.trigger('click')
    await flushPromises()
    sansFuite('refus du serveur')
    // Succès : le lien est effacé du formulaire et de l'état ; il n'est ni dans la liste ni dans l'adresse.
    routesApi['suivi-ajout'] = (a) => ok({ suivi: suivi(9, a.corps.name), quota: { used: 1, max: 100 }, webhook: { id: 8, name: 'Annonces', hint: 'cdef' }, webhook_created: true, webhooks_quota: { used: 1, max: 50 } }, 201)
    const oui2 = w.findAll('button').find((b) => b.text().startsWith('Oui, le suivre'))
    if (oui2) {
      await oui2.trigger('click')
    } else {
      await w.find('form').trigger('submit')
      await flushPromises()
      await w.findAll('button').find((b) => b.text().startsWith('Oui, le suivre')).trigger('click')
    }
    await flushPromises()
    const ajout = appelsApi.filter((a) => a.route === 'suivi-ajout').at(-1)
    expect(ajout.corps.webhook_url).toBe(LIEN) // le lien ne part que dans le corps POST de notre API…
    expect(ajout.url).not.toContain(TOKEN) // … jamais dans l'adresse de la requête
    expect(appelsApi.every((a) => !a.url.includes(TOKEN))).toBe(true)
    expect(JSON.stringify(declaration)).not.toContain(TOKEN)
    expect(JSON.stringify(suivis)).not.toContain(TOKEN)
    expect(document.querySelector('#suivi-lien-webhook')?.value ?? '').toBe('')
    sansFuite('après l’ajout')
    expect(appelsDiscord.every((a) => a.methode === 'GET')).toBe(true)
    w.unmount()
  })

  it('écran de modification : le lien reçu de suivi-lien n’est ni dans l’état réactif, ni dans la page, ni dans les erreurs', async () => {
    installer([suivi(7, 'Règlement')])
    await chargerSuivis()
    await ouvrirSuivi(7)
    location.hash = '#/suivi/modification'
    const w = mount(EcranModificationSuivi, { attachTo: document.body })
    await flushPromises()
    expect(appelsDiscord[0].url).toContain(TOKEN) // le lien sert bien à parler à Discord…
    sansFuite('ouverture') // … mais n'est montré ni gardé nulle part
    for (const etat of [edition, etatSuivi, suivis, declaration]) expect(JSON.stringify(etat)).not.toContain(TOKEN)

    const erreurs = [
      repJson(400, { code: 50035, message: `Invalid Form Body ${TOKEN}`, errors: { embeds: { 0: { title: { _errors: [{ code: 'X', message: `lien ${LIEN}` }] } } } } }),
      repJson(401, { message: TOKEN, code: 50027 }),
      repJson(503, { message: LIEN }),
      null,
    ]
    for (const e of erreurs) {
      await w.find('#suivi-texte').setValue(`Nouveau texte ${appelsDiscord.length}`)
      await w.findAll('button').find((b) => b.text().startsWith('Enregistrer la modification')).trigger('click')
      await flushPromises()
      reponseDiscord = (url, opts) => {
        if (opts.method !== 'PATCH') return repJson(200, messageDiscord())
        if (e === null) throw new TypeError(`NetworkError ${url}`)
        return e
      }
      const oui = w.find('[role="alertdialog"]').findAll('button').find((b) => b.text() === 'Oui, modifier')
      expect(oui).toBeTruthy()
      await oui.trigger('click')
      await flushPromises()
      expect(document.querySelector('.note.er[role="alert"], .note.wa[role="alert"]')).not.toBeNull()
      sansFuite(`PATCH refusé ${e ? e.status : 'réseau'}`)
      for (const etat of [edition, etatSuivi, suivis]) expect(JSON.stringify(etat)).not.toContain(TOKEN)
    }
    expect(location.hash).toBe('#/suivi/modification')
    expect(appelsDiscord.every((a) => ['GET', 'PATCH'].includes(a.methode))).toBe(true)
    w.unmount()
    fermerSuivi()
  })
})

/* ───────────────────────── CSP et rendu du contenu relu ───────────────────────── */

/** CSP de production (public/.htaccess) : { directive: [sources] }. */
function csp() {
  const htaccess = readFileSync(resolve(process.cwd(), '..', 'public', '.htaccess'), 'utf8')
  const m = /Header always set Content-Security-Policy "([^"]+)"/.exec(htaccess)
  expect(m, 'CSP absente de public/.htaccess').not.toBeNull()
  return Object.fromEntries(m[1].split(';').map((d) => d.trim().split(/\s+/)).filter((d) => d[0]).map(([n, ...s]) => [n, s]))
}
/** Vrai si `url` est permise par les sources `sources` (sous-ensemble de CSP3 suffisant ici : 'self', schéma, hôte exact). */
function permis(sources, url, origine = 'https://site.example') {
  const u = new URL(url, origine)
  return sources.some((s) => {
    if (s === "'self'") return u.origin === origine
    if (/^[a-z]+:$/.test(s)) return u.protocol === s
    if (/^https?:\/\/[^/*]+$/.test(s)) return u.origin === s
    return false
  })
}

describe('garde-fou : la CSP permet la lecture et la modification sur discord.com, sans s’ouvrir davantage', () => {
  const lien = 'https://discord.com/api/webhooks/1203947561820330099/jeton-factice_0123456789'
  const ids = { messageId: '1203947561820334821', threadId: '1203947561820332216' }

  it('connect-src : exactement notre site et https://discord.com ; chaque appel des suivis (GET et PATCH) y est permis', async () => {
    const c = csp()
    expect(c['connect-src']).toEqual(["'self'", 'https://discord.com'])
    const appels = []
    const f = vi.fn(async (url, opt) => {
      appels.push([url, opt.method])
      return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ id: ids.messageId, webhook_id: '1203947561820330099', content: '', embeds: [] }) }
    })
    const { lireMessageSuivi, lireWebhookSuivi } = await import('../../src/discord/suivi.js')
    await lireWebhookSuivi(lien, { fetch: f })
    await lireMessageSuivi(lien, ids, { fetch: f })
    await lireMessageSuivi(lien, { messageId: ids.messageId }, { fetch: f })
    await modifierMessageSuivi(lien, ids, { content: 'x', embeds: [] }, { fetch: f })
    expect(appels.map((a) => a[1])).toEqual(['GET', 'GET', 'GET', 'PATCH'])
    for (const [url] of appels) expect(permis(c['connect-src'], url), url).toBe(true)
    // La CSP ne s'ouvre pas à d'autres domaines de Discord ni à un tiers : un appel ailleurs serait bloqué.
    for (const ailleurs of ['https://discordapp.com/api/v10/webhooks/1/2', 'https://cdn.discordapp.com/x', 'https://ptb.discord.com/api', 'https://evil.example/', 'http://discord.com/api']) {
      expect(permis(c['connect-src'], ailleurs), ailleurs).toBe(false)
    }
    expect(c['default-src']).toEqual(["'self'"])
    expect(c['script-src']).toEqual(["'self'"])
    expect(c['form-action']).toEqual(["'self'"])
  })

  it('img-src : les images d’un message relu (CDN de Discord, adresses https des embeds) s’affichent, rien d’autre n’est chargé', async () => {
    const c = csp()
    expect(c['img-src']).toEqual(["'self'", 'data:', 'blob:', 'https:'])
    installer([suivi(7, 'Règlement')])
    reponseDiscord = () => repJson(200, messageDiscord({
      author: { id: WID, username: 'Forge Bot', avatar: 'a1b2c3d4e5f6' },
      embeds: [{
        type: 'rich', title: 'T', url: 'javascript:alert(1)', description: 'D',
        image: { url: 'https://media.discordapp.net/attachments/1/2/image.png' },
        thumbnail: { url: 'http://insecure.example/x.png' },
        author: { name: 'A', url: 'javascript:alert(2)', icon_url: 'javascript:alert(3)' },
        footer: { text: 'pied', icon_url: 'https://cdn.discordapp.com/icon.png' },
      }],
    }))
    await chargerSuivis()
    await ouvrirSuivi(7)
    const w = mount(EcranModificationSuivi, { attachTo: document.body })
    await flushPromises()
    const images = [...document.querySelectorAll('img[src]')].map((i) => i.getAttribute('src'))
    expect(images.length).toBeGreaterThan(0)
    expect(images.some((s) => s.startsWith('https://media.discordapp.net/'))).toBe(true)
    for (const s of images) {
      expect(permis(c['img-src'], s), s).toBe(true)
      expect(s).not.toMatch(/^(javascript|http):/i)
    }
    for (const a of document.querySelectorAll('[href]')) expect(a.getAttribute('href')).not.toMatch(/^\s*javascript:/i)
    w.unmount()
    fermerSuivi()
  })
})

describe('garde-fou : le contenu relu depuis Discord est rendu comme du texte', () => {
  it('aucun fichier du site n’injecte de HTML (v-html, innerHTML, insertAdjacentHTML, document.write)', () => {
    for (const p of TOUS) {
      expect(code(p), rel(p)).not.toMatch(/v-html|\binnerHTML\b|\bouterHTML\b|insertAdjacentHTML|document\.write|createContextualFragment|DOMParser/)
    }
  })

  it('texte, embeds, nom et pièces jointes piégés restent du texte dans l’éditeur et dans l’aperçu', async () => {
    const piege = '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>'
    window.__xss = 0
    installer([suivi(7, 'Règlement')])
    reponseDiscord = () => repJson(200, messageDiscord({
      content: `${piege} **gras** [lien](javascript:alert(1))`,
      author: { id: WID, username: piege, avatar: null },
      embeds: [{ type: 'rich', title: piege, description: piege, fields: [{ name: piege, value: piege }], footer: { text: piege }, author: { name: piege } }],
      attachments: [{ id: '1111111111111111111', filename: `${piege}.pdf`, size: 10 }],
    }))
    await chargerSuivis()
    await ouvrirSuivi(7)
    const w = mount(EcranModificationSuivi, { attachTo: document.body })
    await flushPromises()
    expect(w.find('#suivi-texte').element.value).toContain(piege)
    expect(document.querySelectorAll('script')).toHaveLength(0)
    expect(document.querySelector('img[src="x"], [onerror]')).toBeNull()
    expect(document.body.textContent).toContain('<script>window.__xss=2</script>') // affiché, pas exécuté
    expect(window.__xss).toBe(0)
    for (const a of document.querySelectorAll('[href]')) expect(a.getAttribute('href')).not.toMatch(/^\s*javascript:/i)
    w.unmount()
    fermerSuivi()
  })
})
