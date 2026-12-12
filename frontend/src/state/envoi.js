/*
 * État de l'envoi du message (écran #/envoi). Un seul envoi à la fois : pas de double envoi.
 * etat : 'repos' | 'envoi' | 'ok' | 'erreur'.
 */
import { reactive } from 'vue'
import { message } from './message.js'
import { fichiers } from './fichiers.js'
import { lienEnvoi } from './destination.js'
import { envoyerMessage, messageEnvoi } from '../discord/transport.js'

export const envoi = reactive({ etat: 'repos', resultat: null })
let fournisseurFetch = null

export function utiliserFetchEnvoi(f) {
  fournisseurFetch = f
}

export function reinitialiserEnvoi() {
  envoi.etat = 'repos'
  envoi.resultat = null
}

export async function envoyer() {
  if (envoi.etat === 'envoi' || envoi.etat === 'ok') return null
  envoi.etat = 'envoi'
  envoi.resultat = null
  const res = await envoyerMessage(lienEnvoi.value, { ...message, fichiers: fichiers.liste }, fournisseurFetch ? { fetch: fournisseurFetch } : {})
  envoi.resultat = messageEnvoi(res)
  envoi.etat = res.ok ? 'ok' : 'erreur'
  return res
}
