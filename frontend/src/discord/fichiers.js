/*
 * Fichiers joints : fonctions pures (aucun accès au réseau, au DOM ni au stockage).
 * Les bornes viennent de limits.js. Les noms de fichiers ne sont que du texte : jamais du HTML.
 */
import { LIMITES } from './limits.js'

const MO = 1024 * 1024
const KO = 1024

const TYPES_IMAGES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']
const EXTENSIONS_IMAGES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' }

const nombre = (n, max = 1) => n.toLocaleString('fr-FR', { maximumFractionDigits: max })

/** Taille lisible, en français : « 340 Ko », « 2,4 Mo ». */
export function formaterTaille(octets) {
  const o = Math.max(0, Number(octets) || 0)
  if (o < MO) return `${nombre(Math.max(o > 0 ? 1 : 0, Math.round(o / KO)), 0)} Ko`
  return formaterMo(o)
}

/** Toujours en Mo (une décimale au plus) : « 0 Mo », « 2,4 Mo », « 10 Mo ». */
export function formaterMo(octets) {
  const o = Math.max(0, Number(octets) || 0)
  let v = Math.round((o / MO) * 10) / 10
  if (o > 0 && v === 0) v = 0.1
  return `${nombre(v)} Mo`
}

/** Type d'image affichable dans l'aperçu (PNG, JPEG, GIF, WebP seulement ; SVG exclu), ou ''. */
export function typeImage(fichier) {
  const t = String((fichier && fichier.type) || '').toLowerCase()
  if (TYPES_IMAGES.includes(t)) return t
  if (t !== '') return ''
  const m = /\.([a-z0-9]+)$/i.exec(String((fichier && fichier.name) || ''))
  return (m && EXTENSIONS_IMAGES[m[1].toLowerCase()]) || ''
}

export const imageAffichable = (fichier) => typeImage(fichier) !== ''

export const totalOctets = (liste) => (Array.isArray(liste) ? liste : []).reduce((s, f) => s + (Number(f.taille) || 0), 0)

/**
 * Contrôle l'ajout d'un fichier à la liste déjà jointe. Renvoie null si c'est accepté,
 * sinon { raison: 'vide' | 'nombre' | 'taille', titre, texte } (textes français de la maquette).
 */
export function controlerAjout(deja, nom, taille) {
  const n = Array.isArray(deja) ? deja.length : 0
  const limite = formaterMo(LIMITES.fichiersOctets)
  if (!(taille > 0)) {
    return { raison: 'vide', titre: 'Fichier vide.', texte: `« ${nom} » n’a pas été ajouté : il ne contient aucune donnée (0 octet). Choisissez un autre fichier.` }
  }
  if (n >= LIMITES.fichiers) {
    return {
      raison: 'nombre',
      titre: 'Trop de fichiers.',
      texte: `« ${nom} » n’a pas été ajouté : Discord accepte ${LIMITES.fichiers} fichiers au plus par message. Retirez un fichier pour en ajouter un autre.`,
    }
  }
  const joints = totalOctets(deja)
  if (joints + taille > LIMITES.fichiersOctets) {
    const suite = n === 0
      ? `il dépasse à lui seul ${limite}, la limite de Discord`
      : `avec les ${formaterMo(joints)} déjà joints, le total dépasserait ${limite}, la limite de Discord`
    return {
      raison: 'taille',
      titre: 'Fichier trop lourd.',
      texte: `« ${nom} » (${formaterTaille(taille)}) n’a pas été ajouté : ${suite}. Choisissez une image plus légère ou retirez un fichier.`,
    }
  }
  return null
}

/** Phrase donnée quand Discord refuse l'envoi à cause de la taille des fichiers (413, ou erreur 400 de taille). */
export const MESSAGE_FICHIERS_LOURDS = {
  titre: 'Fichier trop lourd.',
  texte: `Discord accepte ${formaterMo(LIMITES.fichiersOctets)} au total. Retirez ou réduisez un fichier, puis réessayez.`,
}

/** Corps de l'envoi : les fichiers à joindre → [{ id, filename }] (attachments de Discord). */
export function attachements(fichiers) {
  return (Array.isArray(fichiers) ? fichiers : []).map((f, i) => ({ id: i, filename: f.nom }))
}

/** Phrase de récapitulatif : « 1 fichier », « 3 fichiers ». */
export const libelleNombre = (n) => `${n} fichier${n > 1 ? 's' : ''}`
