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

/*
 * Une adresse est montrée en lien mailto: seulement si elle est « simple » : lettres, chiffres, . _ + - avant le @,
 * puis un nom de domaine. « ? », « & », « = » ou « % » ajouteraient au lien des destinataires cachés (?bcc=…),
 * un objet ou un texte imposés (revue de sécurité v1.0). Même règle que Installer::CONTACT_PATTERN côté serveur.
 */
const ETIQUETTE = '[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?'
const ADRESSE_SIMPLE = new RegExp(`^[A-Za-z0-9._+-]+@${ETIQUETTE}(?:\\.${ETIQUETTE})+$`)

export function adresseValide(adresse) {
  return typeof adresse === 'string' && adresse.length <= 254 && ADRESSE_SIMPLE.test(adresse)
}
