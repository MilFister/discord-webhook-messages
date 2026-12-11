import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Compteurs from '../../src/components/Compteurs.vue'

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
})
