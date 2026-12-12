/*
 * Analyse du lien d'un message Discord ou de son identifiant (architecture §18.5).
 * Module PUR : aucun réseau, aucun DOM, aucun stockage. Les identifiants restent des chaînes
 * (17 à 20 chiffres : au-delà de 2⁵³, un nombre JavaScript perdrait des chiffres).
 */

const RE_IDENTIFIANT = /^[0-9]{17,20}$/
const RE_LIEN = /^(?:https?:\/\/)?(?:(?:www|ptb|canary)\.)?discord(?:app)?\.com\/channels\/(@me|[0-9]{17,20})\/([0-9]{17,20})\/([0-9]{17,20})\/?(?:[?#].*)?$/i

export const MESSAGES_ANALYSE = Object.freeze({
  vide: 'Collez le lien du message, ou son identifiant.',
  format: 'Ce lien n’est pas reconnu. Un lien de message Discord contient trois séries de chiffres. Copiez-le avec « Copier le lien du message », ou collez seulement l’identifiant du message.',
  prive: 'Ce lien mène à un message privé. Un webhook ne publie que dans les salons d’un serveur : copiez le lien d’un message de salon.',
})

/** Vrai pour une chaîne de 17 à 20 chiffres (aucun trim, aucun nombre). */
export const identifiantValide = (v) => typeof v === 'string' && RE_IDENTIFIANT.test(v)

/** « …6615 » : la fin d'un identifiant, seule partie affichée. */
export const finIdentifiant = (id) => '…' + String(id ?? '').slice(-4)

/**
 * → { ok: true, type: 'identifiant', messageId }
 *   | { ok: true, type: 'lien', serveurId, salonId, messageId }
 *   | { ok: false, raison: 'vide' | 'format' | 'prive', message }
 */
export function analyserLienMessage(saisie) {
  let s = String(saisie ?? '').replace(/\s+/g, '')
  if (s.startsWith('<')) s = s.slice(1)
  if (s.endsWith('>')) s = s.slice(0, -1)
  const refus = (raison) => ({ ok: false, raison, message: MESSAGES_ANALYSE[raison] })
  if (s === '') return refus('vide')
  if (RE_IDENTIFIANT.test(s)) return { ok: true, type: 'identifiant', messageId: s }
  const m = RE_LIEN.exec(s)
  if (!m) return refus('format')
  if (m[1] === '@me') return refus('prive')
  return { ok: true, type: 'lien', serveurId: m[1], salonId: m[2], messageId: m[3] }
}

/**
 * Identifiant du fil : déduit du lien en comparant son salon à celui du webhook, ou saisi.
 * → { threadId: string | null, source: 'aucun' | 'lien' | 'saisie' }
 */
export function deduireFil(analyse, webhook, filSaisi = '') {
  if (!analyse || !analyse.ok) return { threadId: null, source: 'aucun' }
  if (analyse.type === 'lien') {
    const salon = webhook && typeof webhook.salonId === 'string' ? webhook.salonId : null
    return salon !== null && analyse.salonId === salon
      ? { threadId: null, source: 'aucun' }
      : { threadId: analyse.salonId, source: 'lien' }
  }
  const fil = typeof filSaisi === 'string' ? filSaisi.trim() : ''
  return identifiantValide(fil) ? { threadId: fil, source: 'saisie' } : { threadId: null, source: 'aucun' }
}
