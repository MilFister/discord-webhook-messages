/*
 * Routage minimal par l'adresse # : « #/envoi » = écran Envoyer, tout le reste = éditeur.
 * Le hash ne contient jamais le lien du webhook.
 */
import { ref } from 'vue'

function lire() {
  return typeof location !== 'undefined' && location.hash === '#/envoi' ? 'envoi' : 'editeur'
}

export const route = ref(lire())

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => (route.value = lire()))
}

/** Change d'écran en ajoutant une entrée à l'historique (le bouton Retour du navigateur marche). */
export function aller(nom) {
  location.hash = nom === 'envoi' ? '#/envoi' : '#/editeur'
  route.value = nom === 'envoi' ? 'envoi' : 'editeur'
}

/** Change d'écran sans entrée d'historique (redirection quand le message n'est pas prêt). */
export function remplacer(nom) {
  history.replaceState(null, '', nom === 'envoi' ? '#/envoi' : '#/editeur')
  route.value = nom === 'envoi' ? 'envoi' : 'editeur'
}
