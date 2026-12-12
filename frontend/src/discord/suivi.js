/*
 * Messages suivis : lecture et modification directement depuis le navigateur (architecture §18.6).
 * Ce module est le SEUL à parler à Discord pour un message suivi. Il n'écrit que deux méthodes HTTP :
 * lire et modifier. Il n'y a ici ni envoi de nouveau message, ni suppression, et il n'importe rien
 * du module d'envoi.
 *
 * SÉCURITÉ : le lien du webhook contient un jeton secret. Il n'apparaît dans aucun message d'erreur ni
 * dans la console ; le détail renvoyé par Discord est expurgé du jeton avant d'être gardé.
 */
import { analyserLien, secondes } from './webhook.js'
import { identifiantValide } from './lienMessage.js'
import { OPTIONS, attenteDemandee, lieuErreurDiscord, lireJson, premierMessageDiscord } from './reponsesDiscord.js'

export const ADRESSE_API = 'https://discord.com/api/v10'

/** Bit « composants v2 » : mise en page que l'éditeur ne sait pas reproduire. */
const DRAPEAU_COMPOSANTS_V2 = 32768

/** Adresse d'un webhook, d'un de ses messages, avec `thread_id` construit par URLSearchParams. */
export function adresseMessage(a, messageId, threadId) {
  let url = `${ADRESSE_API}/webhooks/${a.id}/${a.token}/messages/${messageId}`
  if (threadId) url += `?${new URLSearchParams({ thread_id: threadId })}`
  return url
}

const simple = (o) => !!o && typeof o === 'object' && !Array.isArray(o)

/** Copie de `o` réduite aux `cles` dont la valeur est une chaîne (ou un booléen pour `inline`). */
function garder(o, cles) {
  const r = {}
  if (!simple(o)) return r
  for (const k of cles) if (typeof o[k] === 'string' || (k === 'inline' && typeof o[k] === 'boolean')) r[k] = o[k]
  return r
}

/**
 * Un embed au format Discord, réduit aux champs qu'un webhook peut écrire (liste blanche, docs/securite.md § 11) :
 * aucune autre clé, à aucune profondeur, ne peut partir dans le PATCH.
 */
function embedPermis(e) {
  const o = garder(e, ['title', 'description', 'url', 'timestamp'])
  if (Number.isInteger(e.color)) o.color = e.color
  for (const [cle, champs] of [['author', ['name', 'url', 'icon_url']], ['footer', ['text', 'icon_url']], ['image', ['url']], ['thumbnail', ['url']]]) {
    const s = garder(e[cle], champs)
    if (Object.keys(s).length) o[cle] = s
  }
  if (Array.isArray(e.fields)) o.fields = e.fields.filter(simple).map((f) => garder(f, ['name', 'value', 'inline']))
  return o
}

/** Corps du PATCH : exactement content, embeds, allowed_mentions. Tout autre champ est écarté, y compris dans les embeds. */
export function corpsModification(corps) {
  const c = simple(corps) ? corps : {}
  return {
    content: typeof c.content === 'string' ? c.content : '',
    embeds: Array.isArray(c.embeds) ? c.embeds.filter(simple).map(embedPermis) : [],
    allowed_mentions: { parse: [] },
  }
}

function lienValide(lien) {
  const a = typeof lien === 'string' ? analyserLien(lien) : lien
  return a && a.ok ? a : null
}

/** Classe une réponse en erreur ; `thread` = un fil était demandé. */
async function classer(rep, { a, thread, saisie, embeds }) {
  const corps = await lireJson(rep)
  const code = corps && typeof corps.code === 'number' ? corps.code : 0
  const s = rep.status
  if (s === 429) return { ok: false, erreur: 'limite', attente: attenteDemandee(corps, rep) }
  if (s === 401 || (s === 404 && code === 10015)) return { ok: false, erreur: 'webhookSupprime' }
  if (code === 50083) return { ok: false, erreur: 'filArchive' }
  if (code === 50005 || code === 20012) return { ok: false, erreur: 'autreAuteur' }
  if (s === 404 && code === 10008) {
    return { ok: false, erreur: thread || saisie === 'lien' ? 'introuvablePourCeWebhook' : 'introuvable' }
  }
  if (code === 10003 || (thread && (s === 404 || (s === 403 && code === 50001)))) return { ok: false, erreur: 'fil' }
  if (s === 400 && corps && corps.errors && typeof corps.errors === 'object' && corps.errors.thread_id) return { ok: false, erreur: 'fil' }
  if (s === 400 && thread && code !== 50035) return { ok: false, erreur: 'fil' }
  if (s === 400) {
    return { ok: false, erreur: 'refuse', detail: premierMessageDiscord(corps, a.token), lieu: lieuErreurDiscord(corps, embeds) }
  }
  if (s === 404) return { ok: false, erreur: thread || saisie === 'lien' ? 'introuvablePourCeWebhook' : 'introuvable' }
  return { ok: false, erreur: 'autre', code: s }
}

async function appeler(f, url, options, signal) {
  try {
    return { rep: await f(url, { ...OPTIONS, ...options, signal }) }
  } catch {
    return { echec: signal && signal.aborted ? 'annule' : 'reseau' }
  }
}

/**
 * Lit le webhook (nom, avatar, salon, serveur).
 * → { ok: true, id, nom, avatar, salonId, serveurId } ou { ok: false, erreur: 'format' | 'webhookSupprime' | 'limite' | 'reseau' | 'annule' | 'autre' }
 */
export async function lireWebhookSuivi(lien, { signal, fetch: f = globalThis.fetch } = {}) {
  const a = lienValide(lien)
  if (!a) return { ok: false, erreur: 'format' }
  const r = await appeler(f, `${ADRESSE_API}/webhooks/${a.id}/${a.token}`, { method: 'GET', headers: { Accept: 'application/json' } }, signal)
  if (r.echec) return { ok: false, erreur: r.echec }
  const rep = r.rep
  if (!rep.ok) {
    if (rep.status === 401 || rep.status === 404) return { ok: false, erreur: 'webhookSupprime' }
    if (rep.status === 429) return { ok: false, erreur: 'limite', attente: attenteDemandee(await lireJson(rep), rep) }
    return { ok: false, erreur: 'autre', code: rep.status }
  }
  const d = await lireJson(rep)
  if (!d || typeof d !== 'object') return { ok: false, erreur: 'reseau' }
  const chiffres = (v) => (typeof v === 'string' && /^\d{1,20}$/.test(v) ? v : null)
  return {
    ok: true,
    id: chiffres(d.id) || a.id,
    nom: typeof d.name === 'string' && d.name.trim() ? d.name.trim() : 'Webhook',
    avatar: typeof d.avatar === 'string' && /^[A-Za-z0-9_]+$/.test(d.avatar) ? d.avatar : null,
    salonId: chiffres(d.channel_id),
    serveurId: chiffres(d.guild_id),
  }
}

function refusIdentifiants(messageId, threadId) {
  if (!identifiantValide(messageId)) return { ok: false, erreur: 'format' }
  if (threadId !== null && threadId !== undefined && threadId !== '' && !identifiantValide(threadId)) return { ok: false, erreur: 'format' }
  return null
}

/**
 * Lit le message tel qu'il est sur Discord (lecture seule).
 * Contrôle que `webhook_id` du message est bien celui du webhook : sinon `autreAuteur`.
 * `saisie` ('lien' | 'identifiant') affine l'erreur « introuvable ».
 */
export async function lireMessageSuivi(lien, { messageId, threadId = null, saisie } = {}, { signal, fetch: f = globalThis.fetch } = {}) {
  const a = lienValide(lien)
  if (!a) return { ok: false, erreur: 'format' }
  const refus = refusIdentifiants(messageId, threadId)
  if (refus) return refus
  const r = await appeler(f, adresseMessage(a, messageId, threadId), { method: 'GET', headers: { Accept: 'application/json' } }, signal)
  if (r.echec) return { ok: false, erreur: r.echec }
  if (!r.rep.ok) return classer(r.rep, { a, thread: !!threadId, saisie })
  const message = await lireJson(r.rep)
  if (!message || typeof message !== 'object' || Array.isArray(message)) return { ok: false, erreur: 'reseau' }
  if (message.webhook_id !== a.id) return { ok: false, erreur: 'autreAuteur' }
  if (typeof message.flags === 'number' && (message.flags & DRAPEAU_COMPOSANTS_V2) !== 0) return { ok: false, erreur: 'nonModifiable' }
  return { ok: true, message }
}

/**
 * Modifie le message (content et embeds seulement ; pièces jointes, nom et avatar restent en place).
 * `etatEmbeds` (facultatif) sert à situer une erreur 400 dans l'éditeur.
 */
export async function modifierMessageSuivi(lien, { messageId, threadId = null } = {}, corps, { signal, fetch: f = globalThis.fetch, etatEmbeds = [] } = {}) {
  const a = lienValide(lien)
  if (!a) return { ok: false, erreur: 'format' }
  const refus = refusIdentifiants(messageId, threadId)
  if (refus) return refus
  const r = await appeler(
    f,
    adresseMessage(a, messageId, threadId),
    { method: 'PATCH', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(corpsModification(corps)) },
    signal,
  )
  if (r.echec) return { ok: false, erreur: r.echec }
  if (!r.rep.ok) return classer(r.rep, { a, thread: !!threadId, embeds: etatEmbeds })
  const message = await lireJson(r.rep)
  return { ok: true, message: message && typeof message === 'object' ? message : null }
}

/* ───────────────────────── Textes (§18.6.3) ───────────────────────── */

const note = (niveau, titre, texte, extra = {}) => ({
  role: 'alert', niveau, icone: niveau === 'wa' ? '⚠' : '✖', titre, texte, reessayer: false, ...extra,
})

/**
 * Texte d'interface d'un résultat : { role, niveau, icone, titre, texte, reessayer }.
 * `contexte` : { phase: 'declaration' | 'ouverture' | 'modification', nom }. Textes fixes : aucune donnée de Discord
 * sauf le détail d'un refus 400, déjà expurgé du jeton.
 */
export function messageSuivi(res, { phase = 'declaration', nom = '' } = {}) {
  if (res && res.ok) return { role: 'status', niveau: 'ok', icone: '✔', titre: 'Message trouvé.', texte: '', reessayer: false }
  const titreNom = `« ${nom} »`
  switch (res && res.erreur) {
    case 'autreAuteur':
      return phase === 'modification'
        ? note('er', 'Modification impossible.', 'Ce message n’existe plus ou n’a pas été posté par ce webhook. Vos changements restent dans cet écran : copiez-les avant de quitter.')
        : note('er', 'Ce message n’a pas été envoyé par ce webhook.', 'Discord ne permet de modifier que les messages postés par le webhook lui-même. Choisissez celui qui l’a posté, ou vérifiez le lien.')
    case 'autreServeur':
      return note('er', 'Ce message n’a pas été envoyé par ce webhook.', 'Le lien mène à un autre serveur Discord que celui de ce webhook. Choisissez le webhook qui a posté le message, ou vérifiez le lien.')
    case 'introuvable':
    case 'introuvablePourCeWebhook':
      if (phase === 'ouverture') {
        return note('er', 'Message introuvable ou supprimé.', `Le message ${titreNom} n’existe plus sur Discord : on ne peut pas le modifier. Vous pouvez le retirer de la liste des messages suivis. Rien n’est supprimé sur Discord.`)
      }
      if (phase === 'modification') {
        return note('er', 'Modification impossible.', 'Ce message n’existe plus ou n’a pas été posté par ce webhook. Vos changements restent dans cet écran : copiez-les avant de quitter.')
      }
      return res.erreur === 'introuvable'
        ? note('er', 'Message introuvable ou supprimé.', 'Vérifiez le lien : le message a peut-être été supprimé dans Discord, ou il se trouve dans un fil. Dans ce cas, collez le lien complet.')
        : note('er', 'Message introuvable pour ce webhook.', 'Il a peut-être été supprimé dans Discord, ou il n’a pas été posté par ce webhook : Discord ne laisse un webhook lire et modifier que ses propres messages. Choisissez le webhook qui l’a posté, ou vérifiez le lien.')
    case 'fil':
      return note('er', 'Fil introuvable.', 'Discord ne trouve pas ce fil ou ce post de forum, ou il n’est pas dans le salon de ce webhook. Vérifiez le lien du message, ou choisissez le webhook du bon salon.')
    case 'webhookSupprime':
      return phase === 'declaration'
        ? note('er', 'Ce webhook n’existe plus.', 'Il a peut-être été supprimé dans Discord. Vérifiez le lien du webhook, ou choisissez-en un autre.')
        : note('er', 'Ce webhook n’existe plus sur Discord.', `Le message ${titreNom} ne peut plus être modifié. Vous pouvez le retirer de la liste : rien n’est supprimé sur Discord.`)
    case 'nonModifiable':
      return note('er', 'Ce message ne peut pas être modifié ici.', 'Il utilise une mise en page Discord récente (composants) que l’éditeur ne sait pas reproduire.')
    case 'refuse':
      return note('er', 'Modification refusée par Discord.',
        'Vérifiez le texte et les embeds, puis réessayez.' +
          (res.lieu ? ` Le problème se trouve dans ${res.lieu}.` : '') +
          (res.detail ? ` Détail donné par Discord : ${res.detail}` : ''))
    case 'filArchive':
      return note('er', 'Ce fil est archivé.', 'Discord n’y accepte plus de modification. Rouvrez le fil dans Discord, puis réessayez. Vos changements sont gardés dans cet écran.')
    case 'limite':
      return note('wa', 'Discord demande de patienter.', `Réessayez dans ${secondes(res.attente)}.`, { reessayer: true })
    case 'format':
      return note('er', 'Lien ou identifiant refusé.', 'Le lien du webhook, l’identifiant du message ou celui du fil n’a pas le bon format.')
    case 'autre':
      return note('er', 'Discord a répondu par une erreur.', `Code ${res.code}. Réessayez dans un instant.`, { reessayer: true })
    default:
      return phase === 'modification'
        ? note('er', 'Discord ne répond pas.', 'La modification n’a pas été faite et le message est resté tel quel. Vos changements sont gardés dans cet écran : réessayez dans un instant.', { reessayer: true })
        : note('er', 'Discord ne répond pas.', 'Vérifiez votre connexion, puis réessayez.', { reessayer: true })
  }
}
