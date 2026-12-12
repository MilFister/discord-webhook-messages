/*
 * Édition d'un message suivi (architecture §18.7.4) : état SÉPARÉ de l'éditeur normal, en mémoire seulement.
 *
 * Ce module n'importe ni message.js ni brouillon.js ni fichiers.js : il ne peut donc ni lire ni écraser
 * le brouillon (`dwm.brouillon`), `dwm.ouvert`, le message de l'éditeur ou ses fichiers joints.
 * Rien n'est écrit dans le stockage local. Le lien du webhook n'est pas gardé ici.
 */
import { reactive } from 'vue'
import { empreinteSuivi, etatVersCorpsPatch, messageVersEtatSuivi, raisonSuivi } from '../discord/conversionSuivi.js'
import { surOubliCompte } from './compte.js'

export const etatSuivi = reactive({ content: '', embeds: [] })

export const edition = reactive({
  actif: false,
  suiviId: null,
  nom: '',
  identite: { nom: '', avatar: '' }, // lecture seule
  piecesJointes: [], // lecture seule
  ignores: { apercus: 0 },
  horodatage: '',
  modifieLe: null,
  origine: '', // empreinte du contenu à l'ouverture
})

let conserves = {}

/** Ouvre l'édition depuis un message Discord lu. → { ok } ou { ok: false, erreur }. */
export function ouvrirEdition(suivi, messageDiscord) {
  const c = messageVersEtatSuivi(messageDiscord)
  if (!c.ok) return c
  etatSuivi.content = c.etat.content
  etatSuivi.embeds = c.etat.embeds
  conserves = c.conserves
  edition.actif = true
  edition.suiviId = suivi && suivi.id !== undefined ? suivi.id : null
  edition.nom = suivi && typeof suivi.name === 'string' ? suivi.name : ''
  edition.identite = c.identite
  edition.piecesJointes = c.piecesJointes
  edition.ignores = c.ignores
  edition.horodatage = c.horodatage
  edition.modifieLe = c.modifieLe
  edition.origine = empreinteSuivi(c.etat, conserves)
  return { ok: true }
}

export function fermerEdition() {
  etatSuivi.content = ''
  etatSuivi.embeds = []
  conserves = {}
  edition.actif = false
  edition.suiviId = null
  edition.nom = ''
  edition.identite = { nom: '', avatar: '' }
  edition.piecesJointes = []
  edition.ignores = { apercus: 0 }
  edition.horodatage = ''
  edition.modifieLe = null
  edition.origine = ''
}

/** Vrai si l'éditeur diffère du message tel qu'il était à l'ouverture. */
export const aDesModifications = () => edition.actif && empreinteSuivi(etatSuivi, conserves) !== edition.origine

export const corpsAEnvoyer = () => etatVersCorpsPatch(etatSuivi, conserves)

export const raisonBlocage = () => raisonSuivi(etatSuivi, { nbPiecesJointes: edition.piecesJointes.length })

/** Après un PATCH réussi : le contenu enregistré devient la nouvelle origine. */
export function marquerEnregistre() {
  edition.origine = empreinteSuivi(etatSuivi, conserves)
}

surOubliCompte(fermerEdition)
