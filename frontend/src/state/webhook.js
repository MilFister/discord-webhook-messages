/*
 * État de la vérification du lien du webhook (en mémoire seulement) et identité effective du message.
 *
 * statut : 'aucun' (champ vide) | 'format' (mauvais lien) | 'attente' (délai avant vérification) |
 *          'verification' | 'ok' | 'supprime' (401/404) | 'limite' (429) | 'reseau'.
 * SÉCURITÉ : ni le lien ni le jeton ne sont enregistrés ici ; seuls le nom et l'avatar publics du webhook.
 */
import { computed, reactive, watch } from 'vue'
import { message } from './message.js'
import { lienEnAttente, lienEnvoi } from './destination.js'
import { fichiers } from './fichiers.js'
import { analyserLien, raisonIndisponible, validerAvatar, validerNom } from '../discord/webhook.js'
import { verifierWebhook } from '../discord/transport.js'

export const DELAI_VERIFICATION = 500 // ms après la dernière frappe

export const webhook = reactive({ statut: 'aucun', nom: '', avatar: '', attente: 0 })

let controleur = null
let minuterie = null
let urlVerifiee = ''
let fournisseurFetch = null // tests : fetch simulé

export function utiliserFetch(f) {
  fournisseurFetch = f
}

function annuler() {
  clearTimeout(minuterie)
  minuterie = null
  if (controleur) controleur.abort()
  controleur = null
}

function vider(statut) {
  webhook.statut = statut
  webhook.nom = ''
  webhook.avatar = ''
  webhook.attente = 0
  urlVerifiee = ''
}

/** Lance la vérification (GET) tout de suite, en annulant celle qui serait en cours. */
export async function verifierMaintenant() {
  annuler()
  const lien = analyserLien(lienEnvoi.value)
  if (!lien.ok) return vider(lien.raison === 'vide' ? 'aucun' : 'format')
  const c = new AbortController()
  controleur = c
  vider('verification')
  const res = await verifierWebhook(lien, { signal: c.signal, ...(fournisseurFetch ? { fetch: fournisseurFetch } : {}) })
  if (c.signal.aborted || controleur !== c) return // le lien a changé entre-temps
  controleur = null
  if (res.ok) {
    webhook.statut = 'ok'
    webhook.nom = res.nom
    webhook.avatar = res.avatar
    urlVerifiee = lien.url
  } else {
    webhook.statut = res.erreur === 'supprime' || res.erreur === 'limite' ? res.erreur : 'reseau'
    webhook.attente = res.attente || 0
  }
}

/** À la saisie : contrôle du format immédiat, puis vérification après ~500 ms sans frappe. */
function surLienChange(valeur) {
  const lien = analyserLien(valeur)
  if (lien.ok && lien.url === urlVerifiee && webhook.statut === 'ok') return // même webhook : rien à refaire
  annuler()
  if (!lien.ok) return vider(lien.raison === 'vide' ? 'aucun' : 'format')
  vider('attente')
  minuterie = setTimeout(verifierMaintenant, DELAI_VERIFICATION)
}

/** À appeler une fois (App). Renvoie la fonction d'arrêt. */
export function demarrerVerification() {
  surLienChange(lienEnvoi.value)
  const arret = watch(lienEnvoi, surLienChange) // lien collé, ou lien d'un webhook enregistré (jamais copié dans le champ)
  return () => {
    arret()
    annuler()
  }
}

/** Nom et avatar effectifs du message : personnalisés, sinon ceux du webhook, sinon « Webhook ». */
export const identite = computed(() => {
  const n = validerNom(message.username)
  const a = validerAvatar(message.avatar_url)
  return {
    nom: (n.ok && n.perso ? n.nom : '') || webhook.nom || 'Webhook',
    avatar: (a.ok && a.perso ? a.url : '') || webhook.avatar,
    nomPerso: n.ok && n.perso,
    avatarPerso: a.ok && a.perso,
  }
})

/** Explication du blocage du bouton principal, ou null si le message est prêt. */
export const raison = computed(() => {
  if (lienEnAttente.value) return 'Récupération du lien du webhook enregistré : patientez un instant.'
  return raisonIndisponible({ ...message, webhookUrl: lienEnvoi.value, fichiers: fichiers.liste, statut: webhook.statut })
})
