/*
 * Messages suivis du compte (architecture §18.3, §18.10) : liste, quota, déclaration, renommage, retrait,
 * dernière vérification. Le serveur ne garde que des références : jamais de contenu de message.
 *
 * SÉCURITÉ :
 *  - rien n'est écrit dans localStorage ici ;
 *  - le lien du webhook ne se demande qu'au moment voulu (`lienDuSuivi`, POST suivi-lien, réponse no-store)
 *    et n'est jamais gardé : ni dans l'état réactif, ni dans le stockage, ni dans l'adresse (hash) ;
 *  - les identifiants Discord circulent en chaînes.
 */
import { reactive } from 'vue'
import { appelApi } from '../api/client.js'
import { surOubliCompte } from './compte.js'

export const QUOTA_SUIVIS_DEFAUT = 100

export const suivis = reactive({
  liste: [], // { id, name, webhook: { id, name, hint } | null, message_id, thread_id, last_checked_at, created_at, updated_at }
  quota: null, // { used, max }
  charge: false,
  chargement: false,
  erreur: '',
  // Erreur reçue en ouvrant un suivi (message supprimé, webhook disparu…), gardée en mémoire pour sa carte :
  // jamais écrite en base, perdue au rechargement de la page (architecture §18.6.3). { [id]: { titre, texte } }
  erreursOuverture: {},
})

export function noterErreurOuverture(id, note) {
  suivis.erreursOuverture = { ...suivis.erreursOuverture, [id]: { titre: note.titre, texte: note.texte } }
}

export function effacerErreurOuverture(id) {
  if (!(id in suivis.erreursOuverture)) return
  const { [id]: _, ...reste } = suivis.erreursOuverture
  suivis.erreursOuverture = reste
}

const echec = (r) => ({ ok: false, statut: r.statut, code: r.code, message: r.message, details: r.details || {} })

function trier(liste) {
  const nom = new Intl.Collator('fr', { sensitivity: 'base' })
  return [...liste].sort((a, b) => nom.compare(a.name, b.name) || a.id - b.id)
}

function remplacer(suivi) {
  const i = suivis.liste.findIndex((s) => s.id === suivi.id)
  if (i >= 0) suivis.liste.splice(i, 1, suivi)
  else suivis.liste.push(suivi)
  suivis.liste = trier(suivis.liste)
}

function majQuota(q) {
  if (q && Number.isInteger(q.used)) suivis.quota = { used: q.used, max: Number.isInteger(q.max) ? q.max : QUOTA_SUIVIS_DEFAUT }
}

export function oublier() {
  suivis.liste = []
  suivis.quota = null
  suivis.charge = false
  suivis.chargement = false
  suivis.erreur = ''
  suivis.erreursOuverture = {}
}

/** Charge la liste et le quota (GET suivis). */
export async function chargerSuivis() {
  suivis.chargement = true
  suivis.erreur = ''
  const r = await appelApi('suivis')
  suivis.chargement = false
  if (!r.ok) {
    suivis.erreur = r.message
    return echec(r)
  }
  suivis.liste = trier(Array.isArray(r.donnees.suivis) ? r.donnees.suivis : [])
  majQuota(r.donnees.quota)
  suivis.charge = true
  return { ok: true }
}

/**
 * Déclare un message suivi (POST suivi-ajout). `webhook` : { id } d'un webhook enregistré, ou { url, nom? } pour
 * un lien collé (il sera enregistré d'office, §18.2). Le lien collé n'est pas gardé ici.
 * → { ok: true, suivi, webhookCree, webhook } ou { ok: false, code, message, details }.
 */
export async function declarerSuivi({ nom, messageId, threadId = null, verifie = false, webhook }) {
  const corps = { name: nom, message_id: messageId, verified: verifie === true }
  if (threadId) corps.thread_id = threadId
  if (webhook && Number.isInteger(webhook.id)) corps.webhook_id = webhook.id
  else if (webhook && typeof webhook.url === 'string') {
    corps.webhook_url = webhook.url
    if (webhook.nom) corps.webhook_name = webhook.nom
  }
  const r = await appelApi('suivi-ajout', { methode: 'POST', corps })
  if (!r.ok) return echec(r)
  remplacer(r.donnees.suivi)
  majQuota(r.donnees.quota)
  return { ok: true, suivi: r.donnees.suivi, webhookCree: r.donnees.webhook_created === true, webhook: r.donnees.webhook || null, quotaWebhooks: r.donnees.webhooks_quota || null }
}

export async function renommerSuivi(id, nom) {
  const r = await appelApi('suivi-renommage', { methode: 'POST', corps: { id, name: nom } })
  if (!r.ok) return echec(r)
  remplacer(r.donnees.suivi)
  return { ok: true, suivi: r.donnees.suivi }
}

export async function retirerSuivi(id) {
  const r = await appelApi('suivi-retrait', { methode: 'POST', corps: { id } })
  if (!r.ok) return echec(r)
  suivis.liste = suivis.liste.filter((s) => s.id !== id)
  effacerErreurOuverture(id)
  majQuota(r.donnees.quota)
  return { ok: true }
}

/** Note la dernière vérification réussie (POST suivi-verification) : l'heure est celle du serveur. */
export async function noterVerification(id) {
  const r = await appelApi('suivi-verification', { methode: 'POST', corps: { id } })
  if (!r.ok) return echec(r)
  remplacer(r.donnees.suivi)
  return { ok: true, suivi: r.donnees.suivi }
}

/**
 * Demande le lien du webhook d'un suivi (POST suivi-lien) et le RENVOIE sans le garder.
 * L'appelant le tient dans une variable locale le temps d'une opération, puis l'oublie.
 * → { ok: true, url, messageId, threadId } ou { ok: false, code, message }.
 */
export async function lienDuSuivi(id) {
  const r = await appelApi('suivi-lien', { methode: 'POST', corps: { id } })
  if (!r.ok) return echec(r)
  const d = r.donnees || {}
  if (typeof d.url !== 'string') return { ok: false, statut: 0, code: 'webhook_unreadable', message: 'Le lien de ce webhook n’a pas pu être lu. Réessayez dans un instant.', details: {} }
  return { ok: true, url: d.url, messageId: String(d.message_id), threadId: d.thread_id ? String(d.thread_id) : null }
}

surOubliCompte(oublier)
