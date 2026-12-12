// Annonce vocale d'un seuil franchi (ex. « 10 caractères minimum »), sans parler à chaque frappe.
// Le texte visible de la règle reste statique pour les lecteurs d'écran ; seule cette région vivante
// (visuellement masquée) change, et seulement quand le seuil est franchi dans un sens ou dans l'autre.
import { ref, watch } from 'vue'

export function annonceSeuil(atteint, texteAtteint, texteNonAtteint) {
  const annonce = ref('')
  watch(atteint, (ok) => {
    annonce.value = ok ? texteAtteint : texteNonAtteint
  })
  return annonce
}
