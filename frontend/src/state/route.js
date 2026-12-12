/*
 * Routage minimal par l'adresse # (architecture §17.10.1). Toute adresse inconnue, y compris les ancres
 * d'évitement « #editeur » et « #apercu », mène à l'éditeur. Le hash ne contient jamais ni lien ni identifiant.
 */
import { ref } from 'vue'

/** nom d'écran → hash. */
export const HASHS = Object.freeze({
  editeur: '#/editeur',
  envoi: '#/envoi',
  connexion: '#/connexion',
  inscription: '#/inscription',
  compte: '#/compte',
  'compte-mot-de-passe': '#/compte/mot-de-passe',
  'compte-export': '#/compte/export',
  'compte-suppression': '#/compte/suppression',
  bibliotheque: '#/bibliotheque',
  'bibliotheque-webhooks': '#/bibliotheque/webhooks',
  'bibliotheque-suivis': '#/bibliotheque/suivis',
  'suivi-modification': '#/suivi/modification',
  legal: '#/legal',
  'legal-mentions': '#/legal/mentions',
  'legal-confidentialite': '#/legal/confidentialite',
  'legal-cgu': '#/legal/cgu',
  'legal-contact': '#/legal/contact',
})

/** Pages légales : publiques, ouvertes à tous les visiteurs (pas besoin de compte). */
export const ECRANS_LEGAUX = Object.freeze(['legal', 'legal-mentions', 'legal-confidentialite', 'legal-cgu', 'legal-contact'])

/** L'écran « Ma bibliothèque » existe : la pastille du haut y mène, et « Mon compte » y renvoie. */
export const BIBLIOTHEQUE_PRETE = true

const PAR_HASH = Object.fromEntries(Object.entries(HASHS).map(([nom, h]) => [h, nom]))

/** Écrans réservés aux comptes connectés. */
export const ECRANS_CONNECTES = Object.freeze(['compte', 'compte-mot-de-passe', 'compte-export', 'compte-suppression', 'bibliotheque', 'bibliotheque-webhooks', 'bibliotheque-suivis', 'suivi-modification'])

export function nomDepuisHash(hash) {
  return PAR_HASH[hash] || 'editeur'
}

function lire() {
  return nomDepuisHash(typeof location !== 'undefined' ? location.hash : '')
}

export const route = ref(lire())

/** Écran demandé avant une redirection vers la connexion : on y retourne après. */
export const apres = ref('')

/** Garde de sortie de l'écran de modification d'un message suivi (Retour du navigateur, geste Retour du téléphone). */
let garde = null
export function definirGardeSortie(fn) {
  garde = typeof fn === 'function' ? fn : null
}
export function retirerGardeSortie() {
  garde = null
}

/** Hash visé par une sortie retenue par la garde : l'écran ouvre alors sa confirmation, puis le vide. */
export const sortieRetenue = ref('')

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    const visee = lire()
    if (route.value === 'suivi-modification' && visee !== 'suivi-modification' && garde && garde()) {
      const hashVise = location.hash
      // On reste sur l'écran : le Retour a reculé d'une entrée, on la ré-empile (pushState,
      // pas replaceState, qui écraserait l'entrée précédente) : l'historique redevient « …, liste, modification ».
      history.pushState(null, '', HASHS['suivi-modification'])
      sortieRetenue.value = hashVise
      return
    }
    route.value = visee
  })
}

function nomValide(nom) {
  return HASHS[nom] ? nom : 'editeur'
}

/** Change d'écran en ajoutant une entrée à l'historique (le bouton Retour du navigateur marche). */
export function aller(nom) {
  const n = nomValide(nom)
  location.hash = HASHS[n]
  route.value = n
}

/** Change d'écran sans entrée d'historique (redirection). */
export function remplacer(nom) {
  const n = nomValide(nom)
  history.replaceState(null, '', HASHS[n])
  route.value = n
}
