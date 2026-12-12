/*
 * Déclaration d'un message suivi (architecture §18.6.2, §18.8) : formulaire, vérification auprès de Discord,
 * aperçu « C’est bien celui-ci ? », puis enregistrement (POST suivi-ajout).
 *
 * SÉCURITÉ :
 *  - rien n'est écrit dans le stockage local ;
 *  - le lien d'un webhook enregistré (POST webhook-lien) ne vit que le temps de la vérification, dans une variable
 *    locale : il n'est ni affiché, ni gardé. Un lien collé à la main reste dans son champ jusqu'à la fin de la
 *    déclaration (réussie ou quittée), puis il est effacé ;
 *  - Discord n'est joint que par discord/suivi.js (lecture seule ici) ; notre API par appelApi.
 */
import { reactive } from 'vue'
import { appelApi } from '../api/client.js'
import { messageVersEtatSuivi } from '../discord/conversionSuivi.js'
import { analyserLienMessage, deduireFil } from '../discord/lienMessage.js'
import { validerFil } from '../discord/options.js'
import { lireMessageSuivi, lireWebhookSuivi, messageSuivi } from '../discord/suivi.js'
import { MESSAGE_LIEN_INVALIDE, analyserLien } from '../discord/webhook.js'
import { chargerWebhooks } from './bibliotheque.js'
import { surOubliCompte } from './compte.js'
import { declarerSuivi, suivis } from './suivis.js'

export const NOM_MAX = 80
export const MESSAGE_NOM = 'Donnez un nom de 1 à 80 caractères.'
export const MESSAGE_CHOIX_WEBHOOK = 'Choisissez un webhook enregistré, ou collez le lien d’un webhook.'
export const MESSAGE_QUOTA_PLEIN = 'Retirez-en un de la liste pour en suivre un nouveau. Rien ne sera supprimé sur Discord.'

const etatInitial = () => ({
  nom: '',
  webhookId: null, // identifiant d'un webhook enregistré, ou null
  manuel: false, // « Coller un lien à la main »
  lienWebhook: '', // lien collé (effacé à la fin)
  saisie: '', // lien ou identifiant du message
  fil: '', // identifiant du fil (identifiant seul)
  phase: 'saisie', // 'saisie' | 'verification' | 'trouve' | 'enregistrement'
  erreursChamps: {}, // { nom, webhook, lienWebhook, saisie, fil } → texte
  note: null, // erreur générale : { role, niveau, icone, titre, texte, reessayer }
  sansVerification: false, // « Suivre sans vérification » proposé (Discord injoignable)
  trouve: null, // { messageId, threadId, source, webhookNom, etat, identite, piecesJointes, horodatage, modifieLe, ignores }
  reussite: '', // phrase de réussite après l'ajout
  annonce: '', // lu par les lecteurs d'écran
})

export const declaration = reactive(etatInitial())

let contexte = null // { messageId, threadId, webhook: { id } | { url, nom } } de la dernière vérification

const complet = (titre, texte) => ({ role: 'alert', niveau: 'er', icone: '✖', titre, texte, reessayer: false })

export const quotaPlein = () => !!suivis.quota && suivis.quota.used >= suivis.quota.max

/** Remet le formulaire à zéro (le lien collé est effacé). */
export function reinitialiserDeclaration() {
  contexte = null
  Object.assign(declaration, etatInitial())
}

/** Choisit un webhook enregistré. */
export function choisirWebhookEnregistre(id) {
  declaration.webhookId = id
  declaration.manuel = false
  declaration.erreursChamps = { ...declaration.erreursChamps, webhook: '', lienWebhook: '' }
}

export function choisirLienManuel() {
  declaration.webhookId = null
  declaration.manuel = true
  declaration.erreursChamps = { ...declaration.erreursChamps, webhook: '' }
}

/** Contrôles locaux avant tout appel réseau. → { ok, analyse?, fil?, lien? } ; remplit `erreursChamps`. */
function controler() {
  const e = {}
  const nom = declaration.nom.trim()
  if (nom === '' || [...nom].length > NOM_MAX) e.nom = MESSAGE_NOM
  let lien = null
  if (declaration.manuel) {
    lien = analyserLien(declaration.lienWebhook)
    if (!lien.ok) e.lienWebhook = lien.raison === 'vide' ? 'Collez le lien du webhook qui a posté le message.' : MESSAGE_LIEN_INVALIDE
  } else if (declaration.webhookId === null) {
    e.webhook = MESSAGE_CHOIX_WEBHOOK
  }
  const analyse = analyserLienMessage(declaration.saisie)
  if (!analyse.ok) e.saisie = analyse.message
  else if (analyse.type === 'identifiant' && declaration.fil.trim() !== '') {
    const f = validerFil(declaration.fil)
    if (!f.ok) e.fil = f.erreur
  }
  declaration.erreursChamps = e
  return Object.keys(e).length === 0 ? { ok: true, analyse, lien } : { ok: false }
}

async function lienDuWebhookEnregistre(id) {
  const r = await appelApi('webhook-lien', { methode: 'POST', corps: { id } })
  if (r.ok && r.donnees && typeof r.donnees.url === 'string') return { ok: true, url: r.donnees.url }
  return { ok: false, message: r.ok ? 'Le lien de ce webhook n’a pas pu être lu. Réessayez dans un instant.' : r.message }
}

/** « Vérifier le message » : webhook, message, aperçu. */
export async function verifier() {
  if (declaration.phase === 'verification' || declaration.phase === 'enregistrement') return { ok: false }
  declaration.note = null
  declaration.sansVerification = false
  declaration.reussite = ''
  contexte = null
  if (quotaPlein()) return { ok: false, code: 'quota' }
  const c = controler()
  if (!c.ok) return { ok: false, code: 'champs' }
  declaration.phase = 'verification'
  declaration.annonce = 'Vérification en cours. Nous demandons le message à Discord.'

  let url
  let webhook
  if (declaration.manuel) {
    url = c.lien.url
  } else {
    const l = await lienDuWebhookEnregistre(declaration.webhookId)
    if (!l.ok) return retour(complet('', l.message))
    url = l.url
  }
  const w = await lireWebhookSuivi(url)
  if (!w.ok) return retour(messageSuivi(w, { phase: 'declaration' }))
  webhook = declaration.manuel ? { url: c.lien.url, nom: w.nom } : { id: declaration.webhookId }

  if (c.analyse.type === 'lien' && w.serveurId && c.analyse.serveurId !== w.serveurId) {
    return retour(messageSuivi({ ok: false, erreur: 'autreServeur' }, { phase: 'declaration' }))
  }
  const fil = deduireFil(c.analyse, w, declaration.fil)
  const ids = { messageId: c.analyse.messageId, threadId: fil.threadId }
  const r = await lireMessageSuivi(url, { ...ids, saisie: c.analyse.type }, {})
  if (!r.ok) {
    const note = messageSuivi(r, { phase: 'declaration' })
    if (r.erreur === 'reseau') {
      contexte = { ...ids, webhook }
      return retour(note, { sansVerification: true })
    }
    return retour(note)
  }
  const conv = messageVersEtatSuivi(r.message)
  if (!conv.ok) return retour(messageSuivi({ ok: false, erreur: conv.erreur }, { phase: 'declaration' }))
  contexte = { ...ids, webhook }
  declaration.trouve = {
    ...ids,
    source: fil.source,
    webhookNom: w.nom,
    etat: conv.etat,
    identite: conv.identite,
    piecesJointes: conv.piecesJointes,
    horodatage: conv.horodatage,
    modifieLe: conv.modifieLe,
    ignores: conv.ignores,
  }
  declaration.phase = 'trouve'
  declaration.annonce = 'Message trouvé. Vérifiez que c’est bien celui-ci avant de le suivre.'
  return { ok: true }
}

function retour(note, { sansVerification = false } = {}) {
  declaration.note = note
  declaration.sansVerification = sansVerification
  declaration.phase = 'saisie'
  declaration.annonce = ''
  return { ok: false }
}

/** « Non, changer » : retour au formulaire, rien n'a été écrit. */
export function changer() {
  declaration.trouve = null
  declaration.phase = 'saisie'
  declaration.note = null
  declaration.annonce = ''
}

async function enregistrer(verifie) {
  if (!contexte || declaration.phase === 'enregistrement') return { ok: false }
  const precedente = declaration.phase
  declaration.phase = 'enregistrement'
  declaration.note = null
  const r = await declarerSuivi({
    nom: declaration.nom.trim(),
    messageId: contexte.messageId,
    threadId: contexte.threadId,
    verifie,
    webhook: contexte.webhook,
  })
  if (!r.ok) {
    declaration.phase = precedente
    declaration.note = complet('', r.message)
    return { ok: false, code: r.code }
  }
  if (r.webhookCree) chargerWebhooks()
  const phrase =
    contexte.webhook.url === undefined
      ? ''
      : r.webhookCree
        ? ` Le webhook « ${r.webhook ? r.webhook.name : contexte.webhook.nom} » a été ajouté à vos webhooks enregistrés.`
        : ` Ce webhook était déjà dans vos webhooks, sous le nom « ${r.webhook ? r.webhook.name : ''} ».`
  const nom = r.suivi.name
  reinitialiserDeclaration()
  declaration.reussite = `Message « ${nom} » ajouté à votre liste.${phrase}`
  declaration.annonce = declaration.reussite
  return { ok: true, suivi: r.suivi }
}

/** « Oui, le suivre ». */
export const suivre = () => enregistrer(true)

/** « Suivre sans vérification » (Discord injoignable) : `last_checked_at` reste vide. */
export const suivreSansVerification = () => enregistrer(false)

// Fin de session : le formulaire (et un éventuel lien collé) est vidé.
surOubliCompte(reinitialiserDeclaration)
