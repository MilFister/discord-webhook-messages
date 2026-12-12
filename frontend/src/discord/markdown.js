/*
 * Analyseur de la mise en forme de Discord (cas courants). Aucune dépendance, aucun HTML :
 * il produit un ARBRE DE JETONS que l'aperçu rend avec des composants Vue (h()). Le texte de
 * l'utilisateur n'est donc jamais interprété comme du HTML ni exécuté.
 *
 * analyser(source) → tableau de jetons de BLOC :
 *   { type: 'paragraphe', enfants: [en ligne…] }
 *   { type: 'titre', niveau: 1|2|3, enfants: [en ligne…] }
 *   { type: 'petit', enfants: [en ligne…] }                    (-# petit texte)
 *   { type: 'liste', ordonnee: bool, debut: n, items: [{ enfants: [en ligne…], sousListes: [liste…] }] }
 *   { type: 'citation', enfants: [bloc…] }                      (> ligne, ou >>> jusqu'à la fin)
 *   { type: 'bloc-code', langage: 'js'|'', texte: '…' }         (contenu jamais interprété)
 *
 * Jetons EN LIGNE :
 *   { type: 'texte', texte }          { type: 'saut' }  (retour à la ligne)
 *   { type: 'gras'|'italique'|'souligne'|'barre'|'spoiler', enfants: [en ligne…] }
 *   { type: 'code', texte }           (code en ligne)
 *   { type: 'lien', href, enfants: [en ligne…] }   href commence TOUJOURS par http:// ou https://
 *
 *   { type: 'mention', genre: 'membre'|'role'|'salon'|'tous', id, texte }  (<@id>, <@!id>, <@&id>, <#id>, @everyone, @here ;
 *                                                       `id` absent pour 'tous', `texte` = @everyone ou @here)
 *   { type: 'date', secondes, style }  (<t:N> ou <t:N:S>, S ∈ t T d D f F R ; le rendu en français est dans assistants.js)
 * Mentions et dates ne sont reconnues que dans les zones « complètes » (texte, description, valeur de champ) ;
 * une balise mal formée reste du texte. Jamais dans le code (en ligne ou bloc).
 */
import { MOTIF_IDENTIFIANT } from './assistants.js'

const RE_MENTION = new RegExp(`^<(@&|@!|@|#)(${MOTIF_IDENTIFIANT})>`)
const RE_DATE = /^<t:(-?\d{1,13})(?::([tTdDfFR]))?>/
const RE_GENERALE = /^@(everyone|here)(?!\w)/
const GENRES = { '@&': 'role', '@!': 'membre', '@': 'membre', '#': 'salon' }

const PONCTUATION = /[!-/:-@[-`{-~]/
const LIEN_MASQUE = /^\[((?:\\.|[^\]\n\\])+)\]\(\s*(https?:\/\/[^\s()<>]+(?:\([^\s()<>]*\)[^\s()<>]*)*)\s*\)/i
const LIEN_BRUT = /^https?:\/\/[^\s<>]+/i

/** Vrai si l'adresse est un lien http(s) sûr (seul cas où un lien est rendu). */
export function adresseHttp(url) {
  if (typeof url !== 'string') return false
  // eslint-disable-next-line no-control-regex
  if (/[\s\u0000-\u001f<>"]/.test(url)) return false
  return /^https?:\/\/[^/?#\s]+/i.test(url)
}

function ajouterTexte(sortie, texte) {
  if (!texte) return
  const dernier = sortie[sortie.length - 1]
  if (dernier && dernier.type === 'texte') dernier.texte += texte
  else sortie.push({ type: 'texte', texte })
}

const estEspace = (c) => c === undefined || /\s/.test(c)
const estMot = (c) => c !== undefined && /[\p{L}\p{N}]/u.test(c)

/** Longueur de la suite du même caractère à partir de i. */
function suite(s, i) {
  let n = 0
  while (s[i + n] === s[i]) n++
  return n
}

/** Cherche la fin d'un code en ligne ouvert en i (n accents) : indice du début de la fermeture, ou -1. */
function finCode(s, debut, n) {
  let j = debut
  while (j < s.length) {
    if (s[j] === '`') {
      const r = suite(s, j)
      if (r === n) return j
      j += r
    } else j++
  }
  return -1
}

/**
 * Cherche la fermeture du marqueur (m, de longueur l) à partir de `debut`.
 * Saute les échappements et le code en ligne. Renvoie l'indice du marqueur fermant, ou -1.
 */
function fermeture(s, debut, m, l) {
  const c = m[0]
  let j = debut
  while (j < s.length) {
    const ch = s[j]
    if (ch === '\\') { j += 2; continue }
    if (ch === '`') {
      const r = suite(s, j)
      const f = finCode(s, j + r, r)
      j = f === -1 ? j + r : f + r
      continue
    }
    if (ch === c) {
      const r = suite(s, j)
      if (j > debut && r >= l && (l > 1 || r === 1)) {
        if (c === '_' && l === 1 && estMot(s[j + 1])) { j += r; continue }
        if (!estEspace(s[j - 1]) || c === '|' || c === '~') {
          // Dans une suite plus longue, le marqueur fermant est la fin de la suite (***a** b*).
          return j + (r - l)
        }
      }
      j += r
      continue
    }
    j++
  }
  return -1
}

const TYPES = { '**': 'gras', '*': 'italique', __: 'souligne', _: 'italique', '~~': 'barre', '||': 'spoiler' }

const OPTIONS_COMPLET = Object.freeze({ liens: true, spoiler: true, mentions: true })
/** Titre d'embed et nom de champ : ni lien (masqué ou brut) ni spoiler ; gras, italique, souligné, barré et code seulement. */
const OPTIONS_LIGNE = Object.freeze({ liens: false, spoiler: false, mentions: false })

/** Analyse du texte en ligne. `o.liens` : faux dans un lien (pas de lien dans un lien) ou dans une zone sans lien. */
function enLigne(s, o = OPTIONS_COMPLET) {
  const dansLien = !o.liens
  const sortie = []
  let i = 0
  while (i < s.length) {
    const c = s[i]

    if (c === '\n') { sortie.push({ type: 'saut' }); i++; continue }

    if (c === '\\' && i + 1 < s.length && PONCTUATION.test(s[i + 1])) {
      ajouterTexte(sortie, s[i + 1]); i += 2; continue
    }

    if (c === '`') {
      const n = suite(s, i)
      const f = finCode(s, i + n, n)
      if (f > i + n) {
        let texte = s.slice(i + n, f)
        if (texte.length > 2 && texte.startsWith(' ') && texte.endsWith(' ') && texte.trim() !== '') texte = texte.slice(1, -1)
        sortie.push({ type: 'code', texte })
        i = f + n
      } else {
        ajouterTexte(sortie, s.slice(i, i + n)); i += n
      }
      continue
    }

    if (c === '<' && o.mentions) {
      const m = RE_MENTION.exec(s.slice(i, i + 30))
      if (m) {
        sortie.push({ type: 'mention', genre: GENRES[m[1]], id: m[2] })
        i += m[0].length
        continue
      }
      const t = RE_DATE.exec(s.slice(i, i + 30))
      if (t && !Number.isNaN(new Date(Number(t[1]) * 1000).getTime())) {
        sortie.push({ type: 'date', secondes: Number(t[1]), style: t[2] || 'f' })
        i += t[0].length
        continue
      }
    }

    if (c === '@' && o.mentions && !estMot(s[i - 1]) && s[i - 1] !== '@') {
      const m = RE_GENERALE.exec(s.slice(i, i + 10))
      if (m) {
        sortie.push({ type: 'mention', genre: 'tous', texte: m[0] })
        i += m[0].length
        continue
      }
    }

    if (c === '[' && !dansLien) {
      const m = LIEN_MASQUE.exec(s.slice(i))
      if (m && adresseHttp(m[2])) {
        sortie.push({ type: 'lien', href: m[2], enfants: enLigne(m[1], { ...o, liens: false }) })
        i += m[0].length
        continue
      }
    }

    if ((c === 'h' || c === 'H') && !dansLien && !estMot(s[i - 1])) {
      const m = LIEN_BRUT.exec(s.slice(i))
      if (m) {
        let url = m[0]
        // La ponctuation finale appartient à la phrase, pas au lien (et une ) seulement si elle n'est pas ouverte).
        for (;;) {
          const d = url[url.length - 1]
          if (/[.,;:!?'"*_~|]/.test(d) || (d === ')' && !url.includes('('))) url = url.slice(0, -1)
          else break
        }
        if (adresseHttp(url)) {
          sortie.push({ type: 'lien', href: url, enfants: [{ type: 'texte', texte: url }] })
          i += url.length
          continue
        }
      }
    }

    if (c === '*' || c === '_' || c === '~' || c === '|') {
      const run = suite(s, i)
      if (c === '|' && !o.spoiler) { ajouterTexte(sortie, s.slice(i, i + run)); i += run; continue }
      const max = c === '~' || c === '|' ? 2 : 3
      let pris = false
      for (let l = Math.min(run, max); l >= (c === '~' || c === '|' ? 2 : 1); l--) {
        const ouvre = i + (run - l) // le marqueur ouvrant est le plus proche du texte
        if (ouvre > i) break // une suite plus longue que le maximum reste du texte
        if (estEspace(s[i + l])) continue
        if (c === '_' && estMot(s[i - 1])) continue
        const f = fermeture(s, i + l, c.repeat(l), l)
        if (f === -1) continue
        const contenu = s.slice(i + l, f)
        const enfants = enLigne(contenu, o)
        if (l === 3) {
          const interieur = { type: 'italique', enfants }
          sortie.push({ type: c === '_' ? 'souligne' : 'gras', enfants: [interieur] })
        } else sortie.push({ type: TYPES[c.repeat(l)], enfants })
        i = f + l
        pris = true
        break
      }
      if (!pris) { ajouterTexte(sortie, s.slice(i, i + run)); i += run }
      continue
    }

    // Texte ordinaire jusqu'au prochain caractère spécial.
    let j = i + 1
    while (j < s.length && !'\n\\`[*_~|hH<@'.includes(s[j])) j++
    ajouterTexte(sortie, s.slice(i, j))
    i = j
  }
  return sortie
}

const RE_LISTE = /^( *)([-*]|\d{1,9}\.) +(\S.*)$/
const RE_TITRE = /^(#{1,3}) +(\S.*)$/
const RE_LANGAGE = /^[\w+#.-]{0,20}$/

/** Construit les listes (avec imbrication par indentation) à partir de lignes déjà reconnues. */
function construireListes(lignes) {
  const racine = []
  const pile = [] // { indent, liste }
  for (const { indent, marque, texte } of lignes) {
    const ordonnee = /\d/.test(marque)
    while (pile.length && indent < pile[pile.length - 1].indent) pile.pop()
    let courant = pile[pile.length - 1]
    if (!courant || indent > courant.indent) {
      const liste = { type: 'liste', ordonnee, debut: ordonnee ? parseInt(marque, 10) : 1, items: [] }
      if (courant && courant.liste.items.length) courant.liste.items[courant.liste.items.length - 1].sousListes.push(liste)
      else racine.push(liste)
      courant = { indent, liste }
      pile.push(courant)
    } else if (courant.liste.ordonnee !== ordonnee && indent === courant.indent) {
      // Changement de type à même niveau : nouvelle liste.
      pile.pop()
      const liste = { type: 'liste', ordonnee, debut: ordonnee ? parseInt(marque, 10) : 1, items: [] }
      const parent = pile[pile.length - 1]
      if (parent && parent.liste.items.length) parent.liste.items[parent.liste.items.length - 1].sousListes.push(liste)
      else racine.push(liste)
      courant = { indent, liste }
      pile.push(courant)
    }
    courant.liste.items.push({ enfants: enLigne(texte), sousListes: [] })
  }
  return racine
}

function blocs(lignes, { citations = true } = {}) {
  const sortie = []
  let para = []
  const viderPara = () => {
    if (!para.length) return
    // Les lignes vides en début et en fin de paragraphe ne comptent pas.
    while (para.length && para[0] === '') para.shift()
    while (para.length && para[para.length - 1] === '') para.pop()
    if (para.length) sortie.push({ type: 'paragraphe', enfants: enLigne(para.join('\n')) })
    para = []
  }

  let i = 0
  while (i < lignes.length) {
    const ligne = lignes[i]

    // Bloc de code : contenu jamais interprété.
    if (/^ *```/.test(ligne)) {
      const reste = ligne.replace(/^ *```/, '')
      const mono = reste.indexOf('```')
      if (mono > 0) {
        viderPara()
        sortie.push({ type: 'bloc-code', langage: '', texte: reste.slice(0, mono) })
        const apres = reste.slice(mono + 3)
        i++
        if (apres.trim()) lignes.splice(i, 0, apres)
        continue
      }
      let fin = -1
      for (let k = i + 1; k < lignes.length; k++) {
        if (lignes[k].includes('```')) { fin = k; break }
      }
      if (fin !== -1 && RE_LANGAGE.test(reste.trim())) {
        viderPara()
        const corps = lignes.slice(i + 1, fin)
        const dernier = lignes[fin]
        const avant = dernier.slice(0, dernier.indexOf('```'))
        const apres = dernier.slice(dernier.indexOf('```') + 3)
        if (avant !== '') corps.push(avant)
        sortie.push({ type: 'bloc-code', langage: reste.trim(), texte: corps.join('\n') })
        i = fin + 1
        if (apres.trim()) lignes.splice(i, 0, apres)
        continue
      }
    }

    if (citations && /^>>> ?/.test(ligne)) {
      viderPara()
      const reste = [ligne.replace(/^>>> ?/, ''), ...lignes.slice(i + 1)]
      sortie.push({ type: 'citation', enfants: blocs(reste, { citations: false }) })
      break
    }
    if (citations && /^> /.test(ligne)) {
      viderPara()
      const interne = []
      while (i < lignes.length && /^> /.test(lignes[i])) interne.push(lignes[i++].slice(2))
      sortie.push({ type: 'citation', enfants: blocs(interne, { citations: false }) })
      continue
    }

    let m
    if ((m = RE_TITRE.exec(ligne))) {
      viderPara()
      sortie.push({ type: 'titre', niveau: m[1].length, enfants: enLigne(m[2]) })
      i++; continue
    }
    if (/^-# +\S/.test(ligne)) {
      viderPara()
      sortie.push({ type: 'petit', enfants: enLigne(ligne.replace(/^-# +/, '')) })
      i++; continue
    }
    if (RE_LISTE.test(ligne)) {
      viderPara()
      const items = []
      while (i < lignes.length && (m = RE_LISTE.exec(lignes[i]))) {
        items.push({ indent: m[1].length, marque: m[2], texte: m[3] })
        i++
      }
      sortie.push(...construireListes(items))
      continue
    }

    para.push(ligne)
    i++
  }
  viderPara()
  return sortie
}

/**
 * Analyse « en ligne seulement » (titre d'embed, nom de champ) : renvoie des jetons EN LIGNE, sans bloc.
 * Pas de titre #, de liste, de citation ni de bloc de code ; pas de lien ni de spoiler (ils restent écrits tels quels).
 */
export function analyserEnLigne(source) {
  return enLigne(String(source ?? '').replace(/\r\n?/g, '\n'), OPTIONS_LIGNE)
}

/** Analyse un message complet. Toujours un tableau (vide si le texte est vide). */
export function analyser(source) {
  const texte = String(source ?? '').replace(/\r\n?/g, '\n')
  if (texte.trim() === '') return []
  return blocs(texte.split('\n'))
}
