/*
 * Client de l'API du site (architecture §17.10.3).
 * - Adresses toujours relatives : « api/index.php?route=… » (racine de domaine ou sous-dossier).
 * - Jeton CSRF gardé en mémoire seulement, renvoyé dans X-CSRF-Token sur les POST.
 * - Jamais de journal du corps des requêtes ni des réponses (mots de passe, liens).
 * Résultat : { ok: true, statut, donnees } ou { ok: false, statut, code, message, details }.
 */

export const MESSAGE_RESEAU = 'Le site ne répond pas. Vérifiez votre connexion, puis réessayez.'
export const MESSAGE_AUTRE_COMPTE = 'Un autre compte s’est connecté sur ce navigateur. Votre action n’a pas été faite.'
export const MESSAGE_SESSION_PERDUE = 'Votre session a pris fin. Reconnectez-vous.'
export const MESSAGE_GENERIQUE = 'Une erreur est survenue. Réessayez dans un instant.'

const BASE = 'api/index.php'

let jeton = null
let fetchApi = null
let surSessionFinie = null
let surJeton = null

/** Jeton CSRF courant (null sans session). */
export function utiliserJeton(valeur) {
  jeton = valeur || null
}

/** Remplace fetch (tests). */
export function utiliserFetchApi(f) {
  fetchApi = f || null
}

/** Fonction appelée à chaque 401 (session finie) : compte.js y oublie l'état du compte. */
export function surNonAuthentifie(fn) {
  surSessionFinie = fn || null
}

/** Fonction appelée quand le client a rechargé « moi » pour renouveler le jeton. */
export function surRechargementMoi(fn) {
  surJeton = fn || null
}

export function adresse(route, params) {
  let url = `${BASE}?route=${encodeURIComponent(route)}`
  if (params) {
    const extra = new URLSearchParams(params).toString()
    if (extra) url += `&${extra}`
  }
  return url
}

async function envoyer(route, { methode, corps, params, brut }) {
  const f = fetchApi || globalThis.fetch
  const entetes = { Accept: 'application/json' }
  const options = { method: methode, headers: entetes, credentials: 'same-origin', cache: 'no-store' }
  if (methode === 'POST') {
    entetes['Content-Type'] = 'application/json'
    if (jeton) entetes['X-CSRF-Token'] = jeton
    options.body = JSON.stringify(corps ?? {})
  }
  let rep
  try {
    rep = await f(adresse(route, params), options)
  } catch {
    return { ok: false, statut: 0, code: 'network', message: MESSAGE_RESEAU, details: {} }
  }
  if (rep.ok && brut) {
    try {
      return { ok: true, statut: rep.status, donnees: await rep.blob(), reponse: rep }
    } catch {
      return { ok: false, statut: 0, code: 'network', message: MESSAGE_RESEAU, details: {} }
    }
  }
  let json = null
  try {
    json = await rep.json()
  } catch {
    json = null
  }
  if (rep.ok && json && json.ok) return { ok: true, statut: rep.status, donnees: json.data }
  const err = json && json.error && typeof json.error === 'object' ? json.error : {}
  const { code, message, ...details } = err
  return {
    ok: false,
    statut: rep.status,
    code: typeof code === 'string' ? code : 'unknown',
    message: typeof message === 'string' && message ? message : MESSAGE_GENERIQUE,
    details,
  }
}

/**
 * Appelle une route. `brut: true` renvoie le corps en Blob (export). Sur 403 csrf_failed : recharge « moi »,
 * puis rejoue UNE fois. Sur 401 « not_authenticated » (session finie, pas un mauvais mot de passe) : prévient compte.js.
 */
export async function appelApi(route, { methode = 'GET', corps, params, brut = false } = {}) {
  let res = await envoyer(route, { methode, corps, params, brut })
  if (!res.ok && res.statut === 403 && res.code === 'csrf_failed' && route !== 'moi') {
    const moi = await envoyer('moi', { methode: 'GET' })
    if (moi.ok && moi.donnees) {
      jeton = moi.donnees.csrf_token || null
      const verdict = surJeton ? surJeton(moi.donnees) : 'meme'
      if (verdict === 'autre') {
        return { ok: false, statut: 409, code: 'account_changed', message: MESSAGE_AUTRE_COMPTE, details: {} }
      }
      if (verdict === 'anonyme') {
        return { ok: false, statut: 401, code: 'not_authenticated', message: MESSAGE_SESSION_PERDUE, details: {} }
      }
      if (jeton) res = await envoyer(route, { methode, corps, params, brut })
    }
  }
  if (!res.ok && res.statut === 401 && res.code === 'not_authenticated' && surSessionFinie) surSessionFinie(res)
  return res
}
