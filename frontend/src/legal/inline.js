/*
 * Analyse du texte légal : **gras**, *italique*, `code` et les variables {{editeur}} et {{contact}}.
 * Résultat : des segments { type, texte?, enfants? }, rendus par TexteLegal.vue avec les balises de Vue
 * (jamais en HTML brut : les valeurs venues de la base restent du texte).
 */
const MOTIF = /\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`|\{\{(editeur|contact)\}\}/g

export function analyser(texte) {
  const segments = []
  let fin = 0
  for (const m of texte.matchAll(MOTIF)) {
    if (m.index > fin) segments.push({ type: 'texte', texte: texte.slice(fin, m.index) })
    if (m[1] !== undefined) segments.push({ type: 'gras', enfants: analyser(m[1]) })
    else if (m[2] !== undefined) segments.push({ type: 'italique', enfants: analyser(m[2]) })
    else if (m[3] !== undefined) segments.push({ type: 'code', texte: m[3] })
    else segments.push({ type: m[4] })
    fin = m.index + m[0].length
  }
  if (fin < texte.length) segments.push({ type: 'texte', texte: texte.slice(fin) })
  return segments
}

/** Une adresse est montrée en lien mailto: seulement si elle a une forme d'e-mail sans caractère douteux. */
export function adresseValide(adresse) {
  return typeof adresse === 'string' && /^[^\s<>"'`,;:\\()[\]]+@[^\s<>"'`,;:\\()[\]]+\.[^\s<>"'`,;:\\()[\]]+$/.test(adresse)
}
