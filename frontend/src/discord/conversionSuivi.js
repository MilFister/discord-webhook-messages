/*
 * Conversion entre un message Discord et l'état de l'éditeur, pour les messages suivis (architecture §18.7).
 * Module PUR : aucun réseau, aucun DOM, aucun stockage. Il réutilise embeds.js sans le modifier.
 * Il ne produit que du texte, jamais de HTML.
 */
import { adresseHttps, construireEmbed, corpsVersEtat, embedEstVide, raisonEmbeds } from './embeds.js'
import { LIMITES, compter } from './limits.js'
import { urlAvatarWebhook } from './webhook.js'

const DRAPEAU_COMPOSANTS_V2 = 32768
const objet = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {})
const texte = (v) => (typeof v === 'string' ? v : '')

/**
 * ISO 8601 → valeur de champ datetime-local (heure locale), en gardant les secondes quand elles ne sont
 * pas nulles : un message non touché ne change pas d'heure. '' si illisible.
 */
export function isoVersDateSuivi(iso) {
  if (typeof iso !== 'string') return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const p = (n, l = 2) => String(n).padStart(l, '0')
  const base = `${p(d.getFullYear(), 4)}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
  return d.getSeconds() === 0 ? base : `${base}:${p(d.getSeconds())}`
}

const HOTES_PIECES = ['cdn.discordapp.com', 'media.discordapp.net']

/** Id de pièce jointe si `url` en est une adresse signée de Discord, sinon null. */
function pieceDeLAdresse(url, pieces) {
  if (typeof url !== 'string' || !adresseHttps(url)) return null
  let u
  try {
    u = new URL(url)
  } catch {
    return null
  }
  if (!HOTES_PIECES.includes(u.hostname.toLowerCase())) return null
  const m = /^\/attachments\/\d+\/(\d+)\/[^/]+$/.exec(u.pathname)
  if (!m) return null
  return pieces.find((p) => p.id === m[1]) || null
}

/**
 * Message Discord → { ok: true, etat: { content, embeds }, identite: { nom, avatar }, piecesJointes, conserves,
 * ignores: { apercus }, horodatage, modifieLe } ou { ok: false, erreur: 'nonModifiable' | 'format' }.
 * `conserves[idEmbed]` : { footer_icon_url?, pieces?: { [champ]: { affichee, envoyee } } }.
 */
export function messageVersEtatSuivi(message) {
  if (!message || typeof message !== 'object' || Array.isArray(message)) return { ok: false, erreur: 'format' }
  if (typeof message.flags === 'number' && (message.flags & DRAPEAU_COMPOSANTS_V2) !== 0) return { ok: false, erreur: 'nonModifiable' }
  const piecesJointes = (Array.isArray(message.attachments) ? message.attachments : [])
    .filter((p) => p && typeof p === 'object' && typeof p.id === 'string')
    .map((p) => ({ id: p.id, nom: texte(p.filename), taille: Number.isFinite(p.size) ? p.size : 0, type: texte(p.content_type) }))
  const tous = (Array.isArray(message.embeds) ? message.embeds : []).filter((e) => e && typeof e === 'object' && !Array.isArray(e))
  const riches = tous.filter((e) => e.type === undefined || e.type === 'rich')
  const retenus = riches.slice(0, LIMITES.embeds)
  const { content, embeds } = corpsVersEtat({ content: message.content, embeds: retenus })
  const etat = { content, embeds } // nom et avatar n'entrent jamais dans l'état modifiable
  const conserves = {}
  etat.embeds.forEach((e, i) => {
    const brut = retenus[i]
    e.timestamp = isoVersDateSuivi(brut.timestamp)
    const garde = {}
    const pieces = {}
    const marquer = (champ, url) => {
      const p = pieceDeLAdresse(url, piecesJointes)
      if (p) pieces[champ] = { affichee: url, envoyee: `attachment://${p.nom}` }
    }
    marquer('image_url', e.image_url)
    marquer('thumbnail_url', e.thumbnail_url)
    marquer('author.icon_url', e.author.icon_url)
    const pied = objet(brut.footer)
    if (typeof pied.icon_url === 'string' && pied.icon_url !== '') {
      const p = pieceDeLAdresse(pied.icon_url, piecesJointes)
      garde.footer_icon_url = p ? `attachment://${p.nom}` : pied.icon_url
    }
    if (Object.keys(pieces).length) garde.pieces = pieces
    if (Object.keys(garde).length) conserves[e.id] = garde
  })
  const auteur = objet(message.author)
  const avatar = typeof auteur.avatar === 'string' && /^[A-Za-z0-9_]+$/.test(auteur.avatar) && /^\d+$/.test(texte(auteur.id))
    ? `https://cdn.discordapp.com/avatars/${auteur.id}/${auteur.avatar}.png?size=128`
    : urlAvatarWebhook(/^\d+$/.test(texte(auteur.id)) ? auteur.id : '0', null)
  return {
    ok: true,
    etat,
    identite: { nom: texte(auteur.username) || 'Webhook', avatar },
    piecesJointes,
    conserves,
    ignores: { apercus: tous.length - riches.length },
    horodatage: texte(message.timestamp),
    modifieLe: typeof message.edited_timestamp === 'string' ? message.edited_timestamp : null,
  }
}

function appliquerConserves(o, e, garde) {
  if (!garde) return o
  const pieces = garde.pieces || {}
  const remplacer = (cible, cle, champ) => {
    if (cible && pieces[champ] && cible[cle] === pieces[champ].affichee) cible[cle] = pieces[champ].envoyee
  }
  remplacer(o.image, 'url', 'image_url')
  remplacer(o.thumbnail, 'url', 'thumbnail_url')
  remplacer(o.author, 'icon_url', 'author.icon_url')
  if (o.footer && garde.footer_icon_url) o.footer.icon_url = garde.footer_icon_url
  return o
}

/**
 * État de l'éditeur → corps du PATCH : exactement { content, embeds, allowed_mentions: { parse: [] } }.
 * Jamais d'attachments, files, username, avatar_url, flags, thread_name ni components : les pièces jointes,
 * le nom et l'avatar restent en place.
 */
export function etatVersCorpsPatch(etat, conserves = {}) {
  const e = objet(etat)
  const embeds = (Array.isArray(e.embeds) ? e.embeds : [])
    .filter((x) => !embedEstVide(x))
    .map((x) => appliquerConserves(construireEmbed(x), x, conserves && conserves[x.id]))
  return { content: texte(e.content), embeds, allowed_mentions: { parse: [] } }
}

/** Empreinte du contenu modifiable (sans allowed_mentions) : compare l'éditeur à l'origine, ou Discord à l'ouverture. */
export function empreinteSuivi(etat, conserves = {}) {
  const { content, embeds } = etatVersCorpsPatch(etat, conserves)
  return JSON.stringify({ content, embeds })
}

/**
 * Premier problème bloquant avant l'envoi, en français, ou null.
 * `nbPiecesJointes` : un message vide reste permis s'il garde une pièce jointe.
 */
export function raisonSuivi(etat, { nbPiecesJointes = 0 } = {}) {
  const e = objet(etat)
  const content = texte(e.content)
  const embeds = Array.isArray(e.embeds) ? e.embeds : []
  if (compter(content) > LIMITES.contenu) {
    const ecart = compter(content) - LIMITES.contenu
    return `Le texte dépasse de ${ecart.toLocaleString('fr-FR')} caractère${ecart > 1 ? 's' : ''} : Discord n’en accepte que ${LIMITES.contenu.toLocaleString('fr-FR')}.`
  }
  const autre = raisonEmbeds(embeds)
  if (autre) return autre
  if (content.trim() === '' && embeds.filter((x) => !embedEstVide(x)).length === 0 && nbPiecesJointes === 0) {
    return 'Le message serait vide : ajoutez du texte ou un embed.'
  }
  return null
}
