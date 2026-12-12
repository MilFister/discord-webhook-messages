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
})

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

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => (route.value = lire()))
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
