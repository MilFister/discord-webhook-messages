/*
 * Bibliothèque du compte : messages enregistrés et webhooks enregistrés (architecture §17.10.2, §17.10.5, §17.10.6).
 *
 * SÉCURITÉ :
 *  - le contenu envoyé au serveur est celui du brouillon v3 (`{ v: 3, ...donneesBrouillon(message) }`) : jamais
 *    le lien d'un webhook, jamais un fichier joint ;
 *  - un webhook enregistré n'est connu ici que par son nom et sa fin de lien (`hint`, « a1b2 ») : le lien complet
 *    ne passe que par destination.js, en mémoire ;
 *  - `dwm.ouvert` (localStorage) ne contient que { v: 1, id, nom } : ni contenu, ni lien.
 */
import { computed, reactive, watch } from 'vue'
import { appelApi } from '../api/client.js'
import { verifierWebhook } from '../discord/transport.js'
import { MESSAGE_LIEN_INVALIDE, analyserLien, lienTronque, messageVerification } from '../discord/webhook.js'
import { CLE_BROUILLON, effacerBrouillon } from './brouillon.js'
import { compte, surOubliCompte } from './compte.js'
import { choisirManuel, destination } from './destination.js'
import { fichiers } from './fichiers.js'
import { tailleJson } from './formatBibliotheque.js'
import { appliquer, donneesBrouillon, estVide, etatVide, message, reinitialiser, surReinitialisation } from './message.js'
import { webhook } from './webhook.js'

export const CLE_OUVERT = 'dwm.ouvert'
export const NOM_MAX = 80
export const MESSAGE_SESSION_FINIE_MODIFS =
  'Votre session a pris fin. Vos modifications sont gardées sur cet appareil : reconnectez-vous, puis enregistrez-les dans votre bibliothèque.'
export const MESSAGE_COMPTES_INDISPONIBLES_MODIFS =
  'Les comptes sont momentanément indisponibles. Vos modifications sont gardées sur cet appareil : rechargez la page plus tard pour les enregistrer.'

export const bibliotheque = reactive({
  messages: [], // { id, name, embed_count, size_bytes, created_at, updated_at }
  quotaMessages: null, // { used, max }
  webhooks: [], // { id, name, hint, created_at, updated_at } : jamais de lien
  quotaWebhooks: null,
  maxOctets: 0,
  messagesCharges: false,
  webhooksCharges: false,
  ouvert: null, // { id, nom, empreinte } : le message enregistré ouvert dans l'éditeur
  noteIndisponible: false, // vrai : la note de modifications gardées vient d'une indisponibilité, pas d'une fin de session
  noteSession: false, // vrai : la session a pris fin avec des modifications gardées dans l'éditeur
  noteWebhook: null, // { niveau: 'ok' | 'in' | 'wa', texte } : suite d'un « Enregistrer ce webhook »
})

let fetchDiscord = null
/** Remplace le fetch utilisé pour vérifier un webhook auprès de Discord (tests). */
export function utiliserFetchBibliotheque(f) {
  fetchDiscord = f || null
}

// ───── Quotas ─────
export const quotas = computed(() => ({
  messages: bibliotheque.quotaMessages || (compte.quotas && compte.quotas.messages) || null,
  webhooks: bibliotheque.quotaWebhooks || (compte.quotas && compte.quotas.webhooks) || null,
}))
const maxOctets = () => bibliotheque.maxOctets || compte.maxOctets || 65536

// ───── dwm.ouvert ─────
function stockage() {
  try {
    return window.localStorage || null
  } catch {
    return null
  }
}
function ecrireOuvert() {
  try {
    const o = bibliotheque.ouvert
    if (o) stockage()?.setItem(CLE_OUVERT, JSON.stringify({ v: 1, id: o.id, nom: o.nom }))
    else stockage()?.removeItem(CLE_OUVERT)
  } catch {}
}
function lireOuvert() {
  try {
    const d = JSON.parse(stockage()?.getItem(CLE_OUVERT) || 'null')
    if (d && d.v === 1 && Number.isInteger(d.id) && d.id > 0 && typeof d.nom === 'string') return d
  } catch {}
  return null
}
function aBrouillonStocke() {
  try {
    return !!stockage()?.getItem(CLE_BROUILLON)
  } catch {
    return true // dans le doute, on garde
  }
}
function fermerOuvert() {
  bibliotheque.ouvert = null
  ecrireOuvert()
}

// ───── Contenu et empreinte ─────
/** Contenu enregistré : le brouillon v3 seulement. Aucun lien de webhook, aucun fichier. */
export function contenuEnregistrable(etat = message) {
  return { v: 3, ...donneesBrouillon(etat) }
}
export function empreinteDe(etat = message) {
  return JSON.stringify(donneesBrouillon(etat))
}
const empreinteCourante = computed(() => empreinteDe(message))
/** Vrai si l'éditeur diffère du message ouvert tel qu'il est enregistré. */
export const modifie = computed(() => !!bibliotheque.ouvert && empreinteCourante.value !== bibliotheque.ouvert.empreinte)

/** Texte du refus quand le message dépasse la taille permise, ou '' (aucun appel inutile au serveur). */
export function refusTaille(contenu) {
  const octets = tailleJson(contenu)
  if (octets <= maxOctets()) return ''
  return `Ce message pèse ${Math.ceil(octets / 1024)} Ko : un message enregistré pèse ${Math.floor(maxOctets() / 1024)} Ko au maximum. Retirez du texte ou un embed.`
}

const echec = (r) => ({ ok: false, code: r.code, statut: r.statut, message: r.message })

function placerEnTete(m) {
  bibliotheque.messages = [m, ...bibliotheque.messages.filter((x) => x.id !== m.id)]
}
function majQuotaMessages(q) {
  if (q) bibliotheque.quotaMessages = q
}

// ───── Chargements ─────
export async function chargerMessages() {
  const r = await appelApi('messages')
  if (!r.ok) return echec(r)
  bibliotheque.messages = r.donnees.messages || []
  bibliotheque.quotaMessages = r.donnees.quota || null
  if (r.donnees.max_size_bytes) bibliotheque.maxOctets = r.donnees.max_size_bytes
  bibliotheque.messagesCharges = true
  return { ok: true }
}

export async function chargerWebhooks() {
  const r = await appelApi('webhooks')
  if (!r.ok) return echec(r)
  bibliotheque.webhooks = r.donnees.webhooks || []
  bibliotheque.quotaWebhooks = r.donnees.quota || null
  bibliotheque.webhooksCharges = true
  return { ok: true }
}

// ───── Messages enregistrés ─────
/** Faut-il demander confirmation avant de remplacer l'éditeur par ce message ? */
export function faudraConfirmer(id) {
  if (estVide() && fichiers.liste.length === 0) return false
  const o = bibliotheque.ouvert
  if (o && o.id === id && !modifie.value && fichiers.liste.length === 0) return false
  return true
}

// Compteur de génération : incrémenté à chaque « Nouveau message », ouverture ou oubli du compte. Une requête
// qui revient après un de ces événements n'écrit plus dans l'éditeur ni dans « ouvert ».
let generation = 0

/** Charge le message dans l'éditeur (le lien collé et les fichiers sont retirés ; un webhook enregistré choisi est gardé). */
export async function ouvrirMessage(id) {
  const g = ++generation
  const r = await appelApi('message', { params: { id: String(id) } })
  if (g !== generation) return { ok: false, code: 'obsolete', message: 'Cette ouverture a été remplacée par une autre action.' }
  if (!r.ok) {
    if (r.code === 'not_found') chargerMessages()
    return echec(r)
  }
  const m = r.donnees.message
  reinitialiser(message, { conserver: true })
  appliquer(m.content || {})
  bibliotheque.ouvert = { id: m.id, nom: m.name, empreinte: empreinteDe(message) }
  bibliotheque.noteSession = false
  bibliotheque.noteIndisponible = false
  ecrireOuvert()
  return { ok: true, nom: m.name }
}

/** Enregistre les modifications du message ouvert. */
export async function enregistrer() {
  const o = bibliotheque.ouvert
  if (!o) return { ok: false, message: 'Aucun message enregistré n’est ouvert.' }
  const contenu = contenuEnregistrable()
  const trop = refusTaille(contenu)
  if (trop) return { ok: false, code: 'message_too_large', message: trop }
  const empreinte = empreinteDe(message)
  const r = await appelApi('message-modification', { methode: 'POST', corps: { id: o.id, content: contenu } })
  if (!r.ok) {
    if (r.code === 'not_found') {
      fermerOuvert()
      return { ok: false, code: r.code, message: 'Ce message n’existe plus : il a peut-être été supprimé depuis un autre appareil. Vous pouvez l’enregistrer comme nouveau.' }
    }
    return echec(r)
  }
  if (bibliotheque.ouvert && bibliotheque.ouvert.id === o.id) bibliotheque.ouvert.empreinte = empreinte
  placerEnTete(r.donnees.message)
  return { ok: true }
}

/** Enregistre le contenu de l'éditeur comme nouveau message : il devient le message ouvert. */
export async function enregistrerSous(nom) {
  const contenu = contenuEnregistrable()
  const trop = refusTaille(contenu)
  if (trop) return { ok: false, code: 'message_too_large', message: trop }
  const empreinte = empreinteDe(message)
  const g = generation
  const r = await appelApi('message-creation', { methode: 'POST', corps: { name: nom, content: contenu } })
  if (!r.ok) return echec(r)
  const m = r.donnees.message
  if (g !== generation) {
    // « Nouveau message », autre ouverture ou déconnexion pendant la requête : l'éditeur n'est pas lié au message créé.
    if (compte.statut === 'connecte') {
      placerEnTete(m)
      majQuotaMessages(r.donnees.quota)
    }
    return { ok: true, nom: m.name, obsolete: true }
  }
  bibliotheque.ouvert = { id: m.id, nom: m.name, empreinte }
  bibliotheque.noteSession = false
  bibliotheque.noteIndisponible = false
  ecrireOuvert()
  placerEnTete(m)
  majQuotaMessages(r.donnees.quota)
  return { ok: true, nom: m.name }
}

export async function dupliquer(id) {
  const r = await appelApi('message-duplication', { methode: 'POST', corps: { id } })
  if (!r.ok) return echec(r)
  placerEnTete(r.donnees.message)
  majQuotaMessages(r.donnees.quota)
  return { ok: true, nom: r.donnees.message.name }
}

export async function renommerMessage(id, nom) {
  const r = await appelApi('message-renommage', { methode: 'POST', corps: { id, name: nom } })
  if (!r.ok) return echec(r)
  placerEnTete(r.donnees.message)
  if (bibliotheque.ouvert && bibliotheque.ouvert.id === id) {
    bibliotheque.ouvert.nom = r.donnees.message.name
    ecrireOuvert()
  }
  return { ok: true }
}

/** Supprime un message enregistré. S'il était ouvert, l'éditeur garde son contenu mais n'est plus lié à lui. */
export async function supprimerMessage(id) {
  const r = await appelApi('message-suppression', { methode: 'POST', corps: { id } })
  if (!r.ok && r.code !== 'not_found') return echec(r)
  bibliotheque.messages = bibliotheque.messages.filter((x) => x.id !== id)
  if (r.ok) majQuotaMessages(r.donnees.quota)
  if (bibliotheque.ouvert && bibliotheque.ouvert.id === id) fermerOuvert()
  return { ok: true }
}

/** Après un rechargement de la page : retrouve le message ouvert (nom et état) sans rien lire d'autre sur l'appareil. */
export async function restaurerOuvert() {
  const d = lireOuvert()
  if (!d || bibliotheque.ouvert) return
  const r = await appelApi('message', { params: { id: String(d.id) } })
  if (compte.statut !== 'connecte' || bibliotheque.ouvert) return
  if (!r.ok) {
    if (r.code === 'not_found') ecrireOuvert() // le message n'existe plus : le lien est effacé
    return
  }
  const tmp = etatVide()
  appliquer(r.donnees.message.content || {}, tmp)
  bibliotheque.ouvert = { id: d.id, nom: r.donnees.message.name, empreinte: empreinteDe(tmp) }
  // Relié de nouveau : la note d'indisponibilité n'a plus lieu d'être ; « modifie » est recalculé.
  if (bibliotheque.noteIndisponible) {
    bibliotheque.noteIndisponible = false
    bibliotheque.noteSession = false
  }
}

// ───── Webhooks enregistrés ─────
function trierWebhooks() {
  bibliotheque.webhooks = [...bibliotheque.webhooks].sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }) || a.id - b.id)
}

/**
 * Ajoute un webhook depuis la bibliothèque : format du lien, vérification auprès de Discord, puis enregistrement
 * chiffré. Un nom vide reprend celui du webhook sur Discord. Le lien n'est gardé nulle part ici.
 */
export async function ajouterWebhook(nom, saisie) {
  const lien = analyserLien(saisie)
  if (!lien.ok) return { ok: false, message: lien.raison === 'vide' ? 'Collez le lien du webhook.' : MESSAGE_LIEN_INVALIDE }
  const v = await verifierWebhook(lien, fetchDiscord ? { fetch: fetchDiscord } : {})
  if (!v.ok) {
    const m = messageVerification(v.erreur === 'supprime' || v.erreur === 'limite' ? v.erreur : 'reseau', v.attente || 0)
    return { ok: false, message: `${m.titre} ${m.texte}`.trim() }
  }
  const choisi = String(nom || '').trim()
  const r = await appelApi('webhook-ajout', { methode: 'POST', corps: { name: choisi || v.nom.slice(0, NOM_MAX), url: lien.url } })
  if (!r.ok) return echec(r)
  bibliotheque.webhooks = [...bibliotheque.webhooks, r.donnees.webhook]
  trierWebhooks()
  if (r.donnees.quota) bibliotheque.quotaWebhooks = r.donnees.quota
  return { ok: true, nom: r.donnees.webhook.name, indice: r.donnees.webhook.hint }
}

export async function renommerWebhook(id, nom) {
  const r = await appelApi('webhook-renommage', { methode: 'POST', corps: { id, name: nom } })
  if (!r.ok) return echec(r)
  bibliotheque.webhooks = bibliotheque.webhooks.map((w) => (w.id === id ? r.donnees.webhook : w))
  trierWebhooks()
  if (destination.webhookId === id) destination.nom = r.donnees.webhook.name
  return { ok: true }
}

export async function supprimerWebhook(id) {
  const r = await appelApi('webhook-suppression', { methode: 'POST', corps: { id } })
  if (!r.ok && r.code !== 'not_found') return echec(r)
  bibliotheque.webhooks = bibliotheque.webhooks.filter((w) => w.id !== id)
  if (r.ok && r.donnees.quota) bibliotheque.quotaWebhooks = r.donnees.quota
  if (destination.webhookId === id) choisirManuel() // le lien en mémoire est effacé avec lui
  return { ok: true }
}

/**
 * Case « Enregistrer ce webhook dans mes webhooks » : appelée APRÈS un envoi réussi (le lien est donc valide).
 * Ne touche jamais au succès de l'envoi : toutes les issues sont dites en une phrase dans `noteWebhook`.
 */
export async function enregistrerWebhookCollé() {
  bibliotheque.noteWebhook = null
  if (!destination.enregistrer || destination.mode !== 'manuel' || compte.statut !== 'connecte' || !compte.webhooksDisponibles) return null
  const lien = analyserLien(message.webhookUrl)
  if (!lien.ok) return null
  const nom = (webhook.nom || `Webhook ${lienTronque(lien)}`).slice(0, NOM_MAX)
  const r = await appelApi('webhook-ajout', { methode: 'POST', corps: { name: nom, url: lien.url } })
  if (r.ok) {
    bibliotheque.webhooks = [...bibliotheque.webhooks, r.donnees.webhook]
    trierWebhooks()
    if (r.donnees.quota) bibliotheque.quotaWebhooks = r.donnees.quota
    destination.enregistrer = false
    bibliotheque.noteWebhook = { niveau: 'ok', texte: `Webhook enregistré sous « ${r.donnees.webhook.name} ». Vous pourrez le renommer dans votre bibliothèque.` }
  } else if (r.code === 'webhook_exists') {
    destination.enregistrer = false
    bibliotheque.noteWebhook = { niveau: 'in', texte: 'Ce webhook était déjà dans vos webhooks.' }
  } else {
    bibliotheque.noteWebhook = { niveau: 'wa', texte: `Le webhook n’a pas été enregistré. ${r.message}` }
  }
  return bibliotheque.noteWebhook
}

// ───── Cycle de vie ─────
function vider() {
  bibliotheque.messages = []
  bibliotheque.webhooks = []
  bibliotheque.quotaMessages = null
  bibliotheque.quotaWebhooks = null
  bibliotheque.maxOctets = 0
  bibliotheque.messagesCharges = false
  bibliotheque.webhooksCharges = false
  bibliotheque.noteWebhook = null
}

// Oubli du compte : la bibliothèque est vidée. Seules la déconnexion et la suppression du compte (volontaires)
// vident sans condition l'éditeur d'un message ouvert (son contenu est sauvegardé dans le compte) : rien du compte
// ne reste sur un appareil partagé. Tout oubli involontaire (indisponible, réseau, démarrage, 401, autre compte)
// garde l'éditeur et le brouillon si des modifications sont possibles, et une note l'explique ; le lien avec le
// message enregistré est coupé, sauf indisponibilité passagère. Au démarrage, dans le doute, on garde.
surOubliCompte(({ sessionFinie, involontaire } = {}) => {
  generation++
  // Au démarrage, « ouvert » n'est pas encore restauré : le marqueur gardé sur l'appareil compte aussi (§17.10.2).
  const marqueur = !bibliotheque.ouvert && !!lireOuvert()
  const etaitOuvert = !!bibliotheque.ouvert || marqueur
  // Au démarrage, le contenu enregistré n'est pas chargé : « modifie » est incalculable. Dans le doute (option B),
  // un brouillon présent sur l'appareil est considéré comme modifié et gardé.
  const peutEtreModifie = marqueur ? aBrouillonStocke() : modifie.value
  const aGarder = etaitOuvert && !!(involontaire || sessionFinie) && peutEtreModifie
  vider()
  // Indisponibilité passagère (ni 401, ni autre compte) : la session est sans doute encore valide. On garde
  // dwm.ouvert ({ v, id, nom }, ni contenu ni lien) pour que restaurerOuvert() relie l'éditeur au retour.
  if (aGarder && !sessionFinie) bibliotheque.ouvert = null
  else fermerOuvert()
  if (aGarder) {
    bibliotheque.noteIndisponible = !sessionFinie
    bibliotheque.noteSession = true
  } else if (etaitOuvert) {
    reinitialiser()
    effacerBrouillon()
  }
})
// « Nouveau message » : le message n'est plus lié à un message enregistré.
surReinitialisation(() => {
  generation++
  fermerOuvert()
  bibliotheque.noteSession = false
  bibliotheque.noteIndisponible = false
  bibliotheque.noteWebhook = null
})

/** À appeler une fois (App) : charge les webhooks et retrouve le message ouvert dès que la session est ouverte. */
export function demarrerBibliotheque() {
  return watch(
    () => compte.statut,
    (s) => {
      if (s === 'connecte') {
        chargerWebhooks()
        restaurerOuvert()
        // Session finie puis reconnexion : la note n'a plus lieu d'être. Les modifications restent dans l'éditeur.
        if (!bibliotheque.noteIndisponible) bibliotheque.noteSession = false
      }
    },
    { immediate: true },
  )
}
