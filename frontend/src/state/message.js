/*
 * État du message en cours d'édition : un petit magasin réactif partagé (pas de dépendance en plus).
 *
 * SÉCURITÉ : webhookUrl contient le jeton secret du webhook. Il vit UNIQUEMENT ici, en mémoire :
 * il n'est jamais écrit dans localStorage, ni dans le brouillon, ni ailleurs. Seuls les champs
 * listés dans CHAMPS_BROUILLON peuvent être enregistrés.
 */
import { reactive } from 'vue'
import { embedsEnregistrables, nettoyerEmbeds, saisieVide } from '../discord/embeds.js'

/** Les seuls champs qui peuvent quitter la mémoire (brouillon sur l'appareil). Jamais webhookUrl. */
export const CHAMPS_BROUILLON = Object.freeze(['content', 'username', 'avatar_url', 'embeds'])

function vide() {
  return { content: '', username: '', avatar_url: '', embeds: [], webhookUrl: '' }
}

export const message = reactive(vide())

/** Les données enregistrables du message (sans le lien du webhook). */
export function donneesBrouillon(etat = message) {
  const out = {}
  for (const k of CHAMPS_BROUILLON) out[k] = k === 'embeds' ? embedsEnregistrables(etat.embeds) : etat[k]
  return out
}

/** Vrai si rien n'est à perdre : aucun texte, nom, avatar ni embed saisi (le lien du webhook ne compte pas). */
export function estVide(etat = message) {
  return (
    ['content', 'username', 'avatar_url'].every((k) => String(etat[k] ?? '').trim() === '') &&
    (etat.embeds ?? []).every(saisieVide)
  )
}

/** Remplit le message depuis un brouillon (champs connus et textuels seulement). */
export function appliquer(donnees, etat = message) {
  for (const k of CHAMPS_BROUILLON) {
    if (k === 'embeds') etat.embeds = nettoyerEmbeds(donnees.embeds)
    else if (typeof donnees[k] === 'string') etat[k] = donnees[k]
  }
}

/** Repart d'un message vide, lien du webhook compris. */
export function reinitialiser(etat = message) {
  Object.assign(etat, vide())
}
