import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { envoyerMessage, messageEnvoi } from '../../src/discord/transport.js'
import { raisonIndisponible } from '../../src/discord/webhook.js'
import { formaterMo, formaterTaille } from '../../src/discord/fichiers.js'
import { LIMITES } from '../../src/discord/limits.js'
import { ajouterFichiers, fichiers, retirerFichier } from '../../src/state/fichiers.js'
import { CHAMPS_BROUILLON, donneesBrouillon, message, reinitialiser } from '../../src/state/message.js'
import { compteurs } from '../../src/state/compteurs.js'
import ApercuMessage from '../../src/components/ApercuMessage.vue'
import FichiersEditeur from '../../src/components/FichiersEditeur.vue'

const LIEN = 'https://discord.com/api/webhooks/123456789012345678/SecretTokenAbc123_-xyz'
const MO = 1024 * 1024
const fic = (nom, octets, type = 'image/png') => {
  const f = new File(['x'], nom, { type })
  Object.defineProperty(f, 'size', { value: octets })
  return f
}
const reponse = (status, corps) => ({ ok: status < 300, status, headers: { get: () => null }, json: async () => corps })

let revoquees
let n
beforeEach(() => {
  revoquees = []
  n = 0
  URL.createObjectURL = vi.fn(() => `blob:test/${++n}`)
  URL.revokeObjectURL = vi.fn((u) => revoquees.push(u))
  reinitialiser()
  revoquees.length = 0
})
afterEach(() => reinitialiser())

describe('envoi avec fichiers', () => {
  it('FormData : payload_json avec attachments, files[i] nommés, aucun Content-Type', async () => {
    const f = vi.fn(async () => reponse(200, {}))
    const a = fic('photo.jpg', 100, 'image/jpeg')
    const b = fic('notes.txt', 50, 'text/plain')
    const res = await envoyerMessage(LIEN, {
      content: 'Salut',
      fichiers: [{ id: 'f1', file: a, nom: 'photo.jpg', taille: 100 }, { id: 'f2', file: b, nom: 'notes.txt', taille: 50 }],
    }, { fetch: f })
    expect(res.ok).toBe(true)
    const [url, opts] = f.mock.calls[0]
    expect(url).toBe(LIEN + '?wait=true')
    expect(opts.body).toBeInstanceOf(FormData)
    const json = JSON.parse(opts.body.get('payload_json'))
    expect(json.content).toBe('Salut')
    expect(json.attachments).toEqual([{ id: 0, filename: 'photo.jpg' }, { id: 1, filename: 'notes.txt' }])
    expect(opts.body.get('files[0]').name).toBe('photo.jpg')
    expect(opts.body.get('files[1]').name).toBe('notes.txt')
    expect(Object.keys(opts.headers).map((k) => k.toLowerCase())).not.toContain('content-type')
    expect(opts.credentials).toBe('omit')
    expect(opts.referrerPolicy).toBe('no-referrer')
  })
  it('sans fichier : corps JSON inchangé, sans attachments', async () => {
    const f = vi.fn(async () => reponse(200, {}))
    await envoyerMessage(LIEN, { content: 'Salut', fichiers: [] }, { fetch: f })
    const opts = f.mock.calls[0][1]
    expect(opts.headers['Content-Type']).toBe('application/json')
    expect(JSON.parse(opts.body)).toEqual({ content: 'Salut', allowed_mentions: { parse: [] } })
  })
  it('413 : « Fichier trop lourd. Discord accepte 10 Mo au total… » ; un réessai renvoie les mêmes fichiers', async () => {
    const liste = [{ id: 'f1', file: fic('a.png', 10), nom: 'a.png', taille: 10 }]
    const f = vi.fn(async () => reponse(413))
    const res = await envoyerMessage(LIEN, { content: 'x', fichiers: liste }, { fetch: f })
    const m = messageEnvoi(res)
    expect(m.role).toBe('alert')
    expect(`${m.titre} ${m.texte}`).toBe('Fichier trop lourd. Discord accepte 10 Mo au total. Retirez ou réduisez un fichier, puis réessayez.')
    await envoyerMessage(LIEN, { content: 'x', fichiers: liste }, { fetch: f })
    expect(f.mock.calls[1][1].body.get('files[0]').name).toBe('a.png')
    expect(f.mock.calls[1][1].body.get('payload_json')).toBe(f.mock.calls[0][1].body.get('payload_json'))
  })
  it('erreur 400 de taille (code 40005) : même message', async () => {
    const f = vi.fn(async () => reponse(400, { code: 40005, message: 'Request entity too large' }))
    const res = await envoyerMessage(LIEN, { content: 'x', fichiers: [{ file: fic('a.png', 1), nom: 'a.png', taille: 1 }] }, { fetch: f })
    expect(messageEnvoi(res).titre).toBe('Fichier trop lourd.')
  })
})

describe('ajout et contrôles', () => {
  it('refuse le 11ᵉ fichier, ajoute les autres', () => {
    ajouterFichiers(Array.from({ length: 11 }, (_, i) => fic(`p${i}.png`, 1000)))
    expect(fichiers.liste).toHaveLength(LIMITES.fichiers)
    expect(fichiers.alertes).toHaveLength(1)
    expect(fichiers.alertes[0].texte).toContain('« p10.png » n’a pas été ajouté')
    expect(fichiers.alertes[0].texte).toContain('10 fichiers au plus')
  })
  it('refuse un dépassement de taille avec le texte de la maquette, ajoute les suivants qui tiennent', () => {
    ajouterFichiers([fic('photo-salle.jpg', 2.4 * MO, 'image/jpeg')])
    ajouterFichiers([fic('photo-vacances.png', 9.1 * MO), fic('petit.txt', 1000, 'text/plain')])
    expect(fichiers.liste.map((f) => f.nom)).toEqual(['photo-salle.jpg', 'petit.txt'])
    const a = fichiers.alertes[0]
    expect(`${a.titre} ${a.texte}`).toBe(
      'Fichier trop lourd. « photo-vacances.png » (9,1 Mo) n’a pas été ajouté : avec les 2,4 Mo déjà joints, le total dépasserait 10 Mo, la limite de Discord. Choisissez une image plus légère ou retirez un fichier.',
    )
  })
  it('refuse un fichier vide', () => {
    ajouterFichiers([fic('vide.txt', 0, 'text/plain')])
    expect(fichiers.liste).toHaveLength(0)
    expect(fichiers.alertes[0].titre).toBe('Fichier vide.')
  })
  it('tailles lisibles en français', () => {
    expect(formaterTaille(340 * 1024)).toBe('340 Ko')
    expect(formaterTaille(2.4 * MO)).toBe('2,4 Mo')
    expect(formaterMo(0)).toBe('0 Mo')
    expect(formaterMo(LIMITES.fichiersOctets)).toBe('10 Mo')
  })
  it('raisonIndisponible : fichier seul valide ; limites dépassées bloquées', () => {
    const base = { webhookUrl: LIEN, statut: 'ok' }
    const un = [{ taille: 10 }]
    expect(raisonIndisponible({ ...base, fichiers: un })).toBeNull()
    expect(raisonIndisponible({ ...base })).toContain('message vide')
    expect(raisonIndisponible({ ...base, fichiers: Array.from({ length: 11 }, () => ({ taille: 1 })) })).toContain('11 fichiers')
    expect(raisonIndisponible({ ...base, fichiers: [{ taille: LIMITES.fichiersOctets + 1 }] })).toContain('Retirez')
  })
  it('compteurs : jauge Fichiers en nombre et en Mo', () => {
    ajouterFichiers([fic('a.jpg', 2.4 * MO, 'image/jpeg')])
    const c = compteurs.value
    expect(c.find((x) => x.id === 'fichiers')).toMatchObject({ valeur: 1, max: 10 })
    expect(c.find((x) => x.id === 'fichiers-taille').texte).toBe('2,4 Mo / 10 Mo')
  })
})

describe('mémoire seulement', () => {
  it('les fichiers ne sont jamais dans le brouillon ni dans localStorage', () => {
    ajouterFichiers([fic('a.png', 100)])
    expect(CHAMPS_BROUILLON).not.toContain('fichiers')
    expect(Object.keys(donneesBrouillon())).not.toContain('fichiers')
    expect(JSON.stringify(donneesBrouillon())).not.toContain('a.png')
    expect(JSON.stringify(Object.entries(localStorage))).not.toContain('a.png')
  })
  it('URL libérées au retrait et au « Nouveau message »', () => {
    ajouterFichiers([fic('a.png', 100), fic('b.gif', 100, 'image/gif'), fic('c.txt', 100, 'text/plain')])
    const [a, b] = fichiers.liste
    expect(fichiers.liste[2].url).toBe('')
    retirerFichier(a.id)
    expect(revoquees).toEqual([a.url])
    reinitialiser()
    expect(revoquees).toEqual([a.url, b.url])
    expect(fichiers.liste).toHaveLength(0)
  })
})

describe('section « 6. Fichiers » et aperçu', () => {
  it('compteur, bouton Retirer nommé, note, alerte', async () => {
    const w = mount(FichiersEditeur, { attachTo: document.body })
    ajouterFichiers([fic('photo-salle.jpg', 2.4 * MO, 'image/jpeg'), fic('énorme.png', 9.1 * MO)])
    await w.vm.$nextTick()
    expect(w.find('h2').text()).toBe('6. Fichiers 1 / 10 · 2,4 Mo / 10 Mo')
    const b = w.find('button[aria-label="Retirer le fichier photo-salle.jpg"]')
    expect(b.exists()).toBe(true)
    expect(w.find('label.btn input[type=file][multiple]').exists()).toBe(true)
    // WCAG 2.5.3 : le nom accessible commence par le texte visible (« ＋ » décoratif)
    expect(w.find('input[type=file]').attributes('aria-label')).toBeUndefined()
    const lab = w.find('label.fpick')
    expect(lab.find('span[aria-hidden=true]').text()).toBe('＋')
    expect(lab.text()).toContain('Ajouter une photo ou un fichier')
    expect(w.find('.note.wa[role=alert]').text()).toContain('Fichier trop lourd. « énorme.png » (9,1 Mo)')
    expect(w.text()).toContain('Ils ne sont jamais stockés chez nous')
    await b.trigger('click')
    expect(fichiers.liste).toHaveLength(0)
    w.unmount()
  })
  it('aperçu : image via blob:, autres fichiers (SVG compris) en pastille, après les embeds', () => {
    const liste = [
      { id: '1', nom: 'photo.jpg', taille: 2.4 * MO, url: 'blob:test/1' },
      { id: '2', nom: '<b>logo</b>.svg', taille: 2048, url: '' },
    ]
    const w = mount(ApercuMessage, { props: { texte: '', fichiers: liste, embeds: [{ id: 'e', title: 'Titre', description: 'x', color: '#336699', fields: [] }] } })
    const img = w.find('img.pj-img')
    expect(img.attributes('src')).toBe('blob:test/1')
    expect(img.attributes('alt')).toBe('photo.jpg')
    const p = w.find('.fi')
    expect(p.find('.fn').text()).toBe('<b>logo</b>.svg')
    expect(p.find('.fn b').exists()).toBe(false)
    expect(p.find('.fs').text()).toBe('2 Ko')
    const html = w.html()
    expect(html.indexOf('Titre')).toBeLessThan(html.indexOf('pj-img'))
  })
})
