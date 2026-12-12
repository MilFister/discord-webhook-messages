import { beforeEach, describe, expect, it } from 'vitest'
import { ECRANS_CONNECTES, HASHS, aller, nomDepuisHash, remplacer, route } from '../../src/state/route.js'

beforeEach(() => {
  location.hash = ''
  route.value = 'editeur'
})

describe('routes hash', () => {
  it('#/editeur et #/envoi marchent toujours', () => {
    expect(nomDepuisHash('#/editeur')).toBe('editeur')
    expect(nomDepuisHash('#/envoi')).toBe('envoi')
  })

  it('les écrans de compte sont reconnus', () => {
    expect(nomDepuisHash('#/connexion')).toBe('connexion')
    expect(nomDepuisHash('#/inscription')).toBe('inscription')
    expect(nomDepuisHash('#/compte')).toBe('compte')
    expect(nomDepuisHash('#/compte/mot-de-passe')).toBe('compte-mot-de-passe')
    expect(nomDepuisHash('#/compte/export')).toBe('compte-export')
    expect(nomDepuisHash('#/compte/suppression')).toBe('compte-suppression')
  })

  it('une adresse inconnue, les ancres d’évitement et le vide mènent à l’éditeur', () => {
    for (const h of ['', '#editeur', '#apercu', '#/nimporte', '#/compte/autre']) expect(nomDepuisHash(h)).toBe('editeur')
  })

  it('aller() écrit le hash et change la route ; remplacer() ne crée pas d’entrée', () => {
    aller('connexion')
    expect(location.hash).toBe('#/connexion')
    expect(route.value).toBe('connexion')
    const avant = history.length
    remplacer('compte')
    expect(location.hash).toBe('#/compte')
    expect(route.value).toBe('compte')
    expect(history.length).toBe(avant)
  })

  it('un nom inconnu retombe sur l’éditeur ; le hash ne contient ni lien ni identifiant', () => {
    aller('nimporte')
    expect(location.hash).toBe('#/editeur')
    for (const h of Object.values(HASHS)) expect(h).toMatch(/^#\/[a-z/-]+$/)
  })

  it('seuls les écrans « Mon compte », « Ma bibliothèque » et les messages suivis exigent une session', () => {
    expect(ECRANS_CONNECTES).toEqual(['compte', 'compte-mot-de-passe', 'compte-export', 'compte-suppression', 'bibliotheque', 'bibliotheque-webhooks', 'bibliotheque-suivis', 'suivi-modification'])
  })
})
