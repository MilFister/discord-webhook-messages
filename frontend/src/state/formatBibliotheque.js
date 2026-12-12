/* Textes de la bibliothèque : fonctions pures (dates relatives, tailles, nom proposé). */

export const MESSAGE_FICHIERS_NON_ENREGISTRES =
  'Les fichiers joints ne sont pas enregistrés avec un message : il faudra les rajouter au moment de l’envoi.'

/** « 1,8 Ko » (1 Ko = 1 024 octets, une décimale, virgule française). */
export function formaterKo(octets) {
  const ko = Math.max(0, Number(octets) || 0) / 1024
  return `${(Math.round(ko * 10) / 10).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Ko`
}

/** Taille en octets du JSON enregistré (identique à celle du serveur, §17.7.3). */
export function tailleJson(contenu) {
  return new TextEncoder().encode(JSON.stringify(contenu)).length
}

export function libelleEmbeds(n) {
  return n > 0 ? `${n} embed${n > 1 ? 's' : ''}` : 'texte seul'
}

/** « Modifié il y a 2 h », « Modifié hier », « Modifié le 28 nov. ». */
export function dateModification(iso, maintenant = Date.now()) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const minutes = Math.floor((maintenant - d.getTime()) / 60000)
  if (minutes < 1) return 'Modifié à l’instant'
  if (minutes < 60) return `Modifié il y a ${minutes} min`
  if (minutes < 60 * 24 && new Date(maintenant).toDateString() === d.toDateString()) return `Modifié il y a ${Math.floor(minutes / 60)} h`
  const hier = new Date(maintenant)
  hier.setDate(hier.getDate() - 1)
  if (hier.toDateString() === d.toDateString()) return 'Modifié hier'
  const opts = { day: 'numeric', month: 'short', ...(new Date(maintenant).getFullYear() !== d.getFullYear() ? { year: 'numeric' } : {}) }
  return `Modifié le ${d.toLocaleDateString('fr-FR', opts)}`
}

/** « 3 nov. » pour « enregistré le … ». */
export function dateCourte(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

/** Nom proposé : titre du premier embed, sinon 40 premiers caractères du texte, sinon « Message du 12/12/2026 ». */
export function nomPropose(donnees, maintenant = new Date()) {
  const titre = (donnees.embeds || []).map((e) => String((e && e.title) || '').trim()).find((t) => t)
  const texte = String(donnees.content || '').replace(/\s+/g, ' ').trim()
  const brut = titre || [...texte].slice(0, 40).join('')
  if (brut) return [...brut].slice(0, LIMITES_NOM).join('')
  return `Message du ${maintenant.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' })}`
}
const LIMITES_NOM = 80

const deuxChiffres = (n) => String(n).padStart(2, '0')
const heureCourte = (d) => `${deuxChiffres(d.getHours())}:${deuxChiffres(d.getMinutes())}`
const dateComplete = (d) => `${deuxChiffres(d.getDate())}/${deuxChiffres(d.getMonth() + 1)}/${d.getFullYear()}`

/**
 * Dernière vérification d'un message suivi (heure locale) : « aujourd’hui à 09:12 », « hier à 18:40 »,
 * « le 03/12/2026 à 19:05 », et « Jamais vérifié » quand il n'y en a pas (architecture §18.8.1).
 */
export function dateVerification(iso, maintenant = Date.now()) {
  if (iso === null || iso === undefined || iso === '') return 'Jamais vérifié'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Jamais vérifié'
  const ref = new Date(maintenant)
  if (ref.toDateString() === d.toDateString()) return `aujourd’hui à ${heureCourte(d)}`
  const hier = new Date(maintenant)
  hier.setDate(hier.getDate() - 1)
  if (hier.toDateString() === d.toDateString()) return `hier à ${heureCourte(d)}`
  return `le ${dateComplete(d)} à ${heureCourte(d)}`
}

/** « 03/12/2026 à 19:05 » : date d'un message Discord pour l'en-tête de l'aperçu ('' si illisible). */
export function dateMessageDiscord(iso) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${dateComplete(d)} à ${heureCourte(d)}`
}
