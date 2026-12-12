// Garde-fous des feuilles de style de la v0.3 : aucune couleur en dur hors charte §2.3, aucune ombre de plus,
// feuille importée, classes des maquettes présentes.
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const ici = dirname(fileURLToPath(import.meta.url))
const lire = (nom) => readFileSync(resolve(ici, '../../src/styles', nom), 'utf8')
const sansCommentaires = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '')
const couleurs = (css) => [...sansCommentaires(css).matchAll(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/gi)].map((m) => m[0].toLowerCase())

// Charte §2.3 : les sept pastilles de couleur d'embed et la coche blanche posée dessus.
const PASTILLES = ['#c2561a', '#c0392b', '#b7791f', '#1b7f4b', '#2563b8', '#7a3fc4', '#5a6070']

describe('embeds.css', () => {
  const css = lire('embeds.css')

  it('est importé par main.css', () => {
    expect(lire('main.css')).toContain("@import './embeds.css';")
  })

  it('n’écrit en dur que les sept pastilles et la coche blanche (charte §2.3)', () => {
    expect(couleurs(css).sort()).toEqual([...PASTILLES, '#fff'].sort())
    expect(sansCommentaires(css)).toMatch(/color:\s*#fff\b/)
  })

  it('n’ajoute aucune ombre ni aucune variable de couleur', () => {
    expect(sansCommentaires(css)).not.toMatch(/box-shadow\s*:/)
    expect(sansCommentaires(css)).not.toMatch(/--(bg|sf|sf2|ink|mut|line|bd|acc|onacc|accs|acci|ok|bad|foc)\s*:/)
  })

  it('reprend les classes des maquettes', () => {
    for (const motif of ['details.card', 'details.sub', 'details.fld', '.dot', '.sws', '.c ', '.oth', '.fld', '.acts', '.chip', 'details.conf']) {
      expect(css).toContain(motif)
    }
    expect(css).toMatch(/\.c\s*\{[^}]*width:\s*44px;\s*height:\s*44px/)
    expect(css).toMatch(/details\.fld > summary \{[^}]*min-height:\s*56px/)
    expect(css).toMatch(/min-height:\s*48px/)
  })

  it('définit chacune des sept couleurs par data-couleur', () => {
    for (const c of PASTILLES) expect(css.toLowerCase()).toContain(c)
    for (const nom of ['orange', 'rouge', 'jaune', 'vert', 'bleu', 'violet', 'gris']) expect(css).toContain(`[data-couleur='${nom}']`)
  })
})

describe('apercu-discord.css : embeds', () => {
  const css = lire('apercu-discord.css')

  it('stylise les classes de l’embed des maquettes', () => {
    for (const classe of ['.em', '.ea', '.top3', '.th', '.et', '.ed', '.fl', '.im', '.ft']) {
      expect(css).toMatch(new RegExp(`\\.dc \\${classe}[\\s{,:>.]`))
    }
    expect(css).toContain('var(--ec, var(--d-fi))')
  })

  it('suit les mesures de docs/apercu-fidelite.md', () => {
    expect(css).toMatch(/max-width:\s*min\(100%,\s*520px\)/)
    expect(css).toMatch(/padding:\s*8px 16px 16px 12px/)
    expect(css).toMatch(/border-left:\s*4px solid/)
    expect(css).toMatch(/repeat\(12,\s*minmax\(0,\s*1fr\)\)/)
    expect(css).toMatch(/\.sp4 \{ grid-column: span 4/)
    expect(css).toMatch(/max-width:\s*80px;\s*max-height:\s*80px/)
    expect(css).toMatch(/max-width:\s*min\(100%,\s*400px\);\s*max-height:\s*300px/)
    expect(css).toMatch(/\.dc \.ft \{[^}]*font-size:\s*12px/)
  })

  it('n’ajoute aucune ombre', () => {
    expect(sansCommentaires(css)).not.toMatch(/box-shadow\s*:/)
  })
})
