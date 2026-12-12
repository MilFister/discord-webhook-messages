import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { utiliserFetchApi } from '../../src/api/client.js'
import BarreHaute from '../../src/components/BarreHaute.vue'
import EcranCompte from '../../src/components/EcranCompte.vue'
import EcranConnexion from '../../src/components/EcranConnexion.vue'
import EcranInscription from '../../src/components/EcranInscription.vue'
import { compte, oublierCompte } from '../../src/state/compte.js'
import { route } from '../../src/state/route.js'

function rep(statut, corps) {
  return { ok: statut < 300, status: statut, json: async () => corps, blob: async () => new Blob(['{}']) }
}
const moi = {
  ok: true,
  data: {
    accounts_available: true,
    authenticated: true,
    user: { username: 'milfister', theme: 'auto', created_at: '2026-11-03T10:00:00Z' },
    csrf_token: 'tok',
  },
}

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

describe('inscription', () => {
  it('affiche l’avertissement « aucune récupération possible » et la règle des 10 caractères', async () => {
    const w = mount(EcranInscription)
    expect(w.find('.warn').text()).toContain('Aucune récupération possible')
    expect(w.find('.warn').text()).toContain('Mot de passe oublié = compte perdu')
    await w.find('#ins-mdp').setValue('abcdefghi')
    expect(w.find('#ins-mdp-regle').text()).toContain('9 caractères sur 10 minimum')
    await w.find('#ins-mdp').setValue('abcdefghij')
    expect(w.find('#ins-mdp-regle').text()).toContain('✔ 10 caractères : c’est bon (10 minimum).')
  })

  it('champs : étiquettes et autocomplete adaptés, formulaire en POST', () => {
    const w = mount(EcranInscription)
    expect(w.find('form').attributes('method')).toBe('post')
    expect(w.find('#ins-id').attributes('autocomplete')).toBe('username')
    expect(w.find('#ins-mdp').attributes('autocomplete')).toBe('new-password')
    expect(w.find('#ins-mdp2').attributes('autocomplete')).toBe('new-password')
    for (const id of ['ins-id', 'ins-mdp', 'ins-mdp2']) expect(w.find(`label[for="${id}"]`).exists()).toBe(true)
  })

  it('le champ piège est invisible, hors clavier et hors lecteurs d’écran, sans style en ligne', () => {
    const w = mount(EcranInscription)
    const piege = w.find('input[name="adresse_web"]')
    expect(piege.attributes('tabindex')).toBe('-1')
    expect(piege.attributes('autocomplete')).toBe('off')
    const bloc = w.find('.piege')
    expect(bloc.attributes('aria-hidden')).toBe('true')
    expect(bloc.attributes('style')).toBeUndefined()
    expect(bloc.attributes('hidden')).toBeUndefined()
    expect(w.html()).not.toMatch(/style=/)
  })

  it('refuse un mot de passe trop court ou deux mots de passe différents, sans appeler le serveur', async () => {
    const f = vi.fn()
    utiliserFetchApi(f)
    const w = mount(EcranInscription)
    await w.find('#ins-id').setValue('milfister')
    await w.find('#ins-mdp').setValue('court')
    await w.find('form').trigger('submit')
    expect(w.find('[role="alert"]').text()).toContain('au moins 10 caractères')
    await w.find('#ins-mdp').setValue('abcdefghij')
    await w.find('#ins-mdp2').setValue('abcdefghiX')
    await w.find('form').trigger('submit')
    expect(w.find('[role="alert"]').text()).toContain('ne sont pas identiques')
    expect(f).not.toHaveBeenCalled()
  })

  it('envoie le champ piège dans honeypot et affiche le message du serveur', async () => {
    const f = vi.fn().mockResolvedValue(
      rep(409, { ok: false, error: { code: 'username_taken', message: 'Cet identifiant est déjà pris. Choisissez-en un autre.', field: 'username' } }),
    )
    utiliserFetchApi(f)
    const w = mount(EcranInscription)
    await w.find('#ins-id').setValue('milfister')
    await w.find('#ins-mdp').setValue('abcdefghij')
    await w.find('#ins-mdp2').setValue('abcdefghij')
    await w.find('input[name="adresse_web"]').setValue('http://spam')
    await w.find('input[name="accept_terms"]').setValue(true)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(JSON.parse(f.mock.calls[0][1].body).honeypot).toBe('http://spam')
    expect(w.find('[role="alert"]').text()).toContain('déjà pris')
    expect(w.find('#ins-id').attributes('aria-invalid')).toBe('true')
  })

  it('réussite : on arrive sur « Ma bibliothèque » et le mot de passe est vidé', async () => {
    utiliserFetchApi(vi.fn().mockResolvedValue(rep(201, moi)))
    const w = mount(EcranInscription)
    await w.find('#ins-id').setValue('milfister')
    await w.find('#ins-mdp').setValue('abcdefghij')
    await w.find('#ins-mdp2').setValue('abcdefghij')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(location.hash).toBe('#/bibliotheque')
    expect(w.find('#ins-mdp').element.value).toBe('')
  })
})

describe('connexion', () => {
  it('autocomplete username / current-password, bouton Afficher', async () => {
    const w = mount(EcranConnexion)
    expect(w.find('#con-id').attributes('autocomplete')).toBe('username')
    expect(w.find('#con-mdp').attributes('autocomplete')).toBe('current-password')
    expect(w.find('#con-mdp').attributes('type')).toBe('password')
    await w.find('.pw .btn').trigger('click')
    expect(w.find('#con-mdp').attributes('type')).toBe('text')
  })

  it('mauvais mot de passe : message annoncé avec les essais restants', async () => {
    utiliserFetchApi(
      vi.fn().mockResolvedValue(rep(401, { ok: false, error: { code: 'invalid_credentials', message: 'x', remaining_attempts: 2 } })),
    )
    const w = mount(EcranConnexion)
    await w.find('#con-id').setValue('milfister')
    await w.find('#con-mdp').setValue('faux')
    await w.find('form').trigger('submit')
    await flushPromises()
    const alerte = w.find('[role="alert"]')
    expect(alerte.text()).toContain('Identifiant ou mot de passe incorrect.')
    expect(alerte.text()).toContain('Il vous reste 2 essais.')
    expect(w.find('#con-mdp').attributes('aria-invalid')).toBe('true')
  })

  it('après 5 échecs : blocage expliqué avec le délai et l’heure, bouton inactif', async () => {
    const retour = new Date(Date.now() + 15 * 60000).toISOString()
    const f = vi.fn().mockResolvedValue(rep(429, { ok: false, error: { code: 'too_many_attempts', message: 'x', retry_at: retour } }))
    utiliserFetchApi(f)
    const w = mount(EcranConnexion)
    await w.find('#con-id').setValue('milfister')
    await w.find('#con-mdp').setValue('faux')
    await w.find('form').trigger('submit')
    await flushPromises()
    const t = w.find('[role="alert"]').text()
    expect(t).toContain('Connexion bloquée pendant 15 minutes.')
    expect(t).toContain('Après 5 mots de passe incorrects')
    expect(t).toMatch(/Réessayez à \d{2}:\d{2}\./)
    expect(w.find('button[type="submit"]').attributes('aria-disabled')).toBe('true')
    // Pas de nouvel appel tant que c'est bloqué.
    await w.find('#con-mdp').setValue('encore')
    await w.find('form').trigger('submit')
    expect(f).toHaveBeenCalledTimes(1)
  })

  it('panne réseau : message générique, jamais de plantage', async () => {
    utiliserFetchApi(vi.fn().mockRejectedValue(new Error('off')))
    const w = mount(EcranConnexion)
    await w.find('#con-id').setValue('a')
    await w.find('#con-mdp').setValue('b')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('Le site ne répond pas')
  })
})

describe('mon compte', () => {
  beforeEach(() => {
    compte.statut = 'connecte'
    compte.utilisateur = { username: 'milfister', theme: 'auto', created_at: '2026-11-03T10:00:00Z' }
  })

  it('identité, thème et liens de la maquette', () => {
    route.value = 'compte'
    const w = mount(EcranCompte)
    expect(w.text()).toContain('milfister')
    expect(w.text()).toContain('Connecté · compte créé le')
    for (const t of ['Changer mon mot de passe', 'Exporter mes données', 'Se déconnecter', 'Supprimer mon compte']) expect(w.text()).toContain(t)
    expect(w.findAll('input[name="theme-compte"]')).toHaveLength(3)
  })

  it('le choix de thème du compte est enregistré', async () => {
    const f = vi.fn().mockResolvedValue(rep(200, { ok: true, data: { theme: 'dark' } }))
    utiliserFetchApi(f)
    route.value = 'compte'
    const w = mount(EcranCompte)
    await w.findAll('input[name="theme-compte"]')[2].setValue(true)
    await flushPromises()
    expect(window.dwmTheme.set).toHaveBeenCalledWith('dark')
    expect(f.mock.calls[0][0]).toBe('api/index.php?route=compte-theme')
  })

  it('si l’enregistrement du thème échoue, le bouton suit le thème appliqué et la note reste', async () => {
    let applique = 'auto'
    window.dwmTheme = { get: () => applique, set: vi.fn((t) => (applique = t)) }
    utiliserFetchApi(vi.fn().mockResolvedValue(rep(500, { ok: false, error: { message: 'Erreur' } })))
    route.value = 'compte'
    const w = mount(EcranCompte)
    const radios = () => w.findAll('input[name="theme-compte"]')
    await radios()[2].setValue(true)
    await flushPromises()
    expect(window.dwmTheme.set).toHaveBeenCalledWith('dark')
    expect(compte.utilisateur.theme).toBe('auto')
    expect(radios()[2].element.checked).toBe(true)
    expect(radios()[0].element.checked).toBe(false)
    expect(w.text()).toContain('Thème non enregistré dans le compte')
    // Un changement venu d'ailleurs (barre du haut) est suivi aussi.
    applique = 'light'
    window.dispatchEvent(new CustomEvent('dwm-theme'))
    await flushPromises()
    expect(radios()[1].element.checked).toBe(true)
    w.unmount()
  })

  it('changement de mot de passe : autocomplete, avertissement, confirmation côté client', async () => {
    route.value = 'compte-mot-de-passe'
    const w = mount(EcranCompte)
    expect(w.find('#mdp-actuel').attributes('autocomplete')).toBe('current-password')
    expect(w.find('#mdp-nouveau').attributes('autocomplete')).toBe('new-password')
    expect(w.text()).toContain('aucune récupération possible')
    await w.find('#mdp-nouveau').setValue('forge-et-braise-2026')
    await w.find('#mdp-conf').setValue('autre-chose-2026')
    await w.find('form').trigger('submit')
    expect(w.find('[role="alert"]').text()).toContain('Les deux mots de passe ne sont pas identiques.')
  })

  it('export : avertit sur les liens en entier et télécharge', async () => {
    const f = vi.fn().mockResolvedValue(rep(200, { format: 'x' }))
    utiliserFetchApi(f)
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    route.value = 'compte-export'
    const w = mount(EcranCompte)
    expect(w.text()).toContain('liens de webhook en entier')
    await w.find('button.pri').trigger('click')
    await flushPromises()
    expect(f.mock.calls[0][0]).toBe('api/index.php?route=compte-export')
    expect(clic).toHaveBeenCalled()
    expect(w.find('[role="status"]').text()).toContain('téléchargé')
    clic.mockRestore()
  })

  it('suppression : prévient pour Discord, redemande le mot de passe, bouton inactif sans mot de passe ni case', async () => {
    const f = vi.fn().mockResolvedValue(rep(200, { ok: true, data: { deleted: true } }))
    utiliserFetchApi(f)
    route.value = 'compte-suppression'
    const w = mount(EcranCompte)
    expect(w.text()).toContain('restent en place')
    expect(w.find('#sup-mdp').attributes('autocomplete')).toBe('current-password')
    const bouton = w.find('button.dng')
    expect(bouton.attributes('aria-disabled')).toBe('true')
    await w.find('form').trigger('submit')
    expect(f).not.toHaveBeenCalled()
    await w.find('#sup-mdp').setValue('abcdefghij')
    await w.find('input[type="checkbox"]').setValue(true)
    expect(bouton.attributes('aria-disabled')).toBeUndefined()
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({ password: 'abcdefghij', confirm: true })
    expect(w.text()).toContain('Compte supprimé.')
    expect(w.text()).toContain('Les messages publiés sur Discord sont restés en place.')
  })
})

describe('barre haute', () => {
  it('anonyme : « Se connecter » ; connecté : pastille ; indisponible ou inconnu : rien', async () => {
    window.dwmTheme = { get: () => 'auto', set: vi.fn() }
    compte.statut = 'inconnu'
    const w = mount(BarreHaute)
    expect(w.find('.compte-lien').exists()).toBe(false)
    compte.statut = 'anonyme'
    await w.vm.$nextTick()
    expect(w.find('a.compte-lien').attributes('href')).toBe('#/connexion')
    compte.statut = 'connecte'
    compte.utilisateur = { username: 'milfister', theme: 'auto', created_at: '' }
    await w.vm.$nextTick()
    expect(w.find('a.compte-pastille').text()).toContain('M')
    expect(w.find('a.compte-pastille .vh').text()).toContain('milfister')
    expect(w.find('a.compte-pastille .vh').text()).toBe('Ma bibliothèque (milfister)')
    compte.statut = 'indisponible'
    await w.vm.$nextTick()
    expect(w.find('.compte-lien, .compte-pastille').exists()).toBe(false)
  })

  it('sans compte, le sélecteur de thème reste local (aucun appel réseau)', async () => {
    const f = vi.fn()
    utiliserFetchApi(f)
    compte.statut = 'anonyme'
    const w = mount(BarreHaute)
    await w.findAll('input[name="theme"]')[2].setValue(true)
    expect(window.dwmTheme.set).toHaveBeenCalledWith('dark')
    expect(f).not.toHaveBeenCalled()
  })
})
