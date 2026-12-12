/*
 * Assistants sans code (cahier §3) : mentions et dates dynamiques. Fonctions PURES, sans DOM.
 * Les bornes des identifiants viennent de limits.js.
 */
import { LIMITES } from './limits.js'

/** Types de mention proposés : `code` est la valeur du select, `libelle` ce qu'on affiche. */
export const TYPES_MENTION = Object.freeze(
  [['role', 'Rôle'], ['membre', 'Membre'], ['salon', 'Salon']].map(([code, libelle]) => Object.freeze({ code, libelle })),
)

/** Expression d'un identifiant valide (bornes de limits.js). */
export const MOTIF_IDENTIFIANT = `\\d{${LIMITES.identifiantMin},${LIMITES.identifiantMax}}`
const RE_IDENTIFIANT = new RegExp(`^${MOTIF_IDENTIFIANT}$`)

/** Valide l'identifiant saisi. Renvoie { ok, id, erreur } (espaces autour ignorés). */
export function validerIdentifiant(saisie) {
  const id = String(saisie ?? '').trim()
  if (RE_IDENTIFIANT.test(id)) return { ok: true, id, erreur: '' }
  return {
    ok: false,
    id,
    erreur: id === ''
      ? `Saisissez l’identifiant : ${LIMITES.identifiantMin} à ${LIMITES.identifiantMax} chiffres.`
      : `L’identifiant doit contenir uniquement des chiffres, de ${LIMITES.identifiantMin} à ${LIMITES.identifiantMax} (ici : ${[...id].length} caractères). Voir « Comment trouver l’identifiant ? ».`,
  }
}

/** Texte de la mention : <@&id> (rôle), <@id> (membre), <#id> (salon). null si le type ou l'identifiant est faux. */
export function texteMention(type, saisie) {
  const v = validerIdentifiant(saisie)
  if (!v.ok) return null
  if (type === 'role') return `<@&${v.id}>`
  if (type === 'membre') return `<@${v.id}>`
  if (type === 'salon') return `<#${v.id}>`
  return null
}

/** Styles de date : `code` est la lettre de Discord. */
export const STYLES_DATE = Object.freeze(
  [
    ['R', 'Dans combien de temps'],
    ['f', 'Date et heure'],
    ['F', 'Avec le jour'],
    ['D', 'Date seule'],
    ['t', 'Heure seule'],
  ].map(([code, libelle]) => Object.freeze({ code, libelle })),
)

/** Secondes Unix d'une valeur de datetime-local (heure locale de l'appareil), ou null si vide ou invalide. */
export function secondesDepuis(valeur) {
  if (typeof valeur !== 'string' || valeur.trim() === '') return null
  const ms = new Date(valeur).getTime()
  return Number.isNaN(ms) ? null : Math.floor(ms / 1000)
}

/** Texte de la date : <t:SECONDES:STYLE>. null sans date valide. */
export function texteDate(valeur, style) {
  const s = secondesDepuis(valeur)
  if (s === null || !STYLES_DATE.some((x) => x.code === style)) return null
  return `<t:${s}:${style}>`
}

const FORMATS = {
  t: { timeStyle: 'short' },
  T: { timeStyle: 'medium' },
  d: { dateStyle: 'short' },
  D: { dateStyle: 'long' },
  f: { dateStyle: 'long', timeStyle: 'short' },
  F: { dateStyle: 'full', timeStyle: 'short' },
}

/** « dans 7 jours », « il y a 2 heures », « maintenant ». */
function relatif(secondes, maintenant) {
  const n = secondes - Math.floor(new Date(maintenant).getTime() / 1000)
  if (n === 0) return new Intl.RelativeTimeFormat('fr', { numeric: 'auto' }).format(0, 'second')
  const a = Math.abs(n)
  const signe = Math.sign(n)
  let valeur, unite
  if (a < 60) [valeur, unite] = [a, 'second']
  else if (a < 3600) [valeur, unite] = [a / 60, 'minute']
  else if (a < 86400) [valeur, unite] = [a / 3600, 'hour']
  else if (a < 86400 * 30) [valeur, unite] = [a / 86400, 'day']
  else if (a < 86400 * 365) [valeur, unite] = [a / (86400 * 30.4375), 'month']
  else [valeur, unite] = [a / (86400 * 365.25), 'year']
  return new Intl.RelativeTimeFormat('fr').format(signe * Math.round(valeur), unite)
}

/**
 * Date Discord en français (Intl). `style` ∈ t T d D f F R ; `maintenant` et `fuseau` sont injectables pour les tests.
 * Renvoie '' si la date est invalide.
 */
export function formaterDateDiscord(secondes, style = 'f', { maintenant = new Date(), fuseau } = {}) {
  const d = new Date(Number(secondes) * 1000)
  if (Number.isNaN(d.getTime())) return ''
  try {
    if (style === 'R') return relatif(Number(secondes), maintenant)
    const f = FORMATS[style]
    if (!f) return ''
    return new Intl.DateTimeFormat('fr-FR', fuseau ? { ...f, timeZone: fuseau } : f).format(d)
  } catch {
    return ''
  }
}

/** Les 4 derniers chiffres, tels qu'on les montre dans l'aperçu : « …1234 ». */
export const finIdentifiant = (id) => '…' + String(id).slice(-4)

/** Vrai si le texte contient @everyone ou @here (mot entier). */
export function contientMentionGenerale(texte) {
  return /(^|[^\w@])@(everyone|here)(?!\w)/.test(String(texte ?? ''))
}
