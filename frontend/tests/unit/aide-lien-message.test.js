// Aide illustrée « copier le lien ou l'identifiant d'un message » (lot 6, v0.6) : rendu, textes alternatifs, thèmes, ressources.
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AideLienMessage from '../../src/components/AideLienMessage.vue'

const ici = dirname(fileURLToPath(import.meta.url))
const lire = (rel) => readFileSync(resolve(ici, rel), 'utf8')
const css = lire('../../src/styles/suivis.css')
const source = lire('../../src/components/AideLienMessage.vue')

describe('AideLienMessage : illustrations', () => {
  const w = mount(AideLienMessage)
  const images = w.findAll('svg[role="img"]')

  it('porte au moins trois schémas, chacun avec un texte alternatif en français', () => {
    expect(images.length).toBeGreaterThanOrEqual(3)
    for (const svg of images) {
      const alt = svg.attributes('aria-label')
      expect(alt, 'texte alternatif').toBeTruthy()
      expect(alt.length).toBeGreaterThan(40)
      expect(alt).toMatch(/Schéma/)
    }
    const tous = images.map((s) => s.attributes('aria-label')).join(' | ')
    expect(tous).toMatch(/téléphone/)
    expect(tous).toMatch(/ordinateur/)
    expect(tous).toMatch(/Mode développeur/)
    expect(tous).toMatch(/Copier le lien du message/)
    expect(tous).toMatch(/Copier l’identifiant du message/)
  })

  it('ne charge aucune ressource et ne pose aucun attribut style (CSP)', () => {
    const html = w.html()
    expect(html).not.toMatch(/https?:\/\//)
    expect(html).not.toMatch(/<(img|image|use|script|link)\b/)
    expect(html).not.toMatch(/\sstyle=/)
    expect(html).not.toMatch(/(?:href|src|xlink:href)=/)
    expect(source).not.toMatch(/(?:fill|stroke)="#/)
  })
})

describe('AideLienMessage : textes de l’aide', () => {
  const texte = mount(AideLienMessage).text()

  it('donne les étapes du téléphone et de l’ordinateur', () => {
    expect(texte).toContain('Comment copier le lien ou l’identifiant d’un message ?')
    expect(texte).toMatch(/appui long/i)
    expect(texte).toMatch(/clic droit/i)
    expect(texte).toContain('« ⋯ »')
    expect(texte).toContain('« Copier le lien du message »')
    expect(texte).toContain('« Copier l’identifiant du message »')
  })

  it('explique le mode développeur', () => {
    expect(texte).toContain('Mode développeur')
    expect(texte).toMatch(/Avancé/)
  })

  it('explique le fil et le post de forum', () => {
    expect(texte).toMatch(/fil ou un post de forum/)
    expect(texte).toContain('Identifiant du fil')
    expect(texte).toMatch(/post de forum est un fil/)
  })

  it('rappelle que seul un message envoyé par ce webhook peut être suivi', () => {
    expect(texte).toContain('Seul un message envoyé par ce webhook peut être suivi')
  })
})

describe('AideLienMessage : repli et accessibilité', () => {
  it('est ouverte par défaut et repliable, par un vrai <summary>', () => {
    const w = mount(AideLienMessage)
    expect(w.find('details').attributes('open')).toBeDefined()
    expect(w.find('details > summary').exists()).toBe(true)
    expect(mount(AideLienMessage, { props: { ouverte: false } }).find('details').attributes('open')).toBeUndefined()
  })

  it('a des titres reliés à leurs blocs', () => {
    const w = mount(AideLienMessage)
    for (const bloc of w.findAll('section.aide-bloc')) {
      const id = bloc.attributes('aria-labelledby')
      expect(w.find('#' + id).exists()).toBe(true)
    }
  })
})

describe('suivis.css : charte', () => {
  it('n’emploie que des variables de la charte (aucune couleur en dur)', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
    expect(css).not.toMatch(/\brgba?\(|\bhsla?\(/)
    expect(css).not.toMatch(/url\(|@import|https?:\/\//)
  })

  it('définit toutes les classes de couleur des schémas', () => {
    const classes = new Set([...source.matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)).filter((c) => c.startsWith('svg-')))
    expect(classes.size).toBeGreaterThan(5)
    for (const c of classes) expect(css, c).toContain('.' + c)
  })

  it('donne au résumé (ouverture et fermeture) une zone tactile d’au moins 44 px', () => {
    const m = css.match(/details\.aide-lien > summary\s*\{[^}]*min-height:\s*(\d+)px/)
    expect(m).not.toBeNull()
    expect(Number(m[1])).toBeGreaterThanOrEqual(44)
  })

  it('est importé par la feuille principale', () => {
    expect(lire('../../src/styles/main.css')).toContain("@import './suivis.css'")
  })
})
