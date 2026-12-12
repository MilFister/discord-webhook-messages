/*
 * Brouillon sur l'appareil : sauvegarde automatique du message dans localStorage.
 *
 * Clé « dwm.brouillon », JSON versionné : { v: 2, content, username, avatar_url, embeds }.
 * Un brouillon v1 (v0.2 : sans embeds) est relu et migré : rien n'est perdu.
 * SÉCURITÉ : le lien du webhook (jeton secret) n'est JAMAIS enregistré ici : seuls les champs de
 * CHAMPS_BROUILLON passent (voir message.js).
 * Un brouillon illisible ou d'une version inconnue est ignoré sans erreur. Si localStorage est
 * indisponible (navigation privée…), l'éditeur marche quand même : on le signale seulement.
 */
import { watch } from 'vue'
import { nettoyerEmbeds } from '../discord/embeds.js'
import { appliquer, donneesBrouillon, estVide, message } from './message.js'

export const CLE_BROUILLON = 'dwm.brouillon'
export const VERSION_BROUILLON = 2
export const DELAI_ECRITURE = 400 // ms

function stockage() {
  try {
    return window.localStorage || null
  } catch (e) {
    return null
  }
}

/** Vrai si on peut réellement écrire dans localStorage. */
export function stockageDisponible() {
  const s = stockage()
  if (!s) return false
  try {
    const t = 'dwm.test'
    s.setItem(t, '1')
    s.removeItem(t)
    return true
  } catch (e) {
    return false
  }
}

/**
 * Lit le brouillon : renvoie { v: 2, content, username, avatar_url, embeds } nettoyé (types, longueurs,
 * embeds et champs bornés), ou null (absent, illisible, version inconnue). Un brouillon v1 est migré.
 */
export function lireBrouillon() {
  try {
    const brut = stockage()?.getItem(CLE_BROUILLON)
    if (!brut) return null
    const d = JSON.parse(brut)
    if (!d || typeof d !== 'object' || Array.isArray(d) || (d.v !== 1 && d.v !== VERSION_BROUILLON)) return null
    const t = (v) => (typeof v === 'string' ? v : '')
    return {
      v: VERSION_BROUILLON,
      content: t(d.content),
      username: t(d.username),
      avatar_url: t(d.avatar_url),
      embeds: d.v === 1 ? [] : nettoyerEmbeds(d.embeds),
    }
  } catch (e) {
    return null
  }
}

/** Écrit le brouillon (ou l'efface s'il est vide). Renvoie vrai si c'est enregistré. */
export function ecrireBrouillon(etat = message) {
  try {
    const s = stockage()
    if (!s) return false
    if (estVide(etat)) {
      s.removeItem(CLE_BROUILLON)
      return false
    }
    s.setItem(CLE_BROUILLON, JSON.stringify({ v: VERSION_BROUILLON, ...donneesBrouillon(etat) }))
    return true
  } catch (e) {
    return false
  }
}

export function effacerBrouillon() {
  try {
    stockage()?.removeItem(CLE_BROUILLON)
  } catch (e) {}
}

/** Restaure le brouillon dans l'état. Renvoie vrai si quelque chose a été restauré. */
export function restaurerBrouillon(etat = message) {
  const d = lireBrouillon()
  if (!d) return false
  appliquer(d, etat)
  return !estVide(etat)
}

/**
 * Démarre la sauvegarde automatique : écriture différée (400 ms) à chaque modification, et
 * immédiate à pagehide / visibilitychange. `onEnregistre(vrai|faux)` signale l'état au bandeau.
 * Renvoie une fonction d'arrêt.
 */
export function demarrerSauvegarde({ etat = message, onEnregistre = () => {}, delai = DELAI_ECRITURE } = {}) {
  let minuterie = null
  const ecrire = () => {
    clearTimeout(minuterie)
    minuterie = null
    onEnregistre(ecrireBrouillon(etat))
  }
  const differer = () => {
    clearTimeout(minuterie)
    minuterie = setTimeout(ecrire, delai)
  }
  const stopWatch = watch(() => donneesBrouillon(etat), differer, { deep: true })
  const auDepart = () => {
    if (minuterie !== null) ecrire()
  }
  const auChangement = () => {
    if (document.visibilityState === 'hidden') auDepart()
  }
  window.addEventListener('pagehide', auDepart)
  document.addEventListener('visibilitychange', auChangement)
  return () => {
    stopWatch()
    clearTimeout(minuterie)
    window.removeEventListener('pagehide', auDepart)
    document.removeEventListener('visibilitychange', auChangement)
  }
}
