// Bibliothèque du contrôle des contrastes WCAG 2.1 AA (critère 1.4.3 pour le texte, 1.4.11 pour les composants).
// Utilisée par contrastes.test.js ; lit les couleurs dans les feuilles de style réelles, rien n'est recopié.
// Les thèmes sont lus dans :
//   - frontend/src/styles/variables.css  (site : :root, :root[data-theme='dark'], @media sans data-theme) ;
//   - src/Install/views/style.css        (install.php : :root, :has(#th-dark:checked), @media + #th-auto).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export const RACINE = join(import.meta.dirname, '..', '..', '..')
export const FICHIER_VARIABLES = join(RACINE, 'frontend', 'src', 'styles', 'variables.css')
export const FICHIER_INSTALL = join(RACINE, 'src', 'Install', 'views', 'style.css')
export const DOSSIER_STYLES = join(RACINE, 'frontend', 'src', 'styles')

const lire = (f) => readFileSync(f, 'utf8')
const sansCommentaires = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '')

/** Corps du bloc qui suit `selecteur` (sans espaces superflus), ou null. */
export function corpsBloc(css, selecteur) {
  const net = sansCommentaires(css)
  const compact = (s) => s.replace(/\s+/g, ' ')
  const source = compact(net)
  const cherche = compact(selecteur).replace(/\s*\{$/, '')
  for (const variante of [cherche + ' {', cherche + '{']) {
    const i = source.indexOf(variante)
    if (i >= 0) return source.slice(i + variante.length, source.indexOf('}', i))
  }
  return null
}

/** Variables --x: #rrggbb déclarées dans un corps de bloc (couleurs seulement), clés sans « -- », valeurs en minuscules. */
export function variablesCouleur(corps) {
  const v = {}
  for (const m of (corps ?? '').matchAll(/--([a-z0-9-]+)\s*:\s*(#[0-9a-f]{6})\b/gi)) v[m[1]] = m[2].toLowerCase()
  return v
}

/** Les trois façons de choisir le thème sombre du site : le contenu doit être identique. */
export function themesSite() {
  const css = lire(FICHIER_VARIABLES)
  const clair = variablesCouleur(corpsBloc(css, ':root'))
  const sombre = variablesCouleur(corpsBloc(css, ":root[data-theme='dark']"))
  const sombreAuto = variablesCouleur(corpsBloc(css, ':root:not([data-theme])'))
  return { clair, sombre, sombreAuto }
}

/** Thèmes de install.php : clair par défaut, sombre choisi, sombre automatique. */
export function themesInstall() {
  const css = lire(FICHIER_INSTALL)
  const clair = variablesCouleur(corpsBloc(css, ':root'))
  const sombre = variablesCouleur(corpsBloc(css, ':root:has(#th-dark:checked)'))
  const sombreAuto = variablesCouleur(corpsBloc(css, ':root:has(#th-auto:checked)'))
  return { clair, sombre, sombreAuto }
}

// --- Mathématiques WCAG 2.1 ---
const octets = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const lin = (c) => {
  c /= 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
export function luminance(h) {
  const [r, g, b] = octets(h).map(lin)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function rapport(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
/** Rapport tronqué (jamais arrondi) à deux décimales, comme la charte : 4,496 s'affiche 4,49. */
export const tronque = (r) => Math.floor(r * 100) / 100
export const formate = (r) => tronque(r).toFixed(2).replace('.', ',')

/** Couleur de `fg` posée à `alpha` sur `bg` (pour une opacité). */
export function melange(fg, bg, alpha) {
  const a = octets(fg)
  const b = octets(bg)
  return '#' + a.map((c, i) => Math.round(c * alpha + b[i] * (1 - alpha)).toString(16).padStart(2, '0')).join('')
}

/** Couleur de la pastille de l'embed (charte §2.3), lue dans embeds.css : identique dans les deux thèmes. */
export function pastillesEmbed() {
  const css = sansCommentaires(lire(join(DOSSIER_STYLES, 'embeds.css')))
  const p = {}
  for (const m of css.matchAll(/\[data-couleur='([a-z]+)'\]\s*\{\s*--ec:\s*(#[0-9a-f]{6})/gi)) p[m[1]] = m[2].toLowerCase()
  return p
}

/**
 * Paires de la famille « site » : [id, premier plan, arrière-plan, seuil, où c'est utilisé].
 * Les noms sont des variables (sans « -- ») ou une couleur #rrggbb. Seuil 4,5 : texte ; 3 : composant d'interface ou
 * contour de focus ; 0 : décoratif, mesuré mais non soumis au seuil.
 */
export const PAIRES_SITE = [
  // ── Texte courant ──
  ['T01', 'ink', 'bg', 4.5, 'Corps de page'],
  ['T02', 'ink', 'sf', 4.5, 'Cartes, champs, barre du haut, pages légales (.doc)'],
  ['T03', 'ink', 'sf2', 4.5, 'Onglets du sommaire légal, .lnk, .how, thème, en-têtes de tableau légal'],
  ['T04', 'mut', 'bg', 4.5, 'Pied de page .foot et ses liens, .hint, .diff dt, .hello small'],
  ['T05', 'mut', 'sf', 4.5, 'Aides, compteurs, .doc .upd, ::placeholder des champs'],
  ['T06', 'mut', 'sf2', 4.5, 'Onglets inactifs, interrupteur de thème, bouton grisé, choix indisponible'],
  ['T07', 'mut', 'accs', 4.5, 'Aide dans une zone teintée accent'],
  ['T08', 'ink', 'accs', 4.5, 'Option cochée (.opt), survol du sommaire'],
  ['T09', 'mut', 'bads', 4.5, 'Aide à l’intérieur de la zone sensible (.zone .hint, .zone .chk small)'],
  ['T10', 'ink', 'wars', 4.5, 'Texte courant dans un bandeau d’avertissement (.warn)'],
  ['T11', 'mut', 'wars', 4.5, 'Aide dans un bandeau d’avertissement'],
  ['T12', 'mut', 'oks', 4.5, 'Aide dans un bandeau de réussite'],
  // ── Boutons et accents ──
  ['B01', 'onacc', 'acc', 4.5, 'Bouton principal .btn.pri, onglet de bibliothèque actif, étape courante de l’installeur'],
  ['B02', 'acc', 'sf', 4.5, 'Mot « Messages » du logotype, accent en texte sur carte'],
  ['B03', 'acci', 'bg', 4.5, 'Liens .link et .lnkrow sur le fond de page'],
  ['B04', 'acci', 'sf', 4.5, 'Liens .lnkrow, .lien-contact et .link sur carte, pages légales'],
  ['B05', 'acci', 'sf2', 4.5, 'Lien sur un fond de groupe'],
  ['B06', 'acci', 'accs', 4.5, '.btn.yes, .chip, .note.in, .tag.cur, onglet principal courant, avatar'],
  ['B07', 'bad', 'sf', 4.5, '.btn.dng, compteur dépassé, message d’erreur, .zone .btn, .etat .badv'],
  ['B08', 'bad', 'bg', 4.5, 'Message d’erreur sur le fond de page'],
  ['B09', 'ok', 'sf', 4.5, '.etat .good, compteurs conformes'],
  ['B10', 'mut', 'sf2', 4.5, 'Bouton désactivé (aria-disabled, [disabled]) : texte --mut sur fond --sf2'],
  ['B11', 'bad', 'bads', 4.5, 'Bouton « supprimer » ouvert (details.conf[open] > summary)'],
  ['B12', 'acci', 'bads', 4.5, 'Lien dans la zone sensible (.zone .lnk-danger)'],
  // ── Bandeaux ──
  ['N01', 'oki', 'oks', 4.5, '.note.ok, .chip.tag.ok, .okt, .tag.ok, pastille de contrôle réussi'],
  ['N02', 'badi', 'bads', 4.5, '.note.er, .why, .cf, .zone, .chip.er, pastille ✖'],
  ['N03', 'wari', 'wars', 4.5, '.note.wa, .warn, pastille ! d’avertissement'],
  ['N04', 'acci', 'accs', 4.5, '.note.in, .chip'],
  ['N05', 'badi', 'sf', 4.5, 'Titre et texte d’une boîte de confirmation (.dlg .cf sur fond --sf)'],
  ['N06', 'ink', 'sf2', 4.5, '.note par défaut, .okt.non'],
  // ── Interface : focus, bordures, états (3:1, critère 1.4.11) ──
  ['F01', 'foc', 'bg', 3, 'Anneau de focus sur le fond de page'],
  ['F02', 'foc', 'sf', 3, 'Anneau de focus sur une carte, un champ, une barre'],
  ['F03', 'foc', 'sf2', 3, 'Anneau de focus sur un groupe (onglets, thèmes, sommaire légal)'],
  ['F04', 'foc', 'accs', 3, 'Anneau de focus sur une option cochée, un bouton .yes'],
  ['F05', 'foc', 'bads', 3, 'Anneau de focus dans la zone sensible'],
  ['F06', 'foc', 'wars', 3, 'Anneau de focus dans un bandeau d’avertissement'],
  ['F07', 'foc', 'oks', 3, 'Anneau de focus dans un bandeau de réussite'],
  ['U01', 'bd', 'sf', 3, 'Bordure des champs et boutons, case radio vide, piste d’interrupteur éteint'],
  ['U02', 'bd', 'bg', 3, 'Bordure des champs et boutons sur le fond de page, lien « installation »'],
  ['U03', 'bd', 'sf2', 3, 'Bordure d’un bouton grisé ou posé sur un groupe'],
  ['U04', '#ffffff', 'bd', 3, 'Rond blanc d’un interrupteur éteint sur sa piste'],
  ['U05', 'onacc', 'acc', 3, 'Rond d’un interrupteur allumé sur sa piste'],
  ['U06', 'acc', 'sf', 3, 'Interrupteur allumé, radio cochée, bordure d’état sélectionné sur carte'],
  ['U07', 'acc', 'sf2', 3, 'Bordure de l’onglet ou du choix sélectionné face au groupe'],
  ['U08', 'acc', 'accs', 3, 'Radio cochée et bordure sur le fond teinté de l’option choisie (.opt)'],
  ['U09', 'pb', 'bg', 3, 'Bordure 2 px du bouton principal'],
  ['U10', 'acc', 'bg', 3, 'Remplissage du bouton principal face au fond de page'],
  ['U11', 'bad', 'bads', 3, 'Bordure de la zone sensible et de la confirmation'],
  ['U12', 'bad', 'sf', 3, 'Bordure d’un champ en erreur, d’un bouton dangereux, d’un suivi en erreur'],
  ['U13', 'wbd', 'bg', 3, 'Bordure du bloc d’avertissement .warn et de la pastille !'],
  ['U14', 'wbd', 'wars', 3, 'Bordure de la pastille ! sur son fond d’avertissement'],
  ['U15', 'ok', 'oks', 3, 'Bordure de la pastille ✔ sur son fond de réussite'],
  ['U16', 'ok', 'sf2', 3, 'Remplissage de la jauge de limite'],
  ['U17', 'bad', 'sf2', 3, 'Remplissage de la jauge de limite dépassée'],
  // ── Décoratif (mesuré, sans seuil) ──
  ['D01', 'line', 'bg', 0, 'Filets et cartes : décoratifs, l’information ne passe pas par eux'],
  ['D02', 'line', 'sf', 0, 'Filets dans une carte : décoratifs'],
]

/** Paires propres à install.php (mêmes variables, composants locaux de style.css). */
export const PAIRES_INSTALL = [
  ['I01', 'mut', 'bg', 4.5, '.hint, .mock, .foot, numéro d’étape à venir (.st, .nb)'],
  ['I02', 'mut', 'sf', 4.5, '.hint, .ck small, numéro des étapes suivantes (.nb)'],
  ['I03', 'oki', 'oks', 4.5, '.tag.ok, .st.done, .bd.ok, .note.ok'],
  ['I04', 'acci', 'accs', 4.5, '.tag.cur, .note.in'],
  ['I05', 'wari', 'wars', 4.5, '.bd.wa, .tag.wa, .note.wa'],
  ['I06', 'badi', 'bads', 4.5, '.bd.ko, .tag.ko, .note.er'],
  ['I07', 'bad', 'sf', 4.5, '.err, .ck small.red'],
  ['I08', 'acci', 'sf', 4.5, '.ck small a (lien « Ouvrir ce lien »)'],
  ['I09', 'onacc', 'acc', 4.5, '.st.cur (numéro de l’étape courante), .btn.pri'],
  ['I10', 'mut', 'sf2', 4.5, 'Interrupteur de thème (icône), bouton désactivé'],
  ['I11', 'ink', 'sf2', 4.5, '.ro (valeur en lecture seule)'],
  ['I12', 'ok', 'bg', 3, 'Trait d’avancement .bl.done'],
  ['I13', 'bd', 'bg', 3, 'Cercle d’une étape à venir (.st), bordure du bouton de thème'],
  ['I14', 'bd', 'sf', 3, 'Champs, boutons, puces .nb'],
]

/** Aperçu Discord (composant .dc) : reproduit Discord, donc ses couleurs ne sont pas retouchées ; on les mesure seulement. */
export const PAIRES_DISCORD = [
  ['A01', 'd-tx', 'd-bg', 4.5, 'Texte du message'],
  ['A02', 'd-nm', 'd-bg', 4.5, 'Nom d’auteur'],
  ['A03', 'd-ts', 'd-bg', 4.5, 'Horodatage'],
  ['A04', 'd-ln', 'd-bg', 4.5, 'Lien dans le message'],
  ['A05', 'd-tx', 'd-em', 4.5, 'Texte d’embed'],
  ['A06', 'd-nm', 'd-em', 4.5, 'Nom dans l’embed, titre de champ'],
  ['A07', 'd-ln', 'd-em', 4.5, 'Titre à lien d’embed, mots d’un bloc de code'],
  ['A08', 'd-mu', 'd-em', 4.5, 'Pied d’embed'],
  ['A09', 'd-mu', 'd-bg', 4.5, 'Taille de fichier, petit texte'],
  ['A10', 'd-ln', 'd-fi', 4.5, 'Nom du fichier, @mention et #salon'],
  ['A11', 'd-nm', 'd-fi', 4.5, 'Badge APP'],
  ['A12', 'd-tx', 'd-fi', 4.5, 'Code en ligne, dates dynamiques'],
  ['A13', 'd-mu', 'd-fi', 4.5, 'Taille du fichier joint'],
]

/** Résout un nom (variable ou #hex) dans un thème. */
export function valeur(theme, nom) {
  const v = nom.startsWith('#') ? nom : theme[nom]
  if (!v) throw new Error(`Variable --${nom} absente du thème`)
  return v
}

/** Rapport d'une paire dans un thème. */
export const rapportPaire = (theme, [, fg, bg]) => rapport(valeur(theme, fg), valeur(theme, bg))

// --- Lecture des règles CSS (pour les gardes automatiques) ---

/** Liste aplatie des règles : { selecteur, decl: { propriété: valeur }, media }. Les @media sont dépliés. */
export function regles(css, media = '') {
  const net = sansCommentaires(css)
  const out = []
  let i = 0
  while (i < net.length) {
    const ouv = net.indexOf('{', i)
    if (ouv < 0) break
    const entete = net.slice(i, ouv).trim()
    // bloc fermant correspondant
    let prof = 1
    let j = ouv + 1
    while (j < net.length && prof > 0) {
      if (net[j] === '{') prof++
      else if (net[j] === '}') prof--
      j++
    }
    const corps = net.slice(ouv + 1, j - 1)
    if (entete.startsWith('@media') || entete.startsWith('@supports')) out.push(...regles(corps, entete))
    else if (!entete.startsWith('@')) {
      const decl = {}
      for (const d of corps.split(';')) {
        const k = d.indexOf(':')
        if (k > 0) decl[d.slice(0, k).trim()] = d.slice(k + 1).trim()
      }
      out.push({ selecteur: entete.replace(/\s+/g, ' '), decl, media })
    }
    i = j
  }
  return out
}

export function lireFeuille(f) {
  return lire(f)
}
