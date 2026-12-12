// Aucun flash de thème (cahier des charges, critère 8) : le thème est posé sur <html> AVANT le premier affichage.
//   - theme-init.js est un script classique, bloquant, dans le <head>, avant le CSS et le module de l'application ;
//   - il pose data-theme de façon synchrone, quel que soit le cas (choix mémorisé, thème du système, stockage refusé) ;
//   - sans JavaScript, variables.css laisse le système décider ;
//   - aucune transition de couleur ne fait « glisser » le thème au chargement ;
//   - la copie compilée (public/) est identique à la source (frontend/static/).
import { afterEach, describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { DOSSIER_STYLES, RACINE, lireFeuille, regles } from './contrastes-lib.js'

const script = readFileSync(join(RACINE, 'frontend', 'static', 'theme-init.js'), 'utf8')

describe('ordre de chargement dans le <head>', () => {
  for (const [nom, chemin] of [
    ['frontend/index.html', join(RACINE, 'frontend', 'index.html')],
    ['public/index.html (compilé)', join(RACINE, 'public', 'index.html')],
  ]) {
    const html = readFileSync(chemin, 'utf8')
    const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'))

    it(`${nom} : script classique, sans defer, async ni type=module`, () => {
      const balise = head.match(/<script\b[^>]*theme-init\.js[^>]*>/)?.[0]
      expect(balise, 'balise theme-init.js dans <head>').toBeTruthy()
      expect(balise).not.toMatch(/\b(defer|async|module)\b/)
    })

    it(`${nom} : le script passe avant la feuille de style et le module de l'application`, () => {
      const i = head.search(/theme-init\.js/)
      const css = head.search(/rel="stylesheet"/)
      const module = head.search(/type="module"/)
      if (css >= 0) expect(i).toBeLessThan(css)
      if (module >= 0) expect(i).toBeLessThan(module)
    })

    it(`${nom} : la page déclare les deux thèmes au navigateur (color-scheme)`, () => {
      expect(head).toMatch(/<meta name="color-scheme" content="light dark"/)
    })
  }

  it('la copie compilée de theme-init.js est identique à la source', () => {
    expect(readFileSync(join(RACINE, 'public', 'theme-init.js'), 'utf8')).toBe(script)
  })
})

describe('theme-init.js : data-theme posé tout de suite', () => {
  const racine = document.documentElement
  const joue = ({ systemeSombre, stocke, stockageRefuse = false, sansMatchMedia = false }) => {
    racine.removeAttribute('data-theme')
    racine.removeAttribute('data-theme-choice')
    const vieuxMM = window.matchMedia
    window.matchMedia = sansMatchMedia
      ? undefined
      : () => ({ matches: systemeSombre, addEventListener() {} })
    const vieuxLS = Object.getOwnPropertyDescriptor(window, 'localStorage')
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: stockageRefuse
        ? { getItem() { throw new Error('stockage refusé') }, setItem() {}, removeItem() {} }
        : { getItem: () => stocke ?? null, setItem() {}, removeItem() {} },
    })
    try {
      ;(0, eval)(script)
    } finally {
      window.matchMedia = vieuxMM
      if (vieuxLS) Object.defineProperty(window, 'localStorage', vieuxLS)
    }
    return [racine.getAttribute('data-theme'), racine.getAttribute('data-theme-choice')]
  }
  afterEach(() => {
    racine.removeAttribute('data-theme')
    racine.removeAttribute('data-theme-choice')
  })

  it('système sombre, aucun choix : sombre dès le départ', () => {
    expect(joue({ systemeSombre: true })).toEqual(['dark', 'auto'])
  })
  it('système clair, aucun choix : clair', () => {
    expect(joue({ systemeSombre: false })).toEqual(['light', 'auto'])
  })
  it('choix mémorisé clair sur un système sombre : clair, sans passer par le sombre', () => {
    expect(joue({ systemeSombre: true, stocke: 'light' })).toEqual(['light', 'light'])
  })
  it('choix mémorisé sombre sur un système clair : sombre', () => {
    expect(joue({ systemeSombre: false, stocke: 'dark' })).toEqual(['dark', 'dark'])
  })
  it('valeur mémorisée invalide : automatique', () => {
    expect(joue({ systemeSombre: true, stocke: 'violet' })).toEqual(['dark', 'auto'])
  })
  it('stockage refusé (navigation privée) : automatique, sans erreur', () => {
    expect(joue({ systemeSombre: true, stockageRefuse: true })).toEqual(['dark', 'auto'])
  })
  it('navigateur sans matchMedia : clair', () => {
    expect(joue({ sansMatchMedia: true })).toEqual(['light', 'auto'])
  })
})

describe('feuilles de style : pas de décalage au chargement', () => {
  it('sans JavaScript, le thème du système s’applique (:root:not([data-theme]) dans @media)', () => {
    const r = regles(lireFeuille(join(DOSSIER_STYLES, 'variables.css'))).find((x) => x.selecteur === ':root:not([data-theme])')
    expect(r?.media).toMatch(/prefers-color-scheme:\s*dark/)
  })

  it('aucune transition sur les couleurs (le thème ne « glisse » pas)', () => {
    for (const f of readdirSync(DOSSIER_STYLES).filter((x) => x.endsWith('.css'))) {
      for (const r of regles(lireFeuille(join(DOSSIER_STYLES, f)))) {
        expect(Object.keys(r.decl).filter((k) => k.startsWith('transition') && k !== 'transition-duration'), `${f} ${r.selecteur}`).toEqual([])
      }
    }
  })
})
