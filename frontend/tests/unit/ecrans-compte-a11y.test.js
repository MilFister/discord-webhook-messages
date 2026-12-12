import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { utiliserFetchApi } from '../../src/api/client.js'
import EcranCompte from '../../src/components/EcranCompte.vue'
import EcranConnexion from '../../src/components/EcranConnexion.vue'
import EcranInscription from '../../src/components/EcranInscription.vue'
import NoteErreur from '../../src/components/NoteErreur.vue'
import { compte, oublierCompte } from '../../src/state/compte.js'
import { route } from '../../src/state/route.js'

const rep = (statut, corps) => ({ ok: statut < 300, status: statut, json: async () => corps, blob: async () => new Blob(['{}']) })
const erreurServeur = (statut, code, field) => rep(statut, { ok: false, error: { code, message: `Message ${code}`, field } })

beforeEach(() => {
  location.hash = ''
  localStorage.clear()
  window.dwmTheme = { get: () => 'auto', set: vi.fn() }
  oublierCompte()
  compte.statut = 'anonyme'
  compte.avis = ''
  compte.supprime = false
})
afterEach(() => utiliserFetchApi(null))

const decrit = (el) => (el.attributes('aria-describedby') || '').split(' ')

describe('NoteErreur', () => {
  it('porte l’id demandé', () => {
    const w = mount(NoteErreur, { props: { id: 'x-erreur', texte: 'Oups' } })
    expect(w.find('[role="alert"]').attributes('id')).toBe('x-erreur')
  })
})

describe('règle des 10 caractères : annonce au seuil seulement', () => {
  it('inscription : le texte visible n’est plus une région vivante, une région masquée change au seuil', async () => {
    const w = mount(EcranInscription)
    const regle = w.find('#ins-mdp-regle')
    expect(regle.attributes('role')).toBeUndefined()
    const vive = w.find('p.vh[role="status"]')
    expect(vive.text()).toBe('')
    await w.find('#ins-mdp').setValue('abc')
    await w.find('#ins-mdp').setValue('abcdefghi')
    expect(vive.text()).toBe('') // rien n'est annoncé pendant la frappe
    expect(regle.text()).toContain('9 caractères sur 10 minimum')
    await w.find('#ins-mdp').setValue('abcdefghij')
    expect(vive.text()).toContain('10 caractères')
    expect(regle.text()).toContain('✔')
    const apresSeuil = vive.text()
    await w.find('#ins-mdp').setValue('abcdefghijk')
    expect(vive.text()).toBe(apresSeuil) // inchangé au-delà du seuil
    await w.find('#ins-mdp').setValue('abc')
    expect(vive.text()).toContain('moins de 10')
  })

  it('mon compte : même comportement sur le nouveau mot de passe', async () => {
    compte.statut = 'connecte'
    compte.utilisateur = { username: 'milfister', theme: 'auto', created_at: '2026-11-03T10:00:00Z' }
    route.value = 'compte-mot-de-passe'
    const w = mount(EcranCompte)
    expect(w.find('#mdp-regle').attributes('role')).toBeUndefined()
    const vive = w.find('p.vh[role="status"]')
    await w.find('#mdp-nouveau').setValue('abcdefgh')
    expect(vive.text()).toBe('')
    await w.find('#mdp-nouveau').setValue('abcdefghij')
    expect(vive.text()).toContain('10 caractères')
  })
})

describe('erreurs reliées aux champs', () => {
  async function inscrireAvecErreur(field) {
    utiliserFetchApi(vi.fn().mockResolvedValue(erreurServeur(422, 'e', field)))
    const w = mount(EcranInscription)
    await w.find('#ins-id').setValue('milfister')
    await w.find('#ins-mdp').setValue('abcdefghij')
    await w.find('#ins-mdp2').setValue('abcdefghij')
    await w.find('form').trigger('submit')
    await flushPromises()
    return w
  }

  it('inscription : accept_terms marque la case et la relie au message', async () => {
    const w = await inscrireAvecErreur('accept_terms')
    const note = w.find('[role="alert"]')
    expect(note.attributes('id')).toBe('ins-erreur')
    const c = w.find('input[name="accept_terms"]')
    expect(c.attributes('aria-invalid')).toBe('true')
    expect(decrit(c)).toContain('ins-erreur')
    expect(w.find('#ins-id').attributes('aria-invalid')).toBeUndefined()
  })

  it('inscription : username et password pointent vers le message, en gardant l’aide', async () => {
    let w = await inscrireAvecErreur('username')
    expect(decrit(w.find('#ins-id'))).toEqual(['ins-id-aide', 'ins-erreur'])
    w = await inscrireAvecErreur('password')
    expect(w.find('#ins-mdp').attributes('aria-invalid')).toBe('true')
    expect(decrit(w.find('#ins-mdp'))).toEqual(['ins-mdp-regle', 'ins-erreur'])
    expect(w.find('input[name="accept_terms"]').attributes('aria-describedby')).toBeUndefined()
  })

  it('inscription : sans erreur, pas d’aria-invalid et seule l’aide est référencée', () => {
    const w = mount(EcranInscription)
    expect(w.find('[aria-invalid]').exists()).toBe(false)
    expect(decrit(w.find('#ins-id'))).toEqual(['ins-id-aide'])
  })

  it('connexion : l’erreur est reliée au champ du mot de passe', async () => {
    utiliserFetchApi(vi.fn().mockResolvedValue(rep(401, { ok: false, error: { code: 'invalid_credentials', message: 'x', remaining_attempts: 2 } })))
    const w = mount(EcranConnexion)
    expect(w.find('#con-mdp').attributes('aria-describedby')).toBeUndefined()
    await w.find('#con-id').setValue('milfister')
    await w.find('#con-mdp').setValue('faux')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[role="alert"]').attributes('id')).toBe('con-erreur')
    expect(w.find('#con-mdp').attributes('aria-invalid')).toBe('true')
    expect(w.find('#con-mdp').attributes('aria-describedby')).toBe('con-erreur')
  })

  it('connexion : error.field = username marque l’identifiant', async () => {
    utiliserFetchApi(vi.fn().mockResolvedValue(erreurServeur(422, 'invalid_username', 'username')))
    const w = mount(EcranConnexion)
    await w.find('#con-id').setValue('x')
    await w.find('#con-mdp').setValue('faux')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('#con-id').attributes('aria-invalid')).toBe('true')
    expect(w.find('#con-id').attributes('aria-describedby')).toBe('con-erreur')
    expect(w.find('#con-mdp').attributes('aria-invalid')).toBeUndefined()
  })

  async function changerAvecErreur(field) {
    compte.statut = 'connecte'
    compte.utilisateur = { username: 'milfister', theme: 'auto', created_at: '2026-11-03T10:00:00Z' }
    utiliserFetchApi(vi.fn().mockResolvedValue(erreurServeur(403, 'wrong_password', field)))
    route.value = 'compte-mot-de-passe'
    const w = mount(EcranCompte)
    await w.find('#mdp-actuel').setValue('ancien-mdp-2026')
    await w.find('#mdp-nouveau').setValue('forge-et-braise-2026')
    await w.find('#mdp-conf').setValue('forge-et-braise-2026')
    await w.find('form').trigger('submit')
    await flushPromises()
    return w
  }

  it('mon compte : current_password marque le mot de passe actuel', async () => {
    const w = await changerAvecErreur('current_password')
    expect(w.find('[role="alert"]').attributes('id')).toBe('mdp-erreur')
    expect(w.find('#mdp-actuel').attributes('aria-invalid')).toBe('true')
    expect(decrit(w.find('#mdp-actuel'))).toEqual(['mdp-erreur'])
    expect(w.find('#mdp-nouveau').attributes('aria-invalid')).toBeUndefined()
  })

  it('mon compte : new_password marque le nouveau mot de passe, en gardant la règle', async () => {
    const w = await changerAvecErreur('new_password')
    expect(decrit(w.find('#mdp-nouveau'))).toEqual(['mdp-regle', 'mdp-erreur'])
    expect(w.find('#mdp-nouveau').attributes('aria-invalid')).toBe('true')
  })

  it('mon compte : contrôles locaux (trop court, non identiques) marquent le bon champ', async () => {
    compte.statut = 'connecte'
    compte.utilisateur = { username: 'milfister', theme: 'auto', created_at: '2026-11-03T10:00:00Z' }
    route.value = 'compte-mot-de-passe'
    const w = mount(EcranCompte)
    await w.find('#mdp-nouveau').setValue('court')
    await w.find('form').trigger('submit')
    expect(w.find('#mdp-nouveau').attributes('aria-invalid')).toBe('true')
    await w.find('#mdp-nouveau').setValue('forge-et-braise-2026')
    await w.find('#mdp-conf').setValue('autre')
    await w.find('form').trigger('submit')
    expect(w.find('#mdp-nouveau').attributes('aria-invalid')).toBeUndefined()
    expect(w.find('#mdp-conf').attributes('aria-invalid')).toBe('true')
    expect(decrit(w.find('#mdp-conf'))).toEqual(['mdp-erreur'])
  })

  it('suppression : current_password marque le champ, confirm marque la case', async () => {
    compte.statut = 'connecte'
    compte.utilisateur = { username: 'milfister', theme: 'auto', created_at: '2026-11-03T10:00:00Z' }
    route.value = 'compte-suppression'
    for (const [field, cible] of [['current_password', '#sup-mdp'], ['confirm', 'input[type="checkbox"]']]) {
      utiliserFetchApi(vi.fn().mockResolvedValue(erreurServeur(403, 'e', field)))
      const w = mount(EcranCompte)
      await w.find('#sup-mdp').setValue('abcdefghij')
      await w.find('input[type="checkbox"]').setValue(true)
      await w.find('form').trigger('submit')
      await flushPromises()
      expect(w.find('[role="alert"]').attributes('id')).toBe('sup-erreur')
      expect(w.find(cible).attributes('aria-invalid')).toBe('true')
      expect(decrit(w.find(cible))).toContain('sup-erreur')
    }
  })
})
