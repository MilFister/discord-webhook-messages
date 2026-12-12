// Contrôle automatique des contrastes WCAG 2.1 AA dans les deux thèmes (cahier des charges, critères 8, 10, 11 et 29).
//   - lit les couleurs dans frontend/src/styles/variables.css (site) et src/Install/views/style.css (install.php) ;
//   - vérifie chaque paire texte/fond (4,5:1) et chaque composant d'interface (3:1) utilisés par les composants ;
//   - garde-fous : une couleur n'est écrite qu'à un endroit, pas d'opacité qui ruine un contraste, zones tactiles de 44 px.
// Le détail des paires et des rapports est dans docs/recette/contrastes-v1.0.md.
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  DOSSIER_STYLES,
  FICHIER_INSTALL,
  PAIRES_DISCORD,
  PAIRES_INSTALL,
  PAIRES_SITE,
  formate,
  lireFeuille,
  pastillesEmbed,
  rapport,
  rapportPaire,
  regles,
  themesInstall,
  themesSite,
  valeur,
} from './contrastes-lib.js'

const site = themesSite()
const install = themesInstall()

describe('thèmes : une seule définition, trois mécanismes identiques', () => {
  it('le site porte les mêmes couleurs avec data-theme="dark" et sans JavaScript (prefers-color-scheme)', () => {
    expect(Object.keys(site.clair).length).toBeGreaterThan(25)
    expect(site.sombre).toEqual(site.sombreAuto)
    expect(Object.keys(site.sombre).sort()).toEqual(Object.keys(site.clair).sort())
  })

  it('install.php porte les mêmes couleurs avec le thème sombre choisi et automatique', () => {
    expect(install.sombre).toEqual(install.sombreAuto)
    expect(Object.keys(install.sombre).sort()).toEqual(Object.keys(install.clair).sort())
  })

  it('install.php reprend exactement les couleurs du site, thème par thème', () => {
    for (const nom of Object.keys(install.clair)) {
      expect(install.clair[nom], `--${nom} clair`).toBe(site.clair[nom])
      expect(install.sombre[nom], `--${nom} sombre`).toBe(site.sombre[nom])
    }
  })

  it('les deux thèmes diffèrent bien (pas de sombre copié du clair)', () => {
    expect(site.sombre.bg).not.toBe(site.clair.bg)
    expect(site.sombre.ink).not.toBe(site.clair.ink)
  })
})

const THEMES_SITE = [
  ['site, thème clair', site.clair],
  ['site, thème sombre', site.sombre],
]
const THEMES_INSTALL = [
  ['install.php, thème clair', install.clair],
  ['install.php, thème sombre', install.sombre],
]

describe.each(THEMES_SITE)('paires du site : %s', (_nom, theme) => {
  it.each(PAIRES_SITE.filter((p) => p[3] > 0))('%s %s sur %s : seuil %s:1 (%s)', (id, fg, bg, seuil, usage) => {
    const r = rapportPaire(theme, [id, fg, bg])
    expect(r, `${id} --${fg} sur --${bg} (${usage}) = ${formate(r)}:1`).toBeGreaterThanOrEqual(seuil)
  })
})

describe.each(THEMES_INSTALL)('paires d’install.php : %s', (_nom, theme) => {
  it.each([...PAIRES_INSTALL, ...PAIRES_SITE.filter((p) => p[3] > 0 && /Bandeau|\.note|\.tag|\.bd|btn\.pri|Bouton principal|Bordure des champs/.test(p[4]))])(
    '%s %s sur %s : seuil %s:1 (%s)',
    (id, fg, bg, seuil, usage) => {
      const r = rapportPaire(theme, [id, fg, bg])
      expect(r, `${id} --${fg} sur --${bg} (${usage}) = ${formate(r)}:1`).toBeGreaterThanOrEqual(seuil)
    },
  )
})

describe('aperçu Discord (couleurs reproduites, seulement mesurées)', () => {
  const css = lireFeuille(join(DOSSIER_STYLES, 'apercu-discord.css'))
  const lues = (sel) => {
    const r = regles(css).find((x) => x.selecteur.startsWith(sel))
    const v = {}
    for (const [k, val] of Object.entries(r.decl)) if (/^--d-/.test(k) && /^#/.test(val)) v[k.slice(2)] = val.toLowerCase()
    return v
  }
  const clairFige = lues(".dc[data-d-theme='light']")
  const sombreFige = lues(".dc[data-d-theme='dark']")

  it('les palettes figées « Discord clair » et « Discord sombre » sont celles de variables.css', () => {
    for (const [nom, v] of Object.entries(clairFige)) expect(v, nom).toBe(site.clair[nom])
    for (const [nom, v] of Object.entries(sombreFige)) expect(v, nom).toBe(site.sombre[nom])
  })

  describe.each([
    ['comme le site, clair / Discord clair', site.clair],
    ['comme le site, sombre / Discord sombre', site.sombre],
  ])('%s', (_n, theme) => {
    it.each(PAIRES_DISCORD)('%s %s sur %s : %s:1 (%s)', (id, fg, bg, seuil) => {
      expect(rapportPaire(theme, [id, fg, bg])).toBeGreaterThanOrEqual(seuil)
    })
  })
})

describe('pastilles de couleur d’un embed (identiques dans les deux thèmes)', () => {
  const pastilles = pastillesEmbed()

  it('sept couleurs', () => {
    expect(Object.keys(pastilles).sort()).toEqual(['bleu', 'gris', 'jaune', 'orange', 'rouge', 'vert', 'violet'])
  })

  it.each(Object.entries(pastilles))('coche blanche sur %s : 3:1 au moins', (_n, couleur) => {
    expect(rapport('#ffffff', couleur)).toBeGreaterThanOrEqual(3)
  })

  it('la fine bordure --bd qui détache la pastille et le point (.dot) fait 3:1 sur la carte, dans les deux thèmes', () => {
    for (const [, theme] of THEMES_SITE) expect(rapport(theme.bd, theme.sf)).toBeGreaterThanOrEqual(3)
    const css = readFileSync(join(DOSSIER_STYLES, 'embeds.css'), 'utf8')
    expect(css).toMatch(/\.c \{[^}]*outline: 1px solid var\(--bd\)/)
    expect(css).toMatch(/\.dot \{[^}]*outline: 1px solid var\(--bd\)/)
  })
})

// ───────── Garde-fous sur les feuilles de style ─────────

const FEUILLES_SITE = readdirSync(DOSSIER_STYLES).filter((f) => f.endsWith('.css'))
const regleSite = FEUILLES_SITE.flatMap((f) => regles(lireFeuille(join(DOSSIER_STYLES, f))).map((r) => ({ ...r, f })))
const reglesInstall = regles(lireFeuille(FICHIER_INSTALL)).map((r) => ({ ...r, f: 'install/style.css' }))
const VARIABLE_UNIQUE = /^var\(--([a-z0-9-]+)\)$/

describe('paires lues dans les règles CSS (une règle qui pose --texte sur --fond)', () => {
  const sources = [
    ['site', regleSite, THEMES_SITE],
    ['install.php', reglesInstall, THEMES_INSTALL],
  ]
  for (const [nom, liste, themes] of sources) {
    const paires = []
    for (const r of liste) {
      const fg = VARIABLE_UNIQUE.exec(r.decl.color ?? '')?.[1]
      const fond = r.decl.background ?? r.decl['background-color'] ?? ''
      const bg = VARIABLE_UNIQUE.exec(fond)?.[1]
      if (fg && bg) paires.push([`${r.f} ${r.selecteur}`, fg, bg])
    }
    it(`${nom} : au moins une dizaine de paires trouvées`, () => {
      expect(paires.length).toBeGreaterThan(nom === 'site' ? 15 : 5)
    })
    for (const [titre, theme] of themes) {
      it(`${nom} : toutes les paires des règles passent 4,5:1, ${titre.split(', ')[1]}`, () => {
        for (const [ou, fg, bg] of paires) {
          const r = rapport(valeur(theme, fg), valeur(theme, bg))
          expect(r, `${ou} : --${fg} sur --${bg} = ${formate(r)}:1`).toBeGreaterThanOrEqual(4.5)
        }
      })
    }
  }
})

describe('couleurs : une seule source', () => {
  const definies = new Set(Object.keys(site.clair))
  const AUTRES = /^(font-|r-|haut-barre|h-bar|p$|ec$|d-)/

  it('toute variable de couleur utilisée existe dans les deux thèmes du site', () => {
    for (const f of FEUILLES_SITE) {
      const css = lireFeuille(join(DOSSIER_STYLES, f)).replace(/\/\*[\s\S]*?\*\//g, '')
      for (const m of css.matchAll(/var\(--([a-z0-9-]+)/g)) {
        if (AUTRES.test(m[1])) continue
        expect(definies.has(m[1]), `${f} : var(--${m[1]}) n'est pas définie dans variables.css`).toBe(true)
      }
    }
  })

  it('toute variable utilisée par install.php existe dans ses deux thèmes', () => {
    const css = lireFeuille(FICHIER_INSTALL)
    for (const m of css.matchAll(/var\(--([a-z0-9-]+)/g)) {
      expect(m[1] in install.clair && m[1] in install.sombre, `install : var(--${m[1]})`).toBe(true)
    }
  })

  it('aucune couleur en dur hors variables.css (exceptions de la charte §2.3 : pastilles, avatar, rond blanc, coche)', () => {
    const permis = [
      ['embeds.css', /--ec:\s*#[0-9a-f]{6}/gi], // sept pastilles
      ['embeds.css', /color:\s*#fff\b/g], // coche blanche
      ['composants.css', /background:\s*#fff\b/g], // rond blanc d'un interrupteur éteint
      ['apercu-discord.css', /#[0-9a-f]{3,8}\b/gi], // aperçu Discord : couleurs reproduites volontairement
    ]
    for (const f of FEUILLES_SITE.filter((x) => x !== 'variables.css')) {
      let css = lireFeuille(join(DOSSIER_STYLES, f)).replace(/\/\*[\s\S]*?\*\//g, '')
      for (const [fichier, motif] of permis) if (fichier === f) css = css.replace(motif, '')
      expect(css.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi), `${f} : couleur écrite en dur`).toBeNull()
    }
  })

  it('install.php : aucune couleur en dur en dehors de ses variables', () => {
    const css = lireFeuille(FICHIER_INSTALL).replace(/--[a-z0-9-]+:\s*#[0-9a-f]{6}/gi, '')
    expect(css.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi)).toBeNull()
  })
})

describe('aucune opacité ne dégrade un texte ou un composant', () => {
  const trouvees = [...regleSite, ...reglesInstall].filter((r) => 'opacity' in r.decl)

  it('seule opacity: 0 existe, pour les cases et radios natifs invisibles posées sur leur <label>', () => {
    for (const r of trouvees) {
      expect(r.decl.opacity, `${r.f} ${r.selecteur}`).toMatch(/^(0|1)$/)
      if (r.decl.opacity === '0') expect(r.selecteur, `${r.f}`).toMatch(/input/)
    }
  })

  it('le placeholder reste opaque (--mut, 4,5:1 sur --sf)', () => {
    const base = regleSite.find((r) => r.selecteur === '::placeholder')
    expect(base.decl.opacity).toBe('1')
    expect(base.decl.color).toBe('var(--mut)')
  })
})

describe('zones tactiles (critère 29) et focus visible', () => {
  const dec = (f, sel) => {
    const r = [...regleSite, ...reglesInstall].find((x) => x.f === f && x.selecteur === sel)
    expect(r, `${f} « ${sel} » introuvable`).toBeTruthy()
    return r.decl
  }
  const px = (v) => Number.parseFloat(String(v))

  it.each([
    ['composants.css', '.btn'],
    ['composants.css', '.mainnav a'],
    ['composants.css', '.seg label'],
    ['composants.css', '.chk'],
    ['composants.css', '.sw'],
    ['composants.css', '.foot a'],
    ['legal.css', '.toc a'],
    ['compte.css', '.lnkrow'],
    ['base.css', '.link'],
    ['bibliotheque.css', '.biblio-onglets a'],
    ['bibliotheque.css', '.opt'],
    ['mise-en-page.css', '.rail a'],
  ])('%s « %s » : 44 px de haut au moins', (f, sel) => {
    expect(px(dec(f, sel)['min-height'] ?? dec(f, sel).height)).toBeGreaterThanOrEqual(44)
  })

  it('le lien du pied de page fait aussi 44 px de large (mots courts : « CGU »)', () => {
    expect(px(dec('composants.css', '.foot a')['min-width'])).toBeGreaterThanOrEqual(44)
  })

  it('thème, onglets et pastilles : 44 × 44 px', () => {
    expect(px(dec('composants.css', '.theme label').width)).toBeGreaterThanOrEqual(44)
    expect(px(dec('composants.css', '.theme label').height)).toBeGreaterThanOrEqual(44)
    expect(px(dec('embeds.css', '.c').width)).toBeGreaterThanOrEqual(44)
    expect(px(dec('embeds.css', '.c').height)).toBeGreaterThanOrEqual(44)
  })

  it('install.php : boutons, thème et lien d’une vérification font 44 px au moins', () => {
    expect(px(dec('install/style.css', '.btn')['min-height'])).toBeGreaterThanOrEqual(44)
    expect(px(dec('install/style.css', '.theme label').height)).toBeGreaterThanOrEqual(44)
    expect(px(dec('install/style.css', '.ck small a')['min-height'])).toBeGreaterThanOrEqual(44)
  })

  it('le focus clavier est un anneau de 3 px en --foc, sur les éléments et sur les <label> des commandes natives', () => {
    for (const f of ['base.css', 'install/style.css']) {
      const r = [...regleSite, ...reglesInstall].find((x) => x.f === f && x.selecteur.startsWith(':focus-visible'))
      expect(r, f).toBeTruthy()
      expect(r.decl.outline, f).toBe('3px solid var(--foc)')
      expect(r.selecteur, f).toContain('label:has(input:focus-visible)')
    }
  })

  it('aucune règle ne supprime l’anneau de focus', () => {
    for (const r of [...regleSite, ...reglesInstall]) {
      if (/:focus/.test(r.selecteur)) {
        expect(r.decl.outline ?? '', `${r.f} ${r.selecteur}`).not.toMatch(/^(none|0)\b/)
      }
    }
  })

  it('le seul box-shadow est l’ombre du bouton principal (pas d’ombre de sélection)', () => {
    const ombres = [...regleSite, ...reglesInstall]
      .filter((r) => 'box-shadow' in r.decl && r.decl['box-shadow'] !== 'none')
      .map((r) => r.selecteur)
    expect(ombres).toEqual(['.btn.pri', '.pri'])
  })
})
