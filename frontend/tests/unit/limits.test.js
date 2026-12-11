import { describe, expect, it } from 'vitest'
import { LIMITES, compter } from '../../src/discord/limits.js'

describe('comptage des caractères', () => {
  it('compte les lettres normalement', () => {
    expect(compter('')).toBe(0)
    expect(compter('abc')).toBe(3)
    expect(compter(null)).toBe(0)
  })
  it('compte un émoji pour 1, même hors du plan de base', () => {
    expect(compter('😀')).toBe(1)
    expect(compter('a😀b🎉')).toBe(4)
    expect('😀'.length).toBe(2) // ce que ferait .length : faux pour Discord
  })
  it('expose les limites de Discord', () => {
    expect(LIMITES.contenu).toBe(2000)
    expect(LIMITES.nomMax).toBe(80)
    expect(LIMITES.embedsTotal).toBe(6000)
  })
})
