import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ApercuDiscord from '../../src/components/ApercuDiscord.vue'
import { CLE_APERCU, choisirThemeApercu, themeApercu } from '../../src/state/apercu.js'

beforeEach(() => {
  localStorage.clear()
  choisirThemeApercu('site')
  localStorage.clear()
})

describe('aperçu Discord', () => {
  it('un texte malveillant n’ajoute aucun élément HTML', () => {
    const mal = '<script>alert(1)</script><img src=x onerror=alert(1)> <b>x</b> [a](javascript:alert(1)) [b](data:text/html,x)'
    const w = mount(ApercuDiscord, { props: { texte: mal } })
    const tx = w.find('.tx')
    expect(tx.findAll('script, img, b, iframe')).toHaveLength(0)
    expect(tx.findAll('a')).toHaveLength(0)
    expect(tx.text()).toContain('<script>alert(1)</script>')
    expect(tx.html()).not.toContain('<script')
  })

  it('met en forme et ouvre les liens http(s) dans un nouvel onglet sûr', () => {
    const w = mount(ApercuDiscord, { props: { texte: '**gras** [lien](https://a.fr)' } })
    expect(w.find('.tx b').text()).toBe('gras')
    const a = w.find('.tx a')
    expect(a.attributes()).toMatchObject({ href: 'https://a.fr', target: '_blank', rel: 'noopener noreferrer nofollow' })
  })

  it('se met à jour à chaque frappe et garde la mention indicative', async () => {
    const w = mount(ApercuDiscord, { props: { texte: 'a' } })
    await w.setProps({ texte: '# titre' })
    expect(w.find('.tx .h1').text()).toBe('titre')
    await w.setProps({ texte: '# a\n## b\n### c' })
    expect(w.findAll('.h1, .h2, .h3')).toHaveLength(3)
    expect(w.element.querySelectorAll('.dc h1, .dc h2, .dc h3, h1, h2, h3')).toHaveLength(0)
    expect(w.text()).toContain('Aperçu indicatif : le rendu réel sur Discord peut légèrement varier')
  })

  it('nom et avatar par défaut : Webhook et initiale', () => {
    const w = mount(ApercuDiscord, { props: { texte: '' } })
    expect(w.find('.who b').text()).toBe('Webhook')
    expect(w.find('.av').text()).toBe('W')
    expect(w.find('.bdg').text()).toBe('APP')
    expect(w.text()).toContain('Aujourd’hui à')
  })

  it('spoiler masqué, révélé au clavier', async () => {
    const w = mount(ApercuDiscord, { props: { texte: '||secret||' } })
    const s = w.find('.spo')
    expect(s.attributes('role')).toBe('button')
    expect(s.attributes('aria-pressed')).toBe('false')
    await s.trigger('keydown', { key: 'Enter' })
    expect(w.find('.spo').attributes('aria-pressed')).toBe('true')
  })

  it('thème de l’aperçu : change l’attribut du .dc seulement et se mémorise', async () => {
    const w = mount(ApercuDiscord, { props: { texte: 'x' } })
    expect(w.find('.dc').attributes('data-d-theme')).toBeUndefined()
    await w.findAll('.seg input')[2].setValue(true)
    expect(w.find('.dc').attributes('data-d-theme')).toBe('dark')
    expect(localStorage.getItem(CLE_APERCU)).toBe('dark')
    expect(themeApercu.value).toBe('dark')
    expect(document.documentElement.getAttribute('data-theme')).not.toBe('dark')
  })

  it('un auteur réduit à son icône n’est pas affiché et ne rend pas l’embed affichable', () => {
    const icone = 'https://exemple.fr/a.png'
    const seul = mount(ApercuDiscord, { props: { texte: '', embeds: [{ author: { icon_url: icone } }] } })
    expect(seul.findAll('.em')).toHaveLength(0)
    const avecTitre = mount(ApercuDiscord, { props: { texte: '', embeds: [{ title: 'T', author: { icon_url: icone } }] } })
    expect(avecTitre.findAll('.em')).toHaveLength(1)
    expect(avecTitre.find('.ea').exists()).toBe(false)
    const avecNom = mount(ApercuDiscord, { props: { texte: '', embeds: [{ author: { name: 'Moi', icon_url: icone } }] } })
    expect(avecNom.find('.ea').exists()).toBe(true)
    expect(avecNom.find('.ea img.ic').exists()).toBe(true)
  })

  it('un embed qui n’a qu’une date n’est pas affiché ; avec un autre contenu, la date apparaît dans le pied', () => {
    const date = '2026-12-18T19:00:00.000Z'
    const seul = mount(ApercuDiscord, { props: { texte: '', embeds: [{ timestamp: date }] } })
    expect(seul.findAll('.em')).toHaveLength(0)
    const avecTitre = mount(ApercuDiscord, { props: { texte: '', embeds: [{ title: 'T', timestamp: date }] } })
    expect(avecTitre.findAll('.em')).toHaveLength(1)
    expect(avecTitre.find('.ft').exists()).toBe(true)
  })
})
