/*
 * Insertions de la barre d'outils : fonctions PURES (texte + sélection → modification à appliquer).
 * Une modification : { de, a, insere, debut, fin } = remplacer value.slice(de, a) par `insere`,
 * puis sélectionner [debut, fin] dans le nouveau texte. Le composant l'applique avec setRangeText.
 */
import { adresseHttp } from './markdown.js'

/** Langages proposés pour un bloc de code : `code` est la valeur insérée, `libelle` ce qu'on affiche. */
export const LANGAGES = Object.freeze(
  [
    ['', 'Aucun'],
    ['txt', 'Texte brut (txt)'],
    ['js', 'JavaScript (js)'],
    ['py', 'Python (py)'],
    ['php', 'PHP (php)'],
    ['json', 'JSON (json)'],
    ['html', 'HTML (html)'],
    ['css', 'CSS (css)'],
    ['sql', 'SQL (sql)'],
    ['sh', 'Shell (sh)'],
  ].map(([code, libelle]) => Object.freeze({ code, libelle })),
)

/** Encadre la sélection par `ouvre` et `ferme`, ou enlève ces symboles s'ils l'encadrent déjà. */
export function encadrer(value, s, e, ouvre, ferme = ouvre) {
  const sel = value.slice(s, e)
  const marque = ouvre.length === 1 ? ouvre : null
  const pasUneSuite = (i, j) => !marque || (value[i] !== marque && value[j] !== marque)

  // Les symboles entourent déjà la sélection → on les enlève.
  if (
    s - ouvre.length >= 0 &&
    value.slice(s - ouvre.length, s) === ouvre &&
    value.slice(e, e + ferme.length) === ferme &&
    pasUneSuite(s - ouvre.length - 1, e + ferme.length)
  ) {
    const de = s - ouvre.length
    return { de, a: e + ferme.length, insere: sel, debut: de, fin: de + sel.length }
  }
  // La sélection contient elle-même les symboles aux deux bouts.
  if (sel.length >= ouvre.length + ferme.length && sel.startsWith(ouvre) && sel.endsWith(ferme)) {
    const interieur = sel.slice(ouvre.length, sel.length - ferme.length)
    return { de: s, a: e, insere: interieur, debut: s, fin: s + interieur.length }
  }
  const insere = ouvre + sel + ferme
  if (s === e) return { de: s, a: e, insere, debut: s + ouvre.length, fin: s + ouvre.length }
  return { de: s, a: e, insere, debut: s + ouvre.length, fin: s + ouvre.length + sel.length }
}

/** Bloc de code : ```langage … ``` (sur ses propres lignes). */
export function blocDeCode(value, s, e, langage = '') {
  const ouvre = '```' + langage + '\n'
  const ferme = '\n```'
  if (s - ouvre.length >= 0 && value.slice(s - ouvre.length, s) === ouvre && value.slice(e, e + ferme.length) === ferme) {
    return encadrer(value, s, e, ouvre, ferme)
  }
  const saut = s > 0 && value[s - 1] !== '\n' ? '\n' : ''
  return encadrer(value, s, e, saut + ouvre, ferme)
}

const RE_TITRE = /^(#{1,3} |-# )/

/** Étend [s, e] aux lignes entières. */
function lignesTouchees(value, s, e) {
  const de = value.lastIndexOf('\n', s - 1) + 1
  const finSel = e > s && value[e - 1] === '\n' ? e - 1 : e
  const idx = value.indexOf('\n', finSel)
  return { de, a: idx === -1 ? value.length : idx }
}

function surLignes(value, s, e, transforme) {
  const { de, a } = lignesTouchees(value, s, e)
  const lignes = value.slice(de, a).split('\n')
  const nouvelles = transforme(lignes)
  const insere = nouvelles.join('\n')
  if (s === e) {
    // Curseur seul : il suit le décalage de sa propre ligne.
    const delta = nouvelles[0].length - lignes[0].length
    const pos = Math.max(de, s + delta)
    return { de, a, insere, debut: pos, fin: pos }
  }
  return { de, a, insere, debut: de, fin: de + insere.length }
}

/** Préfixe de ligne (titres, citation, puces) : bascule si toutes les lignes l'ont déjà. */
export function prefixer(value, s, e, prefixe) {
  return surLignes(value, s, e, (lignes) => {
    if (lignes.every((l) => l.startsWith(prefixe))) return lignes.map((l) => l.slice(prefixe.length))
    const titre = RE_TITRE.test(prefixe)
    return lignes.map((l) => prefixe + (titre ? l.replace(RE_TITRE, '') : l))
  })
}

/** Liste numérotée : « 1. », « 2. »… sur les lignes sélectionnées ; bascule si déjà numérotées. */
export function numeroter(value, s, e) {
  return surLignes(value, s, e, (lignes) => {
    if (lignes.every((l) => /^\d+\. /.test(l))) return lignes.map((l) => l.replace(/^\d+\. /, ''))
    return lignes.map((l, i) => `${i + 1}. ${l.replace(/^\d+\. /, '')}`)
  })
}

/** Lien masqué : [texte](adresse). Renvoie null si l'adresse n'est pas http(s). */
export function lienMasque(s, e, texte, adresse) {
  const url = String(adresse).trim()
  if (!adresseHttp(url)) return null
  const t = String(texte).trim() || url
  const insere = `[${t.replace(/[[\]]/g, '\\$&')}](${url})`
  return { de: s, a: e, insere, debut: s + insere.length, fin: s + insere.length }
}

/** Insère `texte` à la sélection [s, e] (qu'il remplace) ; le curseur se place APRÈS le texte inséré. */
export function inserer(s, e, texte) {
  const fin = s + texte.length
  return { de: s, a: e, insere: texte, debut: fin, fin }
}

/** Les actions de la barre : id → fonction (value, s, e, options). */
export const ACTIONS = {
  gras: (v, s, e) => encadrer(v, s, e, '**'),
  italique: (v, s, e) => encadrer(v, s, e, '*'),
  souligne: (v, s, e) => encadrer(v, s, e, '__'),
  barre: (v, s, e) => encadrer(v, s, e, '~~'),
  spoiler: (v, s, e) => encadrer(v, s, e, '||'),
  h1: (v, s, e) => prefixer(v, s, e, '# '),
  h2: (v, s, e) => prefixer(v, s, e, '## '),
  h3: (v, s, e) => prefixer(v, s, e, '### '),
  petit: (v, s, e) => prefixer(v, s, e, '-# '),
  puces: (v, s, e) => prefixer(v, s, e, '- '),
  numerotee: (v, s, e) => numeroter(v, s, e),
  citation: (v, s, e) => prefixer(v, s, e, '> '),
  code: (v, s, e) => encadrer(v, s, e, '`'),
  bloc: (v, s, e, o = {}) => blocDeCode(v, s, e, o.langage || ''),
}
