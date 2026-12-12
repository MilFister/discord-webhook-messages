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
const RE_LIEN = /(<https?:\/\/[^\s>]*>)|(\[[^\]\n]*\]\()(https?:\/\/[^\s)]+)(\))|(https?:\/\/[^\s<>]+)/gi
const FIN_PONCTUATION = /[.,;:!?)\]'"*_~|]+$/

function chevronnerHorsCode(texte) {
  return texte.replace(RE_LIEN, (tout, deja, debut, url, fin, brut) => {
    if (deja) return tout
    if (url) return `${debut}<${url}>${fin}`
    const fin2 = (brut.match(FIN_PONCTUATION) || [''])[0]
    const coeur = brut.slice(0, brut.length - fin2.length)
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
