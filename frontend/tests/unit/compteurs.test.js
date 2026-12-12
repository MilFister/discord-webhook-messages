import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Compteurs from '../../src/components/Compteurs.vue'
import { compteurs } from '../../src/state/compteurs.js'
import { fichiers } from '../../src/state/fichiers.js'

const sous = [{ id: 'texte', libelle: 'Texte', valeur: 502, max: 2000 }]
const trop = [...sous, { id: 'embeds', libelle: 'Embeds', valeur: 6001, max: 6000 }]

describe('compteurs de limites', () => {
  for (const variante of ['box', 'bar']) {
    it(`variante ${variante} : groupe nommé « Limites de Discord » sans dépassement`, () => {
      const c = mount(Compteurs, { props: { limites: sous, variante } })
      expect(c.element.getAttribute('role')).toBe('group')
      expect(c.element.getAttribute('aria-label')).toBe('Limites de Discord')
    })
    it(`variante ${variante} : « , limite dépassée » ajouté si une ligne dépasse`, () => {
      const c = mount(Compteurs, { props: { limites: trop, variante } })
      expect(c.element.getAttribute('role')).toBe('group')
      expect(c.element.getAttribute('aria-label')).toBe('Limites de Discord, limite dépassée')
    })
  }

  describe('compteurs de fichiers', () => {
    const lignes = (variante) =>
      mount(Compteurs, { props: { limites: compteurs.value, variante } }).findAll('.lim').map((l) => l.text())
    const a = (t, mot) => t.some((x) => x.startsWith(mot))
    afterEach(() => { fichiers.liste.splice(0) })

    it('barre : sans fichier, ni « Fichiers » ni « Taille des fichiers »', () => {
      const t = lignes('bar')
      expect(a(t, 'Fichiers')).toBe(false)
      expect(a(t, 'Taille des fichiers')).toBe(false)
      expect(t).toHaveLength(4)
    })
    it('barre : avec un fichier, les deux lignes apparaissent', () => {
      fichiers.liste.push({ id: 'f1', nom: 'a.txt', taille: 10, type: 'text/plain' })
      const t = lignes('bar')
      expect(a(t, 'Fichiers')).toBe(true)
      expect(a(t, 'Taille des fichiers')).toBe(true)
    })
    it('jauges « box » : toujours les 6 compteurs', () => {
      const t = lignes('box')
      expect(t).toHaveLength(6)
      expect(a(t, 'Fichiers')).toBe(true)
    })
    it('barre : une limite dépassée reste visible', () => {
      const l = [{ id: 'fichiers', libelle: 'Fichiers', valeur: 11, max: 10, cacherSiVide: true }]
      expect(mount(Compteurs, { props: { limites: l, variante: 'bar' } }).text()).toContain('Fichiers')
    })
  })
})
