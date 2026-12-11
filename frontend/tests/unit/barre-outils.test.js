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
    expect(w.findAll('.tb > [role=group]').map((g) => g.attributes('aria-label'))).toEqual(['Style', 'Titres et petit texte', 'Listes et citation', 'Code et lien'])
    expect(w.findAll('.tb button')).toHaveLength(15)
    for (const b of w.findAll('.tb button')) expect(b.attributes('aria-label')).toBeTruthy()
    w.unmount()
  })

  it('role toolbar, noms accessibles contenant le texte visible (WCAG 2.5.3)', () => {
    const { w } = monter()
    const tb = w.find('.tb')
    expect(tb.attributes('role')).toBe('toolbar')
    expect(tb.attributes('aria-label')).toBe('Mise en forme du texte')
    const nom = (a) => w.find(`[data-action=${a}]`).attributes('aria-label')
    expect(nom('h1')).toBe('Titre niveau 1 (H1)')
    expect(nom('h2')).toBe('Titre niveau 2 (H2)')
    expect(nom('h3')).toBe('Titre niveau 3 (H3)')
    expect(nom('numerotee')).toBe('Liste numérotée (1.)')
    for (const a of ['gras', 'italique', 'souligne', 'barre']) expect(nom(a)).toBe({ gras: 'Gras', italique: 'Italique', souligne: 'Souligné', barre: 'Barré' }[a])
    // Lettres seules (B, I, U, S) et pictogrammes : exclus, noms imposés par la maquette.
    for (const b of w.findAll('.tb button').filter((x) => /[\p{L}\p{N}]{2,}/u.test(x.text()))) {
      expect(b.attributes('aria-label').toLowerCase()).toContain(b.text().replace(/[^\p{L}\p{N}. ]/gu, '').trim().toLowerCase())
    }
    w.unmount()
  })

  // WCAG 2.5.3 (axe : label-content-name-mismatch) : le texte visible doit ouvrir le nom accessible.
  it('le nom accessible commence par le texte visible (H1, H2, H3, 1.)', () => {
    const w = mount(BarreOutils, { props: { cible: () => null } })
    const norm = (t) => t.replace(/[^\p{L}\p{N} ]/gu, '').trim().toLowerCase()
    for (const b of w.findAll('.tb button')) {
      const visible = norm(b.text())
      if (visible.length < 2 && !/^\d$/.test(visible)) continue
      expect(norm(b.attributes('aria-label')).startsWith(visible), `${b.attributes('data-action')} : « ${b.attributes('aria-label')} » ne commence pas par « ${b.text()} »`).toBe(true)
    }
    w.unmount()
  })

  it('navigation aux flèches : un seul tabindex 0, Début/Fin, bouclage', async () => {
    const { w } = monter()
    const btns = () => w.findAll('.tb button')
    const zeros = () => btns().filter((b) => b.attributes('tabindex') === '0')
    expect(zeros()).toHaveLength(1)
    expect(btns()[0].attributes('tabindex')).toBe('0')
    btns()[0].element.focus()
    await btns()[0].trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement).toBe(btns()[1].element)
    expect(zeros()).toHaveLength(1)
    expect(btns()[1].attributes('tabindex')).toBe('0')
    await btns()[1].trigger('keydown', { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(btns()[0].element)
    await btns()[0].trigger('keydown', { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(btns()[14].element)
    await btns()[14].trigger('keydown', { key: 'Home' })
    expect(document.activeElement).toBe(btns()[0].element)
    await btns()[0].trigger('keydown', { key: 'End' })
    expect(document.activeElement).toBe(btns()[14].element)
    expect(zeros()).toHaveLength(1)
    expect(btns()[14].attributes('tabindex')).toBe('0')
    w.unmount()
  })

  it('après une action au clavier, le focus revient à la zone de texte', async () => {
    const { ta, w } = monter()
    ta.value = 'x'
    ta.setSelectionRange(0, 1)
    const b = w.find('[data-action=italique]')
    b.element.focus()
    await b.trigger('click')
    expect(document.activeElement).toBe(ta)
    expect(b.attributes('tabindex')).toBe('0')
    expect(w.findAll('.tb button').filter((x) => x.attributes('tabindex') === '0')).toHaveLength(1)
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
