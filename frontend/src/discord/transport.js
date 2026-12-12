/*
 * Transport vers Discord : le navigateur parle directement à discord.com (architecture §12, plan B non activé).
 * Aucune clé ni cookie : credentials 'omit', referrerPolicy 'no-referrer'.
 *
 * SÉCURITÉ : le lien contient un jeton secret. Rien ici ne l'écrit dans la console, dans un message
 * d'erreur ni dans le stockage ; le texte renvoyé par Discord est expurgé du jeton avant affichage.
 */
import { construireEmbeds, embedEstVide } from './embeds.js'
import { MESSAGE_FICHIERS_LOURDS, attachements } from './fichiers.js'
import { MESSAGE_LIEN_INVALIDE, analyserLien, secondes, urlAvatarWebhook, validerAvatar, validerNom } from './webhook.js'

const OPTIONS = Object.freeze({ credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'cors', cache: 'no-store' })
const ATTENTE_PAR_DEFAUT = 5

async function lireJson(rep) {
  try {
    return await rep.json()
  } catch {
    return null
  }
}

/** Secondes d'attente demandées par Discord (retry_after du corps, sinon en-tête Retry-After). */
function attenteDemandee(corps, rep) {
  let n = Number(corps && corps.retry_after)
  if (!(n > 0)) n = Number(rep.headers && rep.headers.get && rep.headers.get('retry-after'))
  return n > 0 ? Math.ceil(n) : ATTENTE_PAR_DEFAUT
}

/**
 * Vérifie un webhook (GET). Renvoie { ok: true, nom, avatar } ou
 * { ok: false, erreur: 'supprime' | 'limite' | 'reseau' | 'annule', attente? }.
 */
export async function verifierWebhook(lien, { signal, fetch: f = globalThis.fetch } = {}) {
  const a = typeof lien === 'string' ? analyserLien(lien) : lien
  if (!a || !a.ok) return { ok: false, erreur: 'format' }
  try {
    const rep = await f(a.url, { ...OPTIONS, method: 'GET', headers: { Accept: 'application/json' }, signal })
    if (rep.status === 401 || rep.status === 404) return { ok: false, erreur: 'supprime' }
    if (rep.status === 429) return { ok: false, erreur: 'limite', attente: attenteDemandee(await lireJson(rep), rep) }
    if (!rep.ok) return { ok: false, erreur: 'reseau' }
    const d = await lireJson(rep)
    if (!d || typeof d !== 'object') return { ok: false, erreur: 'reseau' }
    const nom = typeof d.name === 'string' && d.name.trim() ? d.name.trim() : 'Webhook'
    const hash = typeof d.avatar === 'string' && /^[A-Za-z0-9_]+$/.test(d.avatar) ? d.avatar : null
    return { ok: true, nom, avatar: urlAvatarWebhook(typeof d.id === 'string' && /^\d+$/.test(d.id) ? d.id : a.id, hash) }
  } catch (e) {
    if (signal && signal.aborted) return { ok: false, erreur: 'annule' }
    return { ok: false, erreur: 'reseau' }
  }
}

/** Corps JSON envoyé : nom et avatar seulement s'ils sont personnalisés, embeds au format Discord ; mentions notifiantes seulement si `proteger` est faux. */
export function construireCorps({ content = '', username = '', avatar_url = '', embeds = [], proteger = true } = {}) {
  const corps = { content }
  const nom = validerNom(username)
  if (nom.perso && nom.ok) corps.username = nom.nom
  const avatar = validerAvatar(avatar_url)
  if (avatar.perso && avatar.ok) corps.avatar_url = avatar.url
  const liste = construireEmbeds(embeds)
  if (liste.length) corps.embeds = liste
  corps.allowed_mentions = proteger === false ? { parse: ['users', 'roles', 'everyone'] } : { parse: [] }
  return corps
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

const fichiersJoints = (message) => (message && Array.isArray(message.fichiers) ? message.fichiers : [])

/** Erreur 400 de Discord sur la taille de la requête (code 40005, « Request entity too large »). */
function tropLourd(corps) {
  return !!corps && (corps.code === 40005 || /too large/i.test(String(corps.message || '')))
}

/**
 * En-têtes et corps de la requête. Sans fichier : JSON. Avec fichiers : FormData (`payload_json` + `files[i]`),
 * SANS en-tête Content-Type : le navigateur le fixe lui-même, avec la frontière multipart.
 */
function requete(message) {
  const corps = construireCorps(message)
  const fichiers = fichiersJoints(message)
  if (fichiers.length === 0) {
    return { headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(corps) }
  }
  corps.attachments = attachements(fichiers)
  const donnees = new FormData()
  donnees.append('payload_json', JSON.stringify(corps))
  fichiers.forEach((x, i) => donnees.append(`files[${i}]`, x.file, x.nom))
  return { headers: { Accept: 'application/json' }, body: donnees }
}

/**
 * Envoie le message (POST ?wait=true). Renvoie { ok: true } ou
 * { ok: false, erreur: 'refuse' | 'supprime' | 'lourd' | 'limite' | 'reseau' | 'autre', detail?, attente?, code? }.
 */
export async function envoyerMessage(lien, message, { fetch: f = globalThis.fetch, signal } = {}) {
  const a = typeof lien === 'string' ? analyserLien(lien) : lien
  if (!a || !a.ok) return { ok: false, erreur: 'format' }
  const avecFichiers = fichiersJoints(message).length > 0
  try {
    const rep = await f(a.url + '?wait=true', { ...OPTIONS, method: 'POST', ...requete(message), signal })
    if (rep.ok) return { ok: true }
    if (rep.status === 401 || rep.status === 404) return { ok: false, erreur: 'supprime' }
    if (rep.status === 413) return { ok: false, erreur: 'lourd', fichiers: avecFichiers }
    const corps = await lireJson(rep)
    if (rep.status === 429) return { ok: false, erreur: 'limite', attente: attenteDemandee(corps, rep) }
    if (rep.status === 400 && avecFichiers && tropLourd(corps)) return { ok: false, erreur: 'lourd', fichiers: true }
    if (rep.status === 400) return { ok: false, erreur: 'refuse', detail: premierMessageDiscord(corps, a.token), lieu: lieuErreurDiscord(corps, message && message.embeds) }
    return { ok: false, erreur: 'autre', code: rep.status }
  } catch {
    return { ok: false, erreur: 'reseau' }
  }
}

/**
 * Message d'interface d'un résultat d'envoi : { role, niveau ('ok' | 'er' | 'wa'), icone, titre, texte, reessayer }.
 * `titre` s'affiche en gras avant `texte`. Le détail Discord (en anglais) est précédé d'une phrase
 * française qui dit quoi faire ; il est affiché tel quel, comme du texte (jamais du HTML).
 */
export function messageEnvoi(res) {
  if (res.ok) return { role: 'status', niveau: 'ok', icone: '✔', titre: 'Message envoyé', texte: '', reessayer: false }
  switch (res.erreur) {
    case 'refuse':
      return {
        role: 'alert', niveau: 'er', icone: '✖', titre: 'Envoi impossible.',
        texte: 'Discord a refusé le message. Vérifiez le texte, le nom, l’avatar et les embeds, puis réessayez.' +
          (res.lieu ? ' Le problème se trouve dans ' + res.lieu + '.' : '') +
          (res.detail ? ' Détail donné par Discord : ' + res.detail : ''),
        reessayer: false,
      }
    case 'supprime':
      return { role: 'alert', niveau: 'er', icone: '✖', titre: 'Envoi impossible.', texte: 'Ce webhook n’existe plus : il a peut-être été supprimé dans Discord. Vérifiez le lien.', reessayer: false }
    case 'lourd':
      if (res.fichiers) return { role: 'alert', niveau: 'wa', icone: '⚠', ...MESSAGE_FICHIERS_LOURDS, reessayer: false }
      return { role: 'alert', niveau: 'wa', icone: '⚠', titre: 'Message trop lourd.', texte: 'Discord refuse un envoi de cette taille. Réduisez le message, puis réessayez.', reessayer: false }
    case 'limite':
      return { role: 'alert', niveau: 'wa', icone: '⚠', titre: 'Trop d’envois d’affilée.', texte: `Réessayez dans ${secondes(res.attente)} : votre message est conservé.`, reessayer: true }
    case 'format':
      return { role: 'alert', niveau: 'er', icone: '✖', titre: 'Lien refusé.', texte: MESSAGE_LIEN_INVALIDE, reessayer: false }
    case 'autre':
      return { role: 'alert', niveau: 'er', icone: '✖', titre: 'Discord a répondu par une erreur.', texte: `Code ${res.code}. Réessayez dans un instant : votre message est conservé.`, reessayer: true }
    default:
      return { role: 'alert', niveau: 'er', icone: '✖', titre: 'Discord ne répond pas.', texte: 'Vérifiez votre connexion, puis réessayez. Votre message est toujours dans l’éditeur.', reessayer: true }
  }
}
