/*
 * État du message en cours d'édition : un petit magasin réactif partagé (pas de dépendance en plus).
 *
 * SÉCURITÉ : webhookUrl contient le jeton secret du webhook. Il vit UNIQUEMENT ici, en mémoire :
 * il n'est jamais écrit dans localStorage, ni dans le brouillon, ni ailleurs. Seuls les champs
 * listés dans CHAMPS_BROUILLON peuvent être enregistrés.
 */
import { reactive } from 'vue'
import { viderFichiers } from './fichiers.js'
import { embedSansSaisie, embedsEnregistrables, nettoyerEmbeds } from '../discord/embeds.js'

/** Les seuls champs qui peuvent quitter la mémoire (brouillon sur l'appareil). Jamais webhookUrl. */
export const CHAMPS_BROUILLON = Object.freeze(['content', 'username', 'avatar_url', 'embeds', 'proteger', 'silencieux', 'masquerLiens', 'fil', 'filId', 'forum', 'forumTitre'])

const BOOLEENS = Object.freeze(['proteger', 'silencieux', 'masquerLiens', 'fil', 'forum'])

function vide() {
  return { content: '', username: '', avatar_url: '', embeds: [], proteger: true, silencieux: false, masquerLiens: false, fil: false, filId: '', forum: false, forumTitre: '', webhookUrl: '' }
}

export const message = reactive(vide())

/** Les données enregistrables du message (sans le lien du webhook). */
export function donneesBrouillon(etat = message) {
  const out = {}
  for (const k of CHAMPS_BROUILLON) out[k] = etat[k]
  out.embeds = embedsEnregistrables(etat.embeds)
  return out
}

/**
 * Vrai si rien n'est à perdre : aucun texte, nom, avatar ni embed saisi (le lien du webhook ne compte pas).
 * Un embed ajouté mais resté vierge (seule sa couleur par défaut) ne compte pas.
 */
export function estVide(etat = message) {
  return (
    CHAMPS_BROUILLON.filter((k) => k !== 'embeds' && !BOOLEENS.includes(k)).every((k) => String(etat[k] ?? '').trim() === '') &&
    (etat.embeds ?? []).every(embedSansSaisie)
  )
}

/** Remplit le message depuis un brouillon (champs connus, options absentes à leur valeur par défaut ; `proteger` vaut vrai sauf si le brouillon dit explicitement faux). */
export function appliquer(donnees, etat = message) {
  for (const k of CHAMPS_BROUILLON) {
    if (k !== 'embeds' && typeof donnees[k] === 'string') etat[k] = donnees[k]
  }
  etat.embeds = nettoyerEmbeds(donnees.embeds)
  etat.proteger = donnees.proteger !== false // absente (brouillon v1 ou v2) → protection activée
  for (const k of ['silencieux', 'masquerLiens', 'fil', 'forum']) etat[k] = donnees[k] === true // option absente → désactivée
  if (etat.fil && etat.forum) etat.forum = false // « fil » et « post de forum » s'excluent
}

/** Repart d'un message vide, lien du webhook et fichiers joints compris. */
export function reinitialiser(etat = message) {
  Object.assign(etat, vide())
  if (etat === message) viderFichiers() // les fichiers joints ne vivent qu'en mémoire : « Nouveau message » les libère
}
