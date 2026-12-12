/*
 * Édition d'un message suivi (architecture §18.7.4, §18.8.4) : état SÉPARÉ de l'éditeur normal, en mémoire seulement.
 *
 * Ce module n'importe ni message.js ni brouillon.js ni fichiers.js : il ne peut donc ni lire ni écraser
 * le brouillon (`dwm.brouillon`), `dwm.ouvert`, le message de l'éditeur ou ses fichiers joints.
 * Rien n'est écrit dans le stockage local.
 *
 * SÉCURITÉ : le lien du webhook (jeton secret) n'est gardé que dans la variable `lien` de ce module : non réactive,
 * non exportée, jamais affichée. Elle est effacée à la fermeture de l'écran et à la fin de la session.
 * Discord n'est joint que par discord/suivi.js : lire (GET) et modifier (PATCH). Aucun envoi, aucune suppression.
 */
import { reactive } from 'vue'
import { appelApi } from '../api/client.js'
import { empreinteSuivi, etatVersCorpsPatch, messageVersEtatSuivi, raisonSuivi, resumerChangements } from '../discord/conversionSuivi.js'
import { nettoyerEmbeds } from '../discord/embeds.js'
import { lireMessageSuivi, lireWebhookSuivi, messageSuivi, modifierMessageSuivi } from '../discord/suivi.js'
import { compte, surOubliCompte } from './compte.js'
import { effacerErreurOuverture, lienDuSuivi, noterErreurOuverture, noterVerification, suivis } from './suivis.js'

export const etatSuivi = reactive({ content: '', embeds: [] })

const vide = () => ({
  actif: false, // le contenu est chargé : l'éditeur peut s'afficher
  phase: 'repos', // 'repos' | 'ouverture' | 'pret' | 'erreur' | 'repli'
  suiviId: null,
  nom: '',
  webhookNom: '',
  messageId: '',
  threadId: null,
  identite: { nom: '', avatar: '' }, // lecture seule
  piecesJointes: [], // lecture seule
  ignores: { apercus: 0 },
  imagesPieces: false, // une image d'embed vient d'une pièce jointe (adresse remplacée par attachment://)
  horodatage: '',
  modifieLe: null,
  origine: '', // empreinte du contenu de l'éditeur à l'ouverture (ou après le dernier enregistrement)
  note: null, // { role, niveau, icone, titre, texte, reessayer } affichée en haut de l'écran
  occupe: false,
  confirmation: false, // boîte « Modifier le message … ? » ouverte
  changements: [], // lignes de « Ce qui change »
  ailleurs: false, // le message a changé sur Discord depuis l'ouverture
  reussite: null, // { nom, nbPieces } après un PATCH réussi
  chargeLe: 0, // moment (ms) de la dernière lecture réussie depuis Discord
  repli: null, // { mode: 'vide' | 'enregistre', nomMessage, modifieLe }
  messagesEnregistres: null, // liste proposée au repli (null : pas encore demandée)
  sessionFinie: false,
  proprietaire: '', // nom du compte qui a ouvert le suivi
})

export const edition = reactive(vide())

let conserves = {}
let lien = null // lien du webhook : jamais réactif, jamais exporté
let ids = { messageId: '', threadId: null }
let corpsOrigine = { content: '', embeds: [] } // ce qui était publié à l'ouverture (pour « Ce qui change »)
let dernierDiscord = '' // empreinte de la dernière lecture de Discord (pour « modifié ailleurs »)
let lectureAilleurs = null // conversion de la version trouvée sur Discord quand elle diffère
let identiteWebhook = null // nom et avatar du webhook, pour le mode de repli
let generation = 0 // une fermeture ou une nouvelle ouverture rend périmées les réponses en cours

const avecAction = (note, action) => ({ ...note, action }) // action du bouton « Réessayer » : 'recharger' | 'enregistrer'
const noteApi = (r) => ({ role: 'alert', niveau: 'er', icone: '✖', titre: '', texte: r.message, reessayer: false })
const noteRepli = () => ({
  role: 'alert', niveau: 'wa', icone: '⚠', reessayer: true,
  titre: 'Impossible de recharger le message depuis Discord.',
  texte: 'Vérifiez votre connexion, puis réessayez.',
})

/** Charge un contenu lu sur Discord dans l'éditeur. → { ok } ou { ok: false, erreur }. */
export function ouvrirEdition(suivi, messageDiscord) {
  const c = messageVersEtatSuivi(messageDiscord)
  if (!c.ok) return c
  etatSuivi.content = c.etat.content
  etatSuivi.embeds = c.etat.embeds
  conserves = c.conserves
  edition.actif = true
  edition.suiviId = suivi && suivi.id !== undefined ? suivi.id : null
  edition.nom = suivi && typeof suivi.name === 'string' ? suivi.name : ''
  edition.identite = c.identite
  edition.piecesJointes = c.piecesJointes
  edition.ignores = c.ignores
  edition.imagesPieces = Object.values(conserves).some((x) => x && x.pieces)
  edition.horodatage = c.horodatage
  edition.modifieLe = c.modifieLe
  edition.origine = empreinteSuivi(c.etat, conserves)
  dernierDiscord = edition.origine
  corpsOrigine = etatVersCorpsPatch(c.etat, conserves)
  edition.repli = null
  return { ok: true }
}

/** Vide tout (éditeur, origine, conserves) et efface le lien du webhook. */
export function fermerEdition() {
  generation++
  etatSuivi.content = ''
  etatSuivi.embeds = []
  conserves = {}
  lien = null
  ids = { messageId: '', threadId: null }
  corpsOrigine = { content: '', embeds: [] }
  dernierDiscord = ''
  lectureAilleurs = null
  identiteWebhook = null
  Object.assign(edition, vide())
}
export const fermerSuivi = fermerEdition

/** Vrai si l'éditeur diffère du message tel qu'il était à l'ouverture. */
export const aDesModifications = () => edition.actif && empreinteSuivi(etatSuivi, conserves) !== edition.origine

export const corpsAEnvoyer = () => etatVersCorpsPatch(etatSuivi, conserves)

// En repli, les pièces jointes sont inconnues : un message sans texte ni embed n'est pas refusé d'avance.
export const raisonBlocage = () => raisonSuivi(etatSuivi, { nbPiecesJointes: edition.repli ? 1 : edition.piecesJointes.length })

/** Après un PATCH réussi : le contenu enregistré devient la nouvelle origine. */
export function marquerEnregistre() {
  edition.origine = empreinteSuivi(etatSuivi, conserves)
}

/* ───────────────────────── Ouverture et rechargement ───────────────────────── */

async function recupererLien() {
  const l = await lienDuSuivi(edition.suiviId)
  if (!l.ok) {
    edition.note = avecAction(noteApi(l), 'recharger')
    return false
  }
  lien = l.url
  ids = { messageId: l.messageId, threadId: l.threadId }
  edition.messageId = l.messageId
  edition.threadId = l.threadId
  return true
}

/**
 * Ouvre l'édition du suivi `id` : demande le lien (POST suivi-lien), relit le message sur Discord, le convertit.
 * L'état est posé tout de suite (l'écran peut s'afficher) ; le résultat arrive ensuite.
 */
export async function ouvrirSuivi(id) {
  const s = suivis.liste.find((x) => x.id === id)
  fermerEdition()
  const g = generation
  edition.suiviId = id
  edition.nom = s ? s.name : ''
  edition.webhookNom = s && s.webhook ? s.webhook.name : ''
  edition.messageId = s ? s.message_id : ''
  edition.threadId = s && s.thread_id ? s.thread_id : null
  edition.phase = 'ouverture'
  edition.occupe = true
  edition.proprietaire = compte.utilisateur ? compte.utilisateur.username : ''
  const ok = await recupererLien()
  if (g !== generation) return { ok: false, obsolete: true }
  if (!ok) {
    edition.phase = 'erreur'
    edition.occupe = false
    return { ok: false }
  }
  return lire('ouverture', g)
}

/** Relit le message ; `contexte` : 'ouverture' (premier chargement) ou 'modification' (rechargement). */
async function lire(contexte, g) {
  edition.occupe = true
  const r = await lireMessageSuivi(lien, ids)
  if (g !== generation) return { ok: false, obsolete: true }
  edition.occupe = false
  if (r.ok) {
    const c = ouvrirEdition({ id: edition.suiviId, name: edition.nom }, r.message)
    if (!c.ok) return echecLecture({ ok: false, erreur: c.erreur }, contexte)
    edition.phase = 'pret'
    edition.note = null
    edition.ailleurs = false
    edition.reussite = null
    edition.messagesEnregistres = null
    edition.chargeLe = Date.now()
    lectureAilleurs = null
    effacerErreurOuverture(edition.suiviId)
    noterVerification(edition.suiviId)
    return { ok: true }
  }
  return echecLecture(r, contexte)
}

function echecLecture(r, contexte) {
  if (r.erreur === 'reseau' && contexte === 'ouverture') {
    edition.phase = 'repli'
    edition.note = avecAction(noteRepli(), 'recharger')
    lireIdentiteWebhook()
    return { ok: false, repli: true }
  }
  if (contexte === 'ouverture') {
    const n = messageSuivi(r, { phase: 'ouverture', nom: edition.nom })
    edition.note = avecAction(n, 'recharger')
    edition.phase = 'erreur'
    if (['introuvable', 'introuvablePourCeWebhook', 'webhookSupprime', 'fil', 'autreAuteur'].includes(r.erreur)) {
      noterErreurOuverture(edition.suiviId, carteErreur(r.erreur, n))
    }
    return { ok: false }
  }
  // Rechargement : on reste sur l'écran, les changements sont gardés.
  edition.note = avecAction(messageSuivi(r, { phase: 'modification', nom: edition.nom }), 'recharger')
  return { ok: false }
}

/** Texte court de la carte de la liste pour une erreur d'ouverture. */
function carteErreur(erreur, note) {
  if (erreur === 'introuvable' || erreur === 'introuvablePourCeWebhook' || erreur === 'autreAuteur') {
    return { titre: 'Message introuvable ou supprimé.', texte: 'Il a peut-être été supprimé dans Discord. Vous pouvez le retirer de la liste.' }
  }
  return { titre: note.titre, texte: note.texte }
}

async function lireIdentiteWebhook() {
  const g = generation
  const w = await lireWebhookSuivi(lien)
  if (g !== generation) return
  identiteWebhook = w.ok
    ? { nom: w.nom, avatar: w.avatar ? `https://cdn.discordapp.com/avatars/${w.id}/${w.avatar}.png?size=128` : '' }
    : null
  if (edition.repli && identiteWebhook) edition.identite = identiteWebhook
}

/** « ↻ Recharger depuis Discord » (la confirmation éventuelle est demandée par l'écran). */
export async function rechargerSuivi() {
  if (edition.suiviId === null || edition.occupe) return { ok: false }
  const g = generation
  edition.note = null
  edition.ailleurs = false
  edition.reussite = null
  if (!lien) {
    edition.occupe = true
    const ok = await recupererLien()
    edition.occupe = false
    if (g !== generation) return { ok: false, obsolete: true }
    if (!ok) return { ok: false }
  }
  // Depuis le choix du repli (rien n'est encore chargé), c'est une ouverture ; sinon un rechargement.
  return lire(edition.actif ? 'modification' : 'ouverture', g)
}

/* ───────────────────────── Repli : la lecture sur Discord a échoué ───────────────────────── */

function appliquerRepli(contenu, repli) {
  etatSuivi.content = contenu.content
  etatSuivi.embeds = contenu.embeds
  conserves = {}
  edition.actif = true
  edition.identite = identiteWebhook || { nom: 'Webhook', avatar: '' }
  edition.piecesJointes = []
  edition.ignores = { apercus: 0 }
  edition.horodatage = ''
  edition.modifieLe = null
  edition.origine = empreinteSuivi(etatSuivi, conserves)
  dernierDiscord = ''
  corpsOrigine = etatVersCorpsPatch(etatSuivi, conserves)
  edition.repli = repli
  edition.phase = 'repli'
  edition.note = null
}

/** « Partir d’un éditeur vide ». */
export function partirDeVide() {
  appliquerRepli({ content: '', embeds: [] }, { mode: 'vide', nomMessage: '', modifieLe: null })
}

/** Liste des messages enregistrés de la bibliothèque (GET messages), pour « Partir d’un message enregistré ». */
export async function listerMessagesEnregistres() {
  const r = await appelApi('messages')
  if (!r.ok) return { ok: false, message: r.message }
  edition.messagesEnregistres = Array.isArray(r.donnees.messages) ? r.donnees.messages.map((m) => ({ id: m.id, name: m.name, updated_at: m.updated_at })) : []
  return { ok: true }
}

/** Charge `content` et `embeds` d'un message enregistré (jamais ses autres champs) dans l'état du suivi. */
export async function partirDuMessageEnregistre(id) {
  const r = await appelApi('message', { params: { id: String(id) } })
  if (!r.ok) return { ok: false, message: r.message }
  const m = r.donnees.message
  const c = m && m.content && typeof m.content === 'object' ? m.content : {}
  appliquerRepli(
    { content: typeof c.content === 'string' ? c.content : '', embeds: nettoyerEmbeds(c.embeds) },
    { mode: 'enregistre', nomMessage: String(m.name ?? ''), modifieLe: m.updated_at || null },
  )
  return { ok: true }
}

/* ───────────────────────── Enregistrer la modification ───────────────────────── */

/** Bouton « Enregistrer la modification » : ouvre la confirmation (rien n'est écrit sur Discord avant). */
export function demanderEnregistrement() {
  if (!edition.actif || edition.occupe || raisonBlocage()) return false
  edition.note = null
  edition.reussite = null
  edition.changements = resumerChangements(corpsOrigine, corpsAEnvoyer())
  edition.confirmation = true
  return true
}

export function annulerConfirmation() {
  edition.confirmation = false
}

/**
 * « Oui, modifier » : relit Discord juste avant d'écrire (§18.8.4), puis PATCH.
 * `forcer` : « Remplacer quand même » après l'avertissement « modifié ailleurs ».
 */
export async function confirmerModification({ forcer = false } = {}) {
  if (!edition.actif || edition.occupe) return { ok: false }
  const g = generation
  edition.confirmation = false
  edition.note = null
  edition.reussite = null
  if (!forcer) edition.ailleurs = false
  if (edition.proprietaire && compte.utilisateur && compte.utilisateur.username !== edition.proprietaire) {
    fermerEdition()
    return { ok: false }
  }
  edition.occupe = true
  if (!lien && !(await recupererLien())) {
    edition.occupe = false
    return { ok: false }
  }
  if (g !== generation) return { ok: false, obsolete: true }

  if (forcer && lectureAilleurs) {
    // On remplace quand même : la version actuelle de Discord devient la référence (pièces jointes comprises).
    dernierDiscord = empreinteSuivi(lectureAilleurs.etat, lectureAilleurs.conserves)
    edition.piecesJointes = lectureAilleurs.piecesJointes
    edition.ignores = lectureAilleurs.ignores
    edition.ailleurs = false
    lectureAilleurs = null
  } else if (!edition.repli) {
    const r = await lireMessageSuivi(lien, ids)
    if (g !== generation) return { ok: false, obsolete: true }
    if (!r.ok) {
      edition.occupe = false
      edition.note = avecAction(messageSuivi(r, { phase: 'modification', nom: edition.nom }), 'enregistrer')
      return { ok: false }
    }
    const c = messageVersEtatSuivi(r.message)
    if (!c.ok) {
      edition.occupe = false
      edition.note = avecAction(messageSuivi({ ok: false, erreur: c.erreur }, { phase: 'modification', nom: edition.nom }), 'enregistrer')
      return { ok: false }
    }
    if (empreinteSuivi(c.etat, c.conserves) !== dernierDiscord) {
      edition.occupe = false
      edition.ailleurs = true
      lectureAilleurs = c
      return { ok: false, ailleurs: true }
    }
  }

  const res = await modifierMessageSuivi(lien, ids, corpsAEnvoyer(), { etatEmbeds: etatSuivi.embeds })
  if (g !== generation) return { ok: false, obsolete: true }
  edition.occupe = false
  if (!res.ok) {
    edition.note = avecAction(messageSuivi(res, { phase: 'modification', nom: edition.nom }), 'enregistrer')
    return { ok: false }
  }
  // Réussite : ce que Discord renvoie devient la nouvelle référence ; l'éditeur garde ce que la personne voit.
  marquerEnregistre()
  corpsOrigine = corpsAEnvoyer()
  const c = res.message ? messageVersEtatSuivi(res.message) : null
  if (c && c.ok) {
    dernierDiscord = empreinteSuivi(c.etat, c.conserves)
    edition.piecesJointes = c.piecesJointes
    edition.horodatage = c.horodatage
    edition.modifieLe = c.modifieLe
  } else {
    dernierDiscord = edition.origine
  }
  if (edition.repli) {
    edition.repli = null // le contenu est désormais celui de Discord
    edition.phase = 'pret'
  }
  edition.chargeLe = Date.now()
  edition.reussite = { nom: edition.nom, nbPieces: edition.piecesJointes.length }
  noterVerification(edition.suiviId)
  return { ok: true }
}

/** Fin du bandeau de réussite : « Continuer à modifier ». */
export function continuerAModifier() {
  edition.reussite = null
}

/* ───────────────────────── Fin de session ───────────────────────── */

// Volontaire (déconnexion, suppression du compte) : tout est vidé, lien compris. Involontaire (401, comptes
// indisponibles) : les changements restent à l'écran, avec une note ; le lien, lui, est toujours effacé.
surOubliCompte((o = {}) => {
  if (o && o.involontaire && edition.actif && aDesModifications()) {
    lien = null
    generation++
    edition.sessionFinie = true
    edition.occupe = false
    edition.confirmation = false
    return
  }
  fermerEdition()
})
