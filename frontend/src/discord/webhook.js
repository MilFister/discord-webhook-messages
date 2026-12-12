/*
 * Webhook Discord : fonctions pures (aucun accès au réseau, au DOM ni au stockage).
 *
 * SÉCURITÉ : le lien d'un webhook contient un jeton secret. Aucune fonction d'ici ne place le lien
 * ni le jeton dans un message d'erreur : les messages ci-dessous sont des textes fixes.
 */
import { raisonEmbeds } from './embeds.js'
import { raisonOptions } from './options.js'
import { LIMITES, compter } from './limits.js'
import { formaterMo, totalOctets } from './fichiers.js'
import { masquerApercusLiens } from './liens.js'

const HOTES = ['discord.com', 'discordapp.com', 'canary.discord.com', 'ptb.discord.com']
const MOTIF_LIEN = /^https:\/\/([a-z.]+)\/api(?:\/v\d+)?\/webhooks\/(\d{17,20})\/([A-Za-z0-9_-]+)\/?$/i

export const MESSAGE_LIEN_INVALIDE =
  'Ce lien n’est pas celui d’un webhook. Un lien de webhook contient « /api/webhooks/ ». ' +
  'Dans Discord : Paramètres du salon › Intégrations › Webhooks › Copier l’URL du webhook.'

/**
 * Analyse un lien collé. Renvoie { ok: true, id, token, url } (url canonique sur discord.com)
 * ou { ok: false, raison } avec raison ∈ 'vide' | 'format'. Tout autre format est refusé.
 */
export function analyserLien(saisie) {
  const brut = String(saisie ?? '').replace(/\s+/g, '')
  if (brut === '') return { ok: false, raison: 'vide' }
  // Sans schéma (comme dans la maquette) : « https:// » est ajouté seulement devant un hôte autorisé.
  const hote = brut.toLowerCase().split('/')[0]
  const complet = HOTES.includes(hote) && brut.includes('/') ? `https://${brut}` : brut
  const m = MOTIF_LIEN.exec(complet)
  if (!m || !HOTES.includes(m[1].toLowerCase())) return { ok: false, raison: 'format' }
  const [, , id, token] = m
  return { ok: true, id, token, url: `https://discord.com/api/webhooks/${id}/${token}` }
}

/** « …a1b2 » : les 4 derniers caractères du jeton, jamais le lien entier. */
export function lienTronque(saisie) {
  const a = typeof saisie === 'string' ? analyserLien(saisie) : saisie
  if (!a || !a.ok) return ''
  return '…' + a.token.slice(-4)
}

/** Adresse de l'avatar d'un webhook : le sien (hash) ou l'avatar par défaut de Discord. */
export function urlAvatarWebhook(id, hash) {
  if (hash) return `https://cdn.discordapp.com/avatars/${id}/${hash}.png?size=128`
  let n = 0n
  try {
    n = (BigInt(id) >> 22n) % 6n
  } catch {
    n = 0n
  }
  return `https://cdn.discordapp.com/embed/avatars/${n}.png`
}

/**
 * Nom affiché facultatif. Renvoie { ok, perso, nom, erreur } : perso = vrai si un nom est saisi.
 * Règles : 1 à 80 caractères après trim ; « discord » et « clyde » interdits (comme Discord).
 */
export function validerNom(saisie) {
  const nom = String(saisie ?? '').trim()
  if (nom === '') return { ok: true, perso: false, nom: '' }
  if (compter(nom) > LIMITES.nomMax) {
    return { ok: false, perso: true, nom, erreur: `Le nom est trop long : ${LIMITES.nomMax} caractères au plus (il dépasse de ${(compter(nom) - LIMITES.nomMax).toLocaleString('fr-FR')}).` }
  }
  const bas = nom.toLowerCase()
  if (bas.includes('discord') || bas.includes('clyde')) {
    return { ok: false, perso: true, nom, erreur: 'Discord refuse les noms qui contiennent « discord » ou « clyde ». Choisissez un autre nom.' }
  }
  return { ok: true, perso: true, nom }
}

/** Adresse d'avatar facultative : https:// uniquement. Renvoie { ok, perso, url, erreur }. */
export function validerAvatar(saisie) {
  const url = String(saisie ?? '').trim()
  if (url === '') return { ok: true, perso: false, url: '' }
  let valide = false
  try {
    const u = new URL(url)
    valide = u.protocol === 'https:' && u.hostname !== '' && !/[\s<>"]/.test(url)
  } catch {
    valide = false
  }
  if (!valide) {
    return { ok: false, perso: true, url, erreur: 'L’adresse de l’avatar doit commencer par https:// et pointer vers une image.' }
  }
  return { ok: true, perso: true, url }
}

/** Messages de l'état de vérification du lien : { titre, texte } (titre en gras, puis phrase ; jamais le lien). */
export function messageVerification(statut, attente = 0, nom = '') {
  switch (statut) {
    case 'format':
      return { titre: 'Lien refusé.', texte: MESSAGE_LIEN_INVALIDE }
    case 'attente':
    case 'verification':
      return { titre: 'Vérification…', texte: '' }
    case 'ok':
      return { titre: 'Lien vérifié.', texte: `Ce webhook existe : nom « ${nom} » et avatar récupérés.` }
    case 'supprime':
      return { titre: 'Lien refusé.', texte: 'Ce webhook n’existe plus : il a peut-être été supprimé dans Discord. Vérifiez le lien.' }
    case 'limite':
      return { titre: 'Discord demande d’attendre.', texte: `Patientez ${secondes(attente)} avant de vérifier le lien, puis utilisez « Vérifier le lien ».` }
    case 'reseau':
      return { titre: 'Discord ne répond pas.', texte: 'Vérifiez votre connexion, puis réessayez.' }
    default:
      return { titre: '', texte: '' }
  }
}

export function secondes(n) {
  const s = Math.max(1, Math.ceil(Number(n) || 1))
  return `${s} seconde${s > 1 ? 's' : ''}`
}

/**
 * Règle unique d'activation du bouton « Vérifier et envoyer » : renvoie le texte du premier
 * problème, ou null si tout est prêt. `statut` : état de la vérification du lien.
 * Un échec réseau n'empêche pas de tenter l'envoi.
 */
export function raisonIndisponible({ webhookUrl = '', statut = 'aucun', content = '', username = '', avatar_url = '', embeds = [], fichiers = [], fil = false, filId = '', forum = false, forumTitre = '', masquerLiens = false } = {}) {
  const lien = analyserLien(webhookUrl)
  if (!lien.ok) {
    return lien.raison === 'vide'
      ? 'Collez le lien du webhook : sans lui, on ne sait pas où envoyer le message.'
      : 'Le lien du webhook n’a pas le bon format : il doit contenir « /api/webhooks/ ».'
  }
  if (statut === 'attente' || statut === 'verification') return 'Vérification du lien en cours : patientez un instant.'
  if (statut === 'supprime') return messageVerification('supprime').texte
  if (statut === 'limite') return 'Le lien n’a pas pu être vérifié : Discord demande d’attendre. Utilisez « Vérifier le lien » dans un instant.'
  if (statut !== 'ok' && statut !== 'reseau') return 'Le lien du webhook n’a pas encore été vérifié.'
  if (String(content).trim() === '' && embeds.length === 0 && fichiers.length === 0) {
    return 'Écrivez un texte, ajoutez un embed ou joignez un fichier : Discord refuse un message vide.'
  }
  if (compter(content) > LIMITES.contenu) {
    const ecart = compter(content) - LIMITES.contenu
    return (
      `✖ Le texte dépasse de ${ecart.toLocaleString('fr-FR')} caractère${ecart > 1 ? 's' : ''} : ` +
      `Discord n’en accepte que ${LIMITES.contenu.toLocaleString('fr-FR')}. ` +
      'Raccourcissez-le : le bouton se réactive dès que la limite est respectée.'
    )
  }
  if (masquerLiens === true) {
    // Les chevrons ajoutés autour des liens comptent : c'est ce texte-là que Discord reçoit.
    const envoye = compter(masquerApercusLiens(content))
    if (envoye > LIMITES.contenu) {
      const ecart = envoye - LIMITES.contenu
      return (
        `✖ Avec les liens sans aperçu, le texte envoyé dépasse de ${ecart.toLocaleString('fr-FR')} caractère${ecart > 1 ? 's' : ''} : ` +
        `Discord n’en accepte que ${LIMITES.contenu.toLocaleString('fr-FR')}. ` +
        'Raccourcissez-le ou décochez « Masquer l’aperçu des liens ».'
      )
    }
  }
  if (fichiers.length > LIMITES.fichiers) {
    return `✖ Il y a ${fichiers.length} fichiers joints : Discord en accepte ${LIMITES.fichiers} au plus. Retirez-en pour envoyer.`
  }
  if (totalOctets(fichiers) > LIMITES.fichiersOctets) {
    return `✖ Les fichiers pèsent ${formaterMo(totalOctets(fichiers))} : Discord en accepte ${formaterMo(LIMITES.fichiersOctets)} au total. Retirez ou remplacez un fichier.`
  }
  const nom = validerNom(username)
  if (!nom.ok) return nom.erreur
  const avatar = validerAvatar(avatar_url)
  if (!avatar.ok) return avatar.erreur
  const options = raisonOptions({ fil, filId, forum, forumTitre })
  if (options) return options
  return raisonEmbeds(embeds)
}
