/*
 * Aides communes aux réponses de Discord (architecture §18.6.1) : options de requête, lecture JSON,
 * attente demandée, premier message d'erreur et lieu de l'erreur. Module pur : aucun réseau ici.
 * Déplacées de transport.js, qui les réexporte sous les mêmes noms.
 */
import { embedEstVide } from './embeds.js'

export const OPTIONS = Object.freeze({ credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'cors', cache: 'no-store' })
const ATTENTE_PAR_DEFAUT = 5

export async function lireJson(rep) {
  try {
    return await rep.json()
  } catch {
    return null
  }
}

/** Secondes d'attente demandées par Discord (retry_after du corps, sinon en-tête Retry-After). */
export function attenteDemandee(corps, rep) {
  let n = Number(corps && corps.retry_after)
  if (!(n > 0)) n = Number(rep.headers && rep.headers.get && rep.headers.get('retry-after'))
  return n > 0 ? Math.ceil(n) : ATTENTE_PAR_DEFAUT
}

/** Premier message d'erreur renvoyé par Discord (erreurs de champs, sinon message général), ou ''. */
export function premierMessageDiscord(corps, jeton = '') {
  const cherche = (o, profondeur = 0) => {
    if (!o || typeof o !== 'object' || profondeur > 8) return ''
    if (Array.isArray(o._errors) && o._errors[0] && typeof o._errors[0].message === 'string') return o._errors[0].message
    for (const v of Object.values(o)) {
      const r = cherche(v, profondeur + 1)
      if (r) return r
    }
    return ''
  }
  let texte = cherche(corps && corps.errors) || (corps && typeof corps.message === 'string' ? corps.message : '')
  if (jeton) texte = texte.split(jeton).join('…')
  return texte.slice(0, 300)
}

const NOMS_CHAMPS = {
  title: 'le titre', description: 'la description', url: 'l’adresse du titre', color: 'la couleur', timestamp: 'la date',
  author: 'l’auteur', footer: 'le pied', image: 'l’image', thumbnail: 'la miniature', name: 'le nom', value: 'la valeur',
  text: 'le texte', icon_url: 'l’icône',
}

/**
 * Où Discord a trouvé le problème, en français (« l’embed 2, champ 1, la valeur »), ou ''.
 * `embeds` : les embeds de l'éditeur ; Discord compte sans les embeds vides, on retrouve le rang affiché.
 */
export function lieuErreurDiscord(corps, embeds = []) {
  const e = corps && corps.errors
  if (!e || typeof e !== 'object' || !e.embeds || typeof e.embeds !== 'object') return ''
  const rangs = []
  embeds.forEach((x, i) => { if (!embedEstVide(x)) rangs.push(i) })
  const cle = Object.keys(e.embeds).find((k) => /^\d+$/.test(k))
  if (cle === undefined) return 'dans les embeds'
  const parts = ['l’embed ' + ((rangs[Number(cle)] ?? Number(cle)) + 1)]
  let o = e.embeds[cle]
  for (let n = 0; o && typeof o === 'object' && n < 4; n++) {
    const k = Object.keys(o).find((x) => x !== '_errors')
    if (k === undefined) break
    if (k !== 'fields') parts.push(/^\d+$/.test(k) ? 'champ ' + (Number(k) + 1) : NOMS_CHAMPS[k] || 'un réglage')
    o = o[k]
  }
  return parts.join(', ')
}

