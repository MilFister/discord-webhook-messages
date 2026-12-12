/*
 * Masquage des aperçus de liens (cahier §3) : fonction PURE, appliquée au seul moment de l'envoi.
 * On n'utilise pas le bit 4 (SUPPRESS_EMBEDS) : il cacherait aussi les embeds du message.
 * À la place, les liens du texte sont entourés de chevrons : https://x.fr → <https://x.fr>,
 * [texte](https://x.fr) → [texte](<https://x.fr>). Rien n'est modifié dans le code (bloc ou en ligne),
 * ni dans un lien déjà entre chevrons.
 */

// Bloc de code : ``` … ``` (jusqu'à la fin du texte s'il n'est pas refermé), ou code en ligne : une suite de ` refermée par la même suite.
const RE_CODE = /```[\s\S]*?(?:```|$)|(`+)(?!`)[\s\S]*?[^`]\1(?!`)/g
// 1 : lien déjà entre chevrons ; 2-4 : lien masqué ; 5 : lien brut.
const RE_LIEN = /(<https?:\/\/[^\s>]*>)|(\[[^\]\n]*\]\()(https?:\/\/[^\s()<>]+(?:\([^\s()<>]*\)[^\s()<>]*)*)(\))|(https?:\/\/[^\s<>]+)/gi
const PONCTUATION = '.,;:!?\'"'
const MARQUEURS = '*_~|'

const compter = (t, c) => t.split(c).length - 1

/** Longueur de la fin d'un lien brut à laisser hors des chevrons (ponctuation, marqueurs, « ) » qui ne ferme rien). */
function longueurFin(brut) {
  let fin = brut.length
  while (fin > 0) {
    const c = brut[fin - 1]
    const coeur = brut.slice(0, fin)
    if (PONCTUATION.includes(c) || c === ']') fin--
    else if (c === ')') {
      if (compter(coeur, ')') > compter(coeur, '(')) fin--
      else break
    } else if (MARQUEURS.includes(c)) {
      let debut = fin
      while (debut > 0 && brut[debut - 1] === c) debut--
      // marqueur isolé : il ferme une mise en forme sauf s'il referme un marqueur ouvert dans l'adresse
      if (fin - debut === 1 && compter(brut.slice(0, debut), c) % 2 === 1) break
      fin = debut
    } else break
  }
  return brut.length - fin
}

function chevronnerHorsCode(texte) {
  return texte.replace(RE_LIEN, (tout, deja, debut, url, fin, brut) => {
    if (deja) return tout
    if (url) return `${debut}<${url}>${fin}`
    const n = longueurFin(brut)
    const fin2 = brut.slice(brut.length - n)
    const coeur = brut.slice(0, brut.length - n)
    return coeur ? `<${coeur}>${fin2}` : tout
  })
}

/** Entoure de chevrons les liens du texte, hors code. Le texte d'origine n'est pas modifié (chaîne renvoyée). */
export function masquerApercusLiens(texte) {
  const t = String(texte ?? '')
  let sortie = ''
  let dernier = 0
  for (const m of t.matchAll(RE_CODE)) {
    sortie += chevronnerHorsCode(t.slice(dernier, m.index)) + m[0]
    dernier = m.index + m[0].length
  }
  return sortie + chevronnerHorsCode(t.slice(dernier))
}
