/*
 * Aperçu des embeds : fonctions PURES (aucun DOM). Règles : docs/apercu-fidelite.md.
 * Entrée : un embed de l'état de l'éditeur (voir embeds.js), jamais le corps Discord.
 */
import { adresseHttp } from './markdown.js'
import { adresseHttps } from './embeds.js'

const net = (v) => (typeof v === 'string' ? v.trim() : '')

/** Couleur de la barre : « #rrggbb » ou '' (pas de couleur choisie → gris neutre par la CSS). */
export const couleurBarre = (color) => (/^#[0-9a-f]{6}$/i.test(net(color)) ? net(color).toLowerCase() : '')

/** Adresse d'un lien (http ou https seulement), ou ''. */
export const lienSur = (url) => (adresseHttp(net(url)) ? net(url) : '')

/** Adresse d'une image (https seulement), ou ''. */
export const imageSure = (url) => (adresseHttps(net(url)) ? net(url) : '')

const p2 = (n) => String(n).padStart(2, '0')
const jour = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/**
 * Date du pied d'embed, dans le fuseau de l'appareil : « Aujourd’hui à 20:00 », « Hier à 20:00 »,
 * sinon « 18/12/2026 20:00 ». `maintenant` est un paramètre pour pouvoir tester. '' si la date est absente ou invalide.
 */
export function formaterDate(horodatage, maintenant = new Date()) {
  const v = net(horodatage)
  if (!v) return ''
  const d = new Date(v)
  const ref = new Date(maintenant)
  if (Number.isNaN(d.getTime()) || Number.isNaN(ref.getTime())) return ''
  const heure = `${p2(d.getHours())}:${p2(d.getMinutes())}`
  const ecart = Math.round((jour(ref) - jour(d)) / 86400000)
  if (ecart === 0) return `Aujourd’hui à ${heure}`
  if (ecart === 1) return `Hier à ${heure}`
  return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${String(d.getFullYear()).padStart(4, '0')} ${heure}`
}

/** Un champ est montré dès qu'il a un nom ou une valeur (un champ à moitié saisi reste visible, tel quel). */
export const champAffichable = (c) => !!c && typeof c === 'object' && (net(c.name) !== '' || net(c.value) !== '')

/**
 * Rangées de la grille des champs (docs/apercu-fidelite.md §6). Renvoie un tableau de rangées,
 * chaque rangée étant un tableau de champs : 3 champs en ligne au plus (2 avec une miniature) ;
 * un champ non en ligne est seul dans sa rangée et coupe la rangée en cours.
 */
export function rangeesDeChamps(champs, avecMiniature = false) {
  const max = avecMiniature ? 2 : 3
  const rangees = []
  let courante = []
  const fermer = () => {
    if (courante.length) rangees.push(courante)
    courante = []
  }
  for (const c of champs) {
    if (c.inline === true) {
      courante.push(c)
      if (courante.length === max) fermer()
    } else {
      fermer()
      rangees.push([c])
    }
  }
  fermer()
  return rangees
}

/** Classe de colonne d'un champ selon le nombre de champs de sa rangée : sp4 (3), sp6 (2), f (1, pleine largeur). */
export const classeRangee = (n) => (n >= 3 ? 'sp4' : n === 2 ? 'sp6' : 'f')

/** Vrai si l'embed a de quoi être dessiné (sinon l'aperçu n'invente pas de carte vide). */
export function embedAffichable(e) {
  if (!e || typeof e !== 'object') return false
  const a = e.author && typeof e.author === 'object' ? e.author : {}
  return (
    net(e.title) !== '' || net(e.description) !== '' || net(a.name) !== '' || imageSure(a.icon_url) !== '' ||
    net(e.footer_text) !== '' || formaterDate(e.timestamp) !== '' ||
    imageSure(e.image_url) !== '' || imageSure(e.thumbnail_url) !== '' || (Array.isArray(e.fields) && e.fields.some(champAffichable))
  )
}
