import { describe, expect, it } from 'vitest'
import { lienMasque } from '../../src/discord/format.js'
import { adresseHttp, analyser } from '../../src/discord/markdown.js'

const para = (s) => analyser(s)[0].enfants
const t = (texte) => ({ type: 'texte', texte })

describe('analyseur Discord', () => {
  it('texte vide → rien', () => {
    expect(analyser('')).toEqual([])
    expect(analyser('  \n ')).toEqual([])
  })
  it('gras', () => expect(para('a **b** c')).toEqual([t('a '), { type: 'gras', enfants: [t('b')] }, t(' c')]))
  it('italique * et _', () => {
    expect(para('*b*')).toEqual([{ type: 'italique', enfants: [t('b')] }])
    expect(para('_b_')).toEqual([{ type: 'italique', enfants: [t('b')] }])
  })
  it('_ dans un mot reste du texte', () => expect(para('snake_case_nom')).toEqual([t('snake_case_nom')]))
  it('souligné, barré, spoiler', () => {
    expect(para('__u__')[0].type).toBe('souligne')
    expect(para('~~s~~')[0].type).toBe('barre')
    expect(para('||x||')[0]).toEqual({ type: 'spoiler', enfants: [t('x')] })
  })
  it('gras italique ***x***', () => {
    expect(para('***x***')).toEqual([{ type: 'gras', enfants: [{ type: 'italique', enfants: [t('x')] }] }])
  })
  it('combinaison __*x*__ et gras contenant de l’italique', () => {
    expect(para('__*x*__')).toEqual([{ type: 'souligne', enfants: [{ type: 'italique', enfants: [t('x')] }] }])
    expect(para('**a *b***')).toEqual([
      { type: 'gras', enfants: [t('a '), { type: 'italique', enfants: [t('b')] }] },
    ])
  })
  it('marqueur non fermé = texte', () => expect(para('**a')).toEqual([t('**a')]))
  it('code en ligne et code avec accent', () => {
    expect(para('`a *b*`')).toEqual([{ type: 'code', texte: 'a *b*' }])
    expect(para('``a ` b``')).toEqual([{ type: 'code', texte: 'a ` b' }])
  })
  it('bloc de code : contenu non interprété, langage', () => {
    expect(analyser('```js\n**x** <b>\n```')).toEqual([{ type: 'bloc-code', langage: 'js', texte: '**x** <b>' }])
    expect(analyser('```\na\n```')[0].langage).toBe('')
  })
  it('bloc de code non fermé = texte', () => expect(analyser('```js\nx')[0].type).toBe('paragraphe'))
  it('titres et petit texte', () => {
    expect(analyser('# A')[0]).toMatchObject({ type: 'titre', niveau: 1 })
    expect(analyser('## A')[0]).toMatchObject({ niveau: 2 })
    expect(analyser('### A')[0]).toMatchObject({ niveau: 3 })
    expect(analyser('-# petit')[0].type).toBe('petit')
    expect(analyser('#A')[0].type).toBe('paragraphe')
    expect(analyser('#### A')[0].type).toBe('paragraphe')
  })
  it('listes à puces et numérotées', () => {
    const [l] = analyser('- a\n* b')
    expect(l).toMatchObject({ type: 'liste', ordonnee: false })
    expect(l.items).toHaveLength(2)
    const [n] = analyser('1. a\n2. b')
    expect(n).toMatchObject({ ordonnee: true, debut: 1 })
  })
  it('liste imbriquée par indentation', () => {
    const [l] = analyser('- a\n  - b\n- c')
    expect(l.items).toHaveLength(2)
    expect(l.items[0].sousListes[0].items[0].enfants).toEqual([t('b')])
  })
  it('citation simple et >>>', () => {
    const [c] = analyser('> a\n> b\nfin')
    expect(c.type).toBe('citation')
    expect(analyser('> a\n> b\nfin')[1].type).toBe('paragraphe')
    const q = analyser('>>> a\nb\n# c')
    expect(q).toHaveLength(1)
    expect(q[0].enfants).toHaveLength(2)
  })
  it('lien masqué et lien brut', () => {
    expect(para('[x](https://a.fr/p)')).toEqual([{ type: 'lien', href: 'https://a.fr/p', enfants: [t('x')] }])
    const r = para('voir https://a.fr/p.')
    expect(r[1]).toMatchObject({ type: 'lien', href: 'https://a.fr/p' })
    expect(r[2]).toEqual(t('.'))
  })
  it('refuse javascript:, data: et autres protocoles', () => {
    for (const u of ['javascript:alert(1)', 'data:text/html,x', 'ftp://a.fr', 'JaVaScRiPt:x'])
      expect(JSON.stringify(analyser(`[x](${u})`))).not.toContain('"lien"')
    expect(adresseHttp('javascript:alert(1)')).toBe(false)
    expect(adresseHttp('https://a.fr')).toBe(true)
  })
  it('lien masqué : crochets échappés dans le texte', () => {
    const { insere } = lienMasque(0, 0, 'voir [doc]', 'https://ex.fr')
    const r = para(insere)
    expect(r).toEqual([{ type: 'lien', href: 'https://ex.fr', enfants: [t('voir [doc]')] }])
    expect(JSON.stringify(para('[a](javascript:alert(1))'))).not.toContain('"lien"')
  })
  it('échappement par \\', () => {
    expect(para('\\*a\\*')).toEqual([t('*a*')])
    expect(para('\\**a**')).toEqual([t('**a**')])
  })
  it('une balise mal formée (identifiant trop court, date illisible) reste du texte brut', () => {
    expect(para('<@123> <#4> <t:abc> <t:1:x>')).toEqual([t('<@123> <#4> <t:abc> <t:1:x>')])
  })
  it('<script> est du texte', () => expect(para('<script>alert(1)</script>')).toEqual([t('<script>alert(1)</script>')]))
  it('retours à la ligne', () => expect(para('a\nb')).toEqual([t('a'), { type: 'saut' }, t('b')]))
  it('formatage dans un titre et une liste', () => {
    expect(analyser('# **a**')[0].enfants[0].type).toBe('gras')
    expect(analyser('- *a*')[0].items[0].enfants[0].type).toBe('italique')
  })
})
