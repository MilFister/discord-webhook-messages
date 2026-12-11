import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { ACTIONS, encadrer, lienMasque } from '../../src/discord/format.js'
import BarreOutils from '../../src/components/BarreOutils.vue'

/** Applique une modification et renvoie le texte et la sélection obtenus. */
function jouer(action, value, s, e = s, o) {
  const m = ACTIONS[action](value, s, e, o)
  return { texte: value.slice(0, m.de) + m.insere + value.slice(m.a), debut: m.debut, fin: m.fin }
}

describe('insertions de la barre d’outils', () => {
  it.each([
    ['gras', '**'], ['italique', '*'], ['souligne', '__'], ['barre', '~~'], ['spoiler', '||'], ['code', '`'],
  ])('%s : encadre la sélection', (a, m) => {
    const r = jouer(a, 'un mot ici', 3, 6)
    expect(r.texte).toBe(`un ${m}mot${m} ici`)
    expect(r.texte.slice(r.debut, r.fin)).toBe('mot')
  })
  it('sans sélection : symboles insérés, curseur entre eux', () => {
    const r = jouer('gras', 'ab', 1)
    expect(r.texte).toBe('a****b')
    expect([r.debut, r.fin]).toEqual([3, 3])
  })
  it('deuxième appui : enlève les symboles', () => {
    const r = jouer('gras', 'un **mot** ici', 5, 8)
    expect(r.texte).toBe('un mot ici')
    expect(r.texte.slice(r.debut, r.fin)).toBe('mot')
    expect(jouer('souligne', '__a__', 0, 5).texte).toBe('a')
  })
  it('italique dans du gras : n’enlève pas une étoile du gras', () => {
    expect(jouer('italique', '**a**', 2, 3).texte).toBe('***a***')
  })
  it.each([['h1', '# '], ['h2', '## '], ['h3', '### '], ['petit', '-# '], ['puces', '- '], ['citation', '> ']])(
    '%s : préfixe chaque ligne',
    (a, p) => {
      expect(jouer(a, 'a\nb\nc', 0, 5).texte).toBe(`${p}a\n${p}b\n${p}c`)
      expect(jouer(a, 'a\nb', 2, 3).texte).toBe(`a\n${p}b`)
    },
  )
  it('préfixe sans sélection : ligne du curseur, curseur décalé', () => {
    const r = jouer('h2', 'ab\ncd', 4)
    expect(r.texte).toBe('ab\n## cd')
    expect(r.debut).toBe(7)
  })
  it('titre : remplace un autre niveau et bascule', () => {
    expect(jouer('h1', '## a', 0, 4).texte).toBe('# a')
    expect(jouer('h1', '# a', 0, 3).texte).toBe('a')
    expect(jouer('puces', '- a\n- b', 0, 7).texte).toBe('a\nb')
  })
  it('liste numérotée : numérote les lignes sélectionnées', () => {
    expect(jouer('numerotee', 'a\nb\nc', 0, 5).texte).toBe('1. a\n2. b\n3. c')
    expect(jouer('numerotee', '1. a\n2. b', 0, 9).texte).toBe('a\nb')
  })
  it('bloc de code avec et sans langage', () => {
    const r = jouer('bloc', 'x', 0, 1, { langage: 'js' })
    expect(r.texte).toBe('```js\nx\n```')
    expect(r.texte.slice(r.debut, r.fin)).toBe('x')
    const v = jouer('bloc', '', 0, 0, { langage: '' })
    expect(v.texte).toBe('```\n\n```')
    expect(v.debut).toBe(4)
    expect(jouer('bloc', '```js\nx\n```', 6, 7, { langage: 'js' }).texte).toBe('x')
  })
  it('lien masqué : avec sélection comme texte, adresse validée', () => {
    expect(lienMasque(0, 3, 'abc', 'https://a.fr')).toMatchObject({ insere: '[abc](https://a.fr)' })
    expect(lienMasque(0, 0, 'x', 'javascript:alert(1)')).toBeNull()
    expect(lienMasque(0, 0, 'x', 'ftp://a.fr')).toBeNull()
    expect(encadrer('', 0, 0, '*').insere).toBe('**')
  })
})

describe('composant BarreOutils', () => {
  function monter() {
    const ta = document.createElement('textarea')
    document.body.appendChild(ta)
    const w = mount(BarreOutils, { props: { cible: () => ta }, attachTo: document.body })
    return { ta, w }
  }

  it('quatre groupes nommés, 15 actions, noms accessibles en français', () => {
    const { w } = monter()
    expect(w.findAll('.tb > [role=group]').map((g) => g.attributes('aria-label'))).toEqual(['Style', 'Titres', 'Listes', 'Code'])
    expect(w.findAll('.tb button')).toHaveLength(15)
    for (const b of w.findAll('.tb button')) expect(b.attributes('aria-label')).toBeTruthy()
    w.unmount()
  })

  it('un clic insère, rend le focus et met à jour la zone', async () => {
    const { ta, w } = monter()
    ta.value = 'bonjour'
    ta.setSelectionRange(0, 7)
    let recu = ''
    ta.addEventListener('input', () => (recu = ta.value))
    await w.find('[data-action=gras]').trigger('click')
    expect(ta.value).toBe('**bonjour**')
    expect(recu).toBe('**bonjour**')
    expect(document.activeElement).toBe(ta)
    expect(ta.value.slice(ta.selectionStart, ta.selectionEnd)).toBe('bonjour')
    w.unmount()
  })

  it('bloc de code : utilise le langage choisi', async () => {
    const { ta, w } = monter()
    await w.find('select').setValue('py')
    await w.find('[data-action=bloc]').trigger('click')
    expect(ta.value).toBe('```py\n\n```')
    w.unmount()
  })

  it('liste des langages : libellés de la maquette, valeur = code', () => {
    const { w } = monter()
    const options = w.findAll('select option')
    expect(options.map((o) => o.text())).toEqual([
      'Aucun', 'Texte brut (txt)', 'JavaScript (js)', 'Python (py)', 'PHP (php)',
      'JSON (json)', 'HTML (html)', 'CSS (css)', 'SQL (sql)', 'Shell (sh)',
    ])
    expect(options.map((o) => o.element.value)).toEqual(['', 'txt', 'js', 'py', 'php', 'json', 'html', 'css', 'sql', 'sh'])
    w.unmount()
  })

  it('lien masqué : aucun second bouton principal dans l’assistant', async () => {
    const { w } = monter()
    await w.find('[data-action=lien]').trigger('click')
    expect(w.find('.lien-assistant .pri').exists()).toBe(false)
    w.unmount()
  })

  it('lien masqué : refuse une adresse non http(s), puis insère', async () => {
    const { ta, w } = monter()
    ta.value = 'clic'
    ta.setSelectionRange(0, 4)
    await w.find('[data-action=lien]').trigger('click')
    const champs = w.findAll('.lien-assistant input')
    expect(champs[0].element.value).toBe('clic')
    await champs[1].setValue('javascript:alert(1)')
    await w.find('.lien-assistant').trigger('submit')
    expect(w.find('[role=alert]').text()).toContain('http://')
    expect(ta.value).toBe('clic')
    await champs[1].setValue('https://exemple.fr')
    await w.find('.lien-assistant').trigger('submit')
    expect(ta.value).toBe('[clic](https://exemple.fr)')
    expect(w.find('.lien-assistant').exists()).toBe(false)
    expect(document.activeElement).toBe(ta)
    w.unmount()
  })
})
