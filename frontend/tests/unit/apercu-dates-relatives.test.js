import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ApercuMessage from '../../src/components/ApercuMessage.vue'

// Instant fixe : les dates relatives de l'aperçu ne dépendent plus de l'heure réelle.
const MAINTENANT = new Date('2031-03-05T10:00:00Z')
const DANS_7_JOURS = Math.floor(MAINTENANT.getTime() / 1000) + 7 * 86400
const BALISE = `<t:${DANS_7_JOURS}:R>`

describe("Aperçu : dates relatives figées par `maintenant`", () => {
  it('affiche « dans 7 jours » pour une date du texte', () => {
    const w = mount(ApercuMessage, { props: { texte: `Rendez-vous ${BALISE}`, maintenant: MAINTENANT } })
    expect(w.text()).toContain('dans 7 jours')
  })

  it("affiche « dans 7 jours » dans la description d'un embed", () => {
    const w = mount(ApercuMessage, { props: { texte: '', embeds: [{ description: `Fin ${BALISE}` }], maintenant: MAINTENANT } })
    expect(w.text()).toContain('dans 7 jours')
  })

  it("affiche « dans 7 jours » dans la valeur d'un champ d'embed", () => {
    const w = mount(ApercuMessage, {
      props: { texte: '', embeds: [{ fields: [{ name: 'Quand', value: BALISE }] }], maintenant: MAINTENANT },
    })
    expect(w.text()).toContain('dans 7 jours')
  })
})
