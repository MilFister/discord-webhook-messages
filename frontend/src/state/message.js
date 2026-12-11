/*
 * État du message en cours d'édition : un petit magasin réactif partagé (pas de dépendance en plus).
 *
 * SÉCURITÉ : webhookUrl contient le jeton secret du webhook. Il vit UNIQUEMENT ici, en mémoire :
 * il n'est jamais écrit dans localStorage, ni dans le brouillon, ni ailleurs. Seuls les champs
 * listés dans CHAMPS_BROUILLON peuvent être enregistrés.
 */
import { reactive } from 'vue'

/** Les seuls champs qui peuvent quitter la mémoire (brouillon sur l'appareil). Jamais webhookUrl. */
export const CHAMPS_BROUILLON = Object.freeze(['content', 'username', 'avatar_url'])

function vide() {
  return { content: '', username: '', avatar_url: '', webhookUrl: '' }
}

export const message = reactive(vide())

/** Les données enregistrables du message (sans le lien du webhook). */
export function donneesBrouillon(etat = message) {
  const out = {}
  for (const k of CHAMPS_BROUILLON) out[k] = etat[k]
  return out
}

/** Vrai si rien n'est à perdre : aucun texte, nom ni avatar (le lien du webhook ne compte pas). */
export function estVide(etat = message) {
  return CHAMPS_BROUILLON.every((k) => String(etat[k] ?? '').trim() === '')
}

/** Remplit le message depuis un brouillon (champs connus et textuels seulement). */
export function appliquer(donnees, etat = message) {
  for (const k of CHAMPS_BROUILLON) {
    if (typeof donnees[k] === 'string') etat[k] = donnees[k]
  }
}

/** Repart d'un message vide, lien du webhook compris. */
export function reinitialiser(etat = message) {
  Object.assign(etat, vide())
}
